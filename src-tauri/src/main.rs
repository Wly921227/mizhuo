#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod account;
mod calculator;

use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::{collections::BTreeMap, sync::Mutex};
use tauri::{Manager, WebviewWindow, WindowEvent};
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
    fn read(&self, snapshot: bool) -> Reply<BTreeMap<String, Value>> {
        let db = self.0.lock().map_err(|_| DB_ERROR)?;
        let mut query = db
            .prepare("SELECT key,value FROM settings WHERE (key='snapshot')=?1")
            .map_err(|_| DB_ERROR)?;
        let rows = query
            .query_map([snapshot], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
            })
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
    db.read(false)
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
            | "enabled"
            | "auto"
            | "day"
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
async fn desktop(window: WebviewWindow, cmd: String, selected: Vec<String>) -> Reply<Value> {
    authorize(&window)?;
    let app = window.app_handle();
    let state = app.state::<AsyncMutex<account::Session>>();
    let mut session = state.try_lock().map_err(|_| "请等待当前任务完成")?;
    let db = app.state::<Database>();
    match cmd.as_str() {
        "init" => {
            let payload = db.read(true)?;
            if std::env::args().any(|arg| arg == "--smoke-test") {
                println!("MIZHUO_READY");
                app.exit(0);
            }
            Ok(json!({"msg":"","payload":payload.get("snapshot")}))
        }
        "login" => account::login(app),
        "refresh" | "status" | "sign" | "auto" => {
            if app.get_webview_window("login").is_some() {
                return Err("请先关闭登录窗口");
            }
            let roles = account::roles(&window).await?;
            if cmd == "refresh" {
                if roles.iter().filter(|r| r["game_biz"] == "hk4e_cn").count() != 1 {
                    return Err("未找到唯一的原神国服绑定");
                }
                let snapshot = calculator::refresh(app).await?;
                db.put("snapshot", &snapshot)?;
                Ok(json!({"msg":"已更新原神角色清单","payload":snapshot}))
            } else {
                session
                    .check(&window, &roles, &selected, cmd != "status")
                    .await
            }
        }
        _ => Err("不支持的操作"),
    }
}

fn main() {
    tauri::Builder::default()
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
        .invoke_handler(tauri::generate_handler![preferences, store, desktop])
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
        assert_eq!(db.read(false).unwrap().len(), 1);
        assert_eq!(db.read(true).unwrap()["snapshot"]["角色列表"], json!([]));
    }
}
