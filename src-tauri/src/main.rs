#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod account;
mod official;
mod updates;

use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::{collections::BTreeMap, sync::Mutex};
use tauri::{Manager, WebviewWindow, WindowEvent};
use tauri_plugin_autostart::ManagerExt;
use tokio::sync::Mutex as AsyncMutex;

struct Database(Mutex<Connection>);
type Reply<T> = Result<T, &'static str>;
const DB_ERROR: &str = "无法读写本地数据库";

fn authorize(window: &WebviewWindow) -> Reply<()> {
    let url = window.url().map_err(|_| "无法确认窗口")?;
    if window.label() == "main"
        && matches!(
            (url.scheme(), url.host_str()),
            ("tauri", Some("localhost")) | ("http" | "https", Some("tauri.localhost"))
        )
    {
        Ok(())
    } else {
        Err("仅允许本机主窗口操作")
    }
}

impl Database {
    fn open(conn: Connection) -> rusqlite::Result<Self> {
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
        )?;
        conn.execute("DELETE FROM settings WHERE key='snapshot'", [])?;
        Ok(Self(Mutex::new(conn)))
    }
    fn put(&self, key: &str, value: &Value) -> Reply<()> {
        self.0
            .lock()
            .map_err(|_| DB_ERROR)?
            .execute(
                "INSERT OR REPLACE INTO settings VALUES (?1, ?2)",
                params![key, value.to_string()],
            )
            .map_err(|_| DB_ERROR)?;
        Ok(())
    }
    fn clear_cache(&self) -> Reply<()> {
        self.0
            .lock()
            .map_err(|_| DB_ERROR)?
            .execute(
                "DELETE FROM settings WHERE key IN ('snapshot','giArtifacts','giScreenStats',
             'giScanOwner','day','signedDay','reminderDay','signFailed')",
                [],
            )
            .map_err(|_| DB_ERROR)?;
        Ok(())
    }
    fn read(&self) -> Reply<BTreeMap<String, Value>> {
        let db = self.0.lock().map_err(|_| DB_ERROR)?;
        let mut query = db
            .prepare("SELECT key,value FROM settings WHERE key!='snapshot'")
            .map_err(|_| DB_ERROR)?;
        let rows = query
            .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
            .map_err(|_| DB_ERROR)?;
        let mut values = BTreeMap::new();
        for row in rows {
            let (k, v) = row.map_err(|_| DB_ERROR)?;
            values.insert(k, serde_json::from_str(&v).map_err(|_| DB_ERROR)?);
        }
        Ok(values)
    }
}

#[tauri::command]
async fn preferences(
    window: WebviewWindow,
    db: tauri::State<'_, Database>,
) -> Reply<BTreeMap<String, Value>> {
    authorize(&window)?;
    db.read()
}
#[tauri::command]
async fn store(
    window: WebviewWindow,
    db: tauri::State<'_, Database>,
    key: String,
    value: Value,
) -> Reply<()> {
    authorize(&window)?;
    if !matches!(
        key.as_str(),
        "star"
            | "giScanOwner"
            | "enabled"
            | "auto"
            | "day"
            | "reminderDay"
            | "signedDay"
            | "signFailed"
            | "giAchievements"
            | "zzAchievements"
            | "srAchievements"
    ) {
        return Err("未知配置");
    }
    db.put(&key, &value)
}

#[tauri::command]
async fn desktop(
    window: WebviewWindow,
    cmd: String,
    game: String,
    selected: Vec<String>,
) -> Reply<Value> {
    authorize(&window)?;
    let app = window.app_handle();
    let state = app.state::<AsyncMutex<account::Session>>();
    let mut session = state.try_lock().map_err(|_| "请等待当前任务完成")?;

    match cmd.as_str() {
        "init" => {
            if std::env::args().any(|arg| arg == "--smoke-test") {
                println!("MIZHUO_READY");
                app.exit(0);
            }
            let (resume, id) = account::identity(&window);
            let name = account::nickname(id.as_deref()).await;
            Ok(json!({"msg":"","payload":{
                "version":app.package_info().version.to_string(),
                "resume":resume,
                "accountId":id,
                "accountName":name,
                "startup":app.autolaunch().is_enabled().ok()
            }}))
        }
        "startup:on" | "startup:off" => {
            let startup = app.autolaunch();
            let enabled = cmd == "startup:on";
            let result = if enabled {
                startup.enable()
            } else {
                startup.disable()
            };
            result.map_err(|_| "无法修改开机启动，请检查系统登录项权限")?;
            if startup.is_enabled().ok() != Some(enabled) {
                return Err("无法确认开机启动状态，请检查系统登录项");
            }
            Ok(json!({"msg":"","payload":{"startup":enabled}}))
        }
        "logout" => {
            app.state::<Database>().clear_cache()?;
            account::logout(&window).await?;
            *session = account::Session::default();
            Ok(json!({"msg":"已退出米游社","payload":{"loggedOut":true}}))
        }
        "login" | "switch" => account::login(&window, cmd == "switch").await,
        op if matches!(op, "refresh" | "status" | "sign" | "auto")
            || (game == "zz" && op.starts_with("agent:"))
            || op.starts_with("guide:") =>
        {
            if app.get_webview_window("login").is_some() {
                return Err("请先关闭登录窗口");
            }
            let roles = account::roles(&window).await?;
            match op {
                "refresh" => account::profile(&window, &game, &roles).await,
                "status" | "sign" | "auto" => {
                    session
                        .check(&window, &roles, &selected, op != "status")
                        .await
                }
                _ => account::agent(&window, &roles, &game, op).await,
            }
        }
        _ => Err("不支持的操作"),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .app_name("米桌")
                .build(),
        )
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.manage(Database::open(Connection::open(
                dir.join("mizhuo.sqlite3"),
            )?)?);
            app.manage(AsyncMutex::new(account::Session::default()));
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, WindowEvent::Destroyed) {
                window.app_handle().exit(0)
            }
        })
        .invoke_handler(tauri::generate_handler![
            preferences,
            store,
            desktop,
            updates::check_update,
            updates::open_release
        ])
        .run(tauri::generate_context!())
        .expect("无法启动米桌");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preferences_exclude_snapshot() {
        let db = Database::open(Connection::open_in_memory().unwrap()).unwrap();
        db.put("star", &json!(["gi-1"])).unwrap();
        db.put("snapshot", &json!({"角色列表":[]})).unwrap();
        assert_eq!(db.read().unwrap().len(), 1);
        db.put("giScanOwner", &json!("123")).unwrap();
        db.clear_cache().unwrap();
        assert_eq!(db.read().unwrap()["star"], json!(["gi-1"]));
        assert!(!db.read().unwrap().contains_key("giScanOwner"));
    }
}
