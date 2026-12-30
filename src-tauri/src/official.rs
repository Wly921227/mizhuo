use serde_json::{json, Value};
use tauri::{Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tokio::{
    sync::oneshot,
    time::{sleep, timeout, Duration},
};

async fn poll(view: &WebviewWindow) -> Option<Value> {
    let (tx, rx) = oneshot::channel();
    let sender = std::sync::Mutex::new(Some(tx));
    view.eval_with_callback("window.__mzRead?.() ?? null", move |s| {
        if let Some(tx) = sender.lock().unwrap().take() {
            let _ = tx.send(s);
        }
    })
    .ok()?;
    let raw = timeout(Duration::from_secs(3), rx).await.ok()?.ok()?;
    serde_json::from_str(&raw).ok()
}

pub async fn read(
    window: &WebviewWindow,
    game: &str,
    uid: &str,
    server: &str,
    agent: Option<u64>,
) -> Result<Value, String> {
    let base = match game {
        "gi" => "https://act.mihoyo.com/ys/event/calculator/index.html",
        "sr" => "https://act.mihoyo.com/sr/event/cultivation-tool/index.html",
        "zz" => "https://act.mihoyo.com/zzz/gt/character-builder-h/index.html",
        _ => return Err("未知游戏".into()),
    };
    let mut url = tauri::Url::parse(base).unwrap();
    if let Some(id) = agent {
        if game == "sr" {
            url.set_fragment(Some(&format!(
                "/tools/suggestion?suggestionCharacterId={id}"
            )));
        } else {
            url.query_pairs_mut()
                .append_pair("avatar_id", &id.to_string());
        }
    }
    let options = json!({"game":game,"uid":uid,"server":server,"agent":agent});
    let script = format!("({})({options});", include_str!("../../shared/official.js"));
    let label = format!("official-{game}-{}", agent.unwrap_or_default());
    let view = WebviewWindowBuilder::new(window.app_handle(), label, WebviewUrl::External(url))
        .title("米游社游戏工具")
        .visible(false)
        .inner_size(1140., 700.)
        .on_navigation(move |u| u.as_str().split(['?', '#']).next() == Some(base))
        .initialization_script(script)
        .build()
        .map_err(|_| "无法打开米游社工具")?;
    let mut result = Err("官方页面未返回角色数据".into());
    for _ in 0..if game == "gi" { 48 } else { 22 } {
        sleep(Duration::from_millis(500)).await;
        let Some(data) = poll(&view).await else { break };
        if data["incomplete"] == true {
            break;
        }
        if data.is_object() {
            result = match data["error"].as_i64() {
                Some(code) => Err(format!("官方页面返回错误码 {code}")),
                None => Ok(data),
            };
            break;
        }
    }
    let _ = view.destroy();
    result
}
