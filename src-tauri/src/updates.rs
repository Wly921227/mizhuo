use super::{authorize, Reply};
use semver::Version;
use serde_json::{json, Value};
use std::time::Duration;
use tauri::{
    webview::PageLoadEvent, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent,
};

const API: &str = "https://api.github.com/repos/Wly921227/mizhuo/releases/latest";
const LATEST: &str = "https://github.com/Wly921227/mizhuo/releases/latest";
const NETWORK: &str = "无法连接 GitHub，请稍后重试";
const UNAVAILABLE: &str = "未找到正式版，请检查仓库访问权限";

fn compare(current: &Version, tag: &str) -> Reply<Value> {
    let latest = Version::parse(tag.strip_prefix('v').unwrap_or(tag))
        .map_err(|_| "无法识别正式版的版本号")?;
    if !latest.pre.is_empty() {
        return Err("该版本是预发布版本");
    }
    Ok(json!({"latest":latest.to_string(),"available":latest.cmp_precedence(current).is_gt()}))
}

fn github(url: &Url) -> bool {
    url.scheme() == "https" && url.host_str() == Some("github.com") && url.port().is_none()
}

fn release_tag(url: &Url) -> Option<&str> {
    if !github(url) {
        return None;
    }
    let (repo, tag) = url.path().split_once("/releases/tag/")?;
    repo.eq_ignore_ascii_case("/Wly921227/mizhuo")
        .then_some(tag)
}

// GitHub returns 404 to anonymous requests for private repositories. Only observe
// the destination of GitHub's latest-release redirect, never the page or cookies.
async fn signed_in_release(window: &WebviewWindow, current: &Version) -> Reply<Value> {
    let mut login = Url::parse("https://github.com/login").unwrap();
    login.query_pairs_mut().append_pair("return_to", LATEST);
    let (tx, mut rx) = tokio::sync::mpsc::channel(1);
    let loaded = tx.clone();
    let view = WebviewWindowBuilder::new(
        window.app_handle(),
        "github-release",
        WebviewUrl::External(login),
    )
    .title("GitHub · 登录以检查米桌更新")
    .inner_size(840., 680.)
    .on_navigation(github)
    .on_page_load(move |_, page| {
        if !matches!(page.event(), PageLoadEvent::Finished) {
            return;
        }
        let url = page.url();
        if let Some(tag) = release_tag(url) {
            let _ = loaded.try_send(Ok(tag.to_owned()));
        } else if url.as_str() == LATEST
            || url
                .path()
                .eq_ignore_ascii_case("/Wly921227/mizhuo/releases")
        {
            let _ = loaded.try_send(Err(UNAVAILABLE));
        }
    })
    .build()
    .map_err(|_| "无法打开 GitHub 登录窗口")?;
    view.on_window_event(move |event| {
        if matches!(event, WindowEvent::Destroyed) {
            let _ = tx.try_send(Err("已取消检查"));
        }
    });
    let result = tokio::time::timeout(Duration::from_secs(180), rx.recv()).await;
    let _ = view.destroy();
    let tag = result
        .map_err(|_| "GitHub 登录超时，请重试")?
        .ok_or("已取消检查")??;
    compare(current, &tag)
}

#[tauri::command]
pub async fn check_update(window: WebviewWindow, login: bool) -> Reply<Value> {
    authorize(&window)?;
    let current = &window.app_handle().package_info().version;
    if login {
        return signed_in_release(&window, current).await;
    }
    let response = reqwest::Client::builder()
        .user_agent(format!("mizhuo/{current}"))
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|_| NETWORK)?
        .get(API)
        .send()
        .await
        .map_err(|_| NETWORK)?;
    match response.status().as_u16() {
        200 => {
            let release: Value = response
                .json()
                .await
                .map_err(|_| "无法解析 GitHub 发布信息")?;
            if release["draft"] != false || release["prerelease"] != false {
                return Err(UNAVAILABLE);
            }
            compare(current, release["tag_name"].as_str().ok_or(UNAVAILABLE)?)
        }
        404 => Ok(json!({"needsLogin":true})),
        403 | 429 => Err("GitHub 限制了请求，请稍后再试"),
        _ => Err(NETWORK),
    }
}

#[tauri::command]
pub fn open_release(window: WebviewWindow) -> Reply<()> {
    authorize(&window)?;
    #[cfg(target_os = "windows")]
    let opener = "explorer.exe";
    #[cfg(target_os = "macos")]
    let opener = "/usr/bin/open";
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let opener = "xdg-open";
    std::process::Command::new(opener)
        .arg(LATEST)
        .spawn()
        .map(|_| ())
        .map_err(|_| "无法打开浏览器")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn compares_stable_versions_numerically() {
        let current = Version::parse("0.4.0").unwrap();
        for (tag, expected) in [
            ("v0.10.0", true),
            ("0.4.0", false),
            ("v0.4.0+2", false),
            ("v0.3.0", false),
        ] {
            assert_eq!(compare(&current, tag).unwrap()["available"], expected);
        }
        for tag in ["v1.0.0-beta.1", "test", "v1.0.0/x"] {
            assert!(compare(&current, tag).is_err());
        }
    }
    #[test]
    fn only_accepts_project_release_urls() {
        for (url, expected) in [
            (
                "https://github.com/wly921227/mizhuo/releases/tag/v0.4.0",
                Some("v0.4.0"),
            ),
            ("https://github.com/other/mizhuo/releases/tag/v1.0.0", None),
            (
                "https://example.org/Wly921227/mizhuo/releases/tag/v1.0.0",
                None,
            ),
        ] {
            assert_eq!(release_tag(&Url::parse(url).unwrap()), expected);
        }
    }
}
