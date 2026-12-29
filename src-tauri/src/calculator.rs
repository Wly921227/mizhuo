use super::Reply;
use serde_json::{json, Value};
use std::{collections::HashSet, time::Duration};
use tauri::{AppHandle, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
use tokio::{
    sync::oneshot,
    time::{sleep, timeout},
};

const ERROR: &str = "同步未完成，已保留上次数据";
const URL: &str = "https://act.mihoyo.com/ys/event/calculator/index.html";

async fn evaluate(view: &WebviewWindow, js: &str) -> Reply<Value> {
    let (tx, rx) = oneshot::channel();
    let sender = std::sync::Mutex::new(Some(tx));
    view.eval_with_callback(js, move |s| {
        if let Some(tx) = sender.lock().unwrap().take() {
            let _ = tx.send(s);
        }
    })
    .map_err(|_| ERROR)?;
    let result = timeout(Duration::from_secs(5), rx)
        .await
        .map_err(|_| ERROR)?
        .map_err(|_| ERROR)?;
    serde_json::from_str(&result).map_err(|_| ERROR)
}

async fn read(view: &WebviewWindow) -> Reply<Value> {
    // Share the existing calculator adapter with the Swift client.
    let script = include_str!("../../shared/calculator.js");
    for _ in 0..40 {
        sleep(Duration::from_millis(400)).await;
        if evaluate(
            view,
            "document.body?.innerText.includes('自定义计算') || false",
        )
        .await?
            == true
        {
            view.eval(format!("(async()=>{{{script}}})().then(v=>window.__mzResult=v,()=>window.__mzResult='failed');")).map_err(|_|ERROR)?;
            for _ in 0..90 {
                sleep(Duration::from_millis(500)).await;
                let result = evaluate(view, "window.__mzResult || null").await?;
                if let Some(raw) = result.as_str() {
                    return normalize(serde_json::from_str(raw).map_err(|_| ERROR)?);
                }
            }
            break;
        }
    }
    Err(ERROR)
}

pub async fn refresh(app: &AppHandle) -> Reply<Value> {
    let view = WebviewWindowBuilder::new(
        app,
        "calculator",
        WebviewUrl::External(URL.parse().unwrap()),
    )
    .title("原神养成计算器")
    .inner_size(1140., 640.)
    .visible(false)
    .on_navigation(|url| {
        url.scheme() == "https"
            && url.host_str() == Some("act.mihoyo.com")
            && url.path() == "/ys/event/calculator/index.html"
    })
    .build()
    .map_err(|_| ERROR)?;
    let result = read(&view).await;
    let _ = view.destroy();
    result
}

fn normalize(data: Value) -> Reply<Value> {
    let total = data["pages"][0][1].as_u64().ok_or(ERROR)?;
    let rows = data["rows"].as_array().ok_or(ERROR)?;
    if total == 0 || rows.len() as u64 != total {
        return Err(ERROR);
    }
    let mut ids = HashSet::new();
    let mut result = vec![];
    for row in rows {
        let id = row["id"].as_u64().ok_or(ERROR)?;
        if !ids.insert(id)
            || !row["items"].is_array()
            || !row["name"].is_string()
            || !matches!(row["cons"].as_u64(), Some(0..=6))
        {
            return Err(ERROR);
        }
        let mut item = json!({"角色":row["name"],"角色ID":id,"等级":row["level"],"命座":row["cons"],
            "圣遗物":row["items"],"武器":row["weapon"],"武器等级":row["wl"]});
        let skills = row["skills"].as_array().ok_or(ERROR)?;
        for (key, name) in [(31, "普通攻击"), (32, "元素战技"), (39, "元素爆发")] {
            if let Some(skill) = skills
                .iter()
                .find(|s| s["group"].as_u64().unwrap_or(0) % 100 == key)
            {
                item[name] = skill["level"].clone();
                item[format!("{name}名称")] = skill["name"].clone();
            }
        }
        result.push(item);
    }
    Ok(json!({"同步时间":chrono::Utc::now().to_rfc3339(),"角色列表":result}))
}

#[test]
fn incomplete_or_duplicate_pages_are_rejected() {
    let row = json!({"id":1,"name":"测试","items":[],"skills":[],"cons":0});
    assert!(normalize(json!({"pages":[[1,1]],"rows":[row]})).is_ok());
    assert!(normalize(json!({"pages":[[1,2]],"rows":[row]})).is_err());
    assert!(normalize(json!({"pages":[[2,2]],"rows":[row,row]})).is_err());
}
