use super::Reply;
use chrono::{FixedOffset, Utc};
use serde_json::{json, Value};
use std::{collections::HashSet, time::Duration};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const LOGIN_ERROR: &str = "未确认登录，请在设置中登录米游社或检查网络。";
const NETWORK: &str = "连接米游社失败，请检查网络后重试";

fn show_login(app: &AppHandle) -> Reply<()> {
    if let Some(existing) = app.get_webview_window("login") {
        existing.set_focus().map_err(|_| "无法激活登录窗口")?;
    } else {
        WebviewWindowBuilder::new(
            app,
            "login",
            WebviewUrl::External("https://user.mihoyo.com/".parse().unwrap()),
        )
        .title("米游社登录 · 确认成功后自动关闭")
        .inner_size(900., 640.)
        .on_navigation(|url| {
            url.scheme() == "https"
                && url
                    .host_str()
                    .is_some_and(|h| h == "mihoyo.com" || h.ends_with(".mihoyo.com"))
        })
        .build()
        .map_err(|_| "无法创建登录窗口")?;
    }
    Ok(())
}

const BINDING: &str = "https://api-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie";

pub async fn login(main: &WebviewWindow, switching: bool) -> Reply<Value> {
    let app = main.app_handle();
    let previous = if switching {
        roles(main).await.ok()
    } else {
        None
    };
    let binding_url = Url::parse(BINDING).unwrap();
    let has_login = || {
        session_header(main, &binding_url).is_ok_and(|header| {
            header.split("; ").any(|pair| {
                pair.split_once('=').is_some_and(|(key, value)| {
                    matches!(key, "cookie_token_v2" | "cookie_token") && !value.is_empty()
                })
            })
        })
    };
    let mut waiting_for_session = !has_login();
    show_login(app)?;
    let mut last_error = LOGIN_ERROR;
    let deadline = std::time::Instant::now() + Duration::from_secs(300);
    while std::time::Instant::now() < deadline {
        tokio::time::sleep(Duration::from_secs(2)).await;
        let popup = app.get_webview_window("login");
        let signed_in = has_login();
        let issued = waiting_for_session && signed_in;
        waiting_for_session = !signed_in;
        let confirmed = match roles(main).await {
            Ok(current)
                if !switching
                    || previous
                        .as_ref()
                        .is_none_or(|old| !same_account(old, &current)) =>
            {
                true
            }
            Ok(_) => {
                last_error = "登录账号未变更";
                false
            }
            // A newly issued session allows closing the login UI even if the
            // separate records service is down. Refresh still validates it.
            Err(NETWORK) if issued => true,
            Err(err) => {
                last_error = err;
                false
            }
        };
        if confirmed {
            if let Some(popup) = app.get_webview_window("login") {
                popup.destroy().map_err(|_| "请关闭登录窗口后刷新")?;
            }
            let _ = main.set_focus();
            return Ok(json!({"msg":"","payload":{"authenticated":true}}));
        }
        if popup.is_none() || app.get_webview_window("login").is_none() {
            return Err(last_error);
        }
        if last_error == NETWORK {
            if let Some(popup) = app.get_webview_window("login") {
                let _ = popup.set_title("连接米游社失败 · 正在重试，关闭可取消");
            }
            tokio::time::sleep(Duration::from_secs(3)).await;
        }
    }
    if let Some(popup) = app.get_webview_window("login") {
        let _ = popup.destroy();
    }
    Err(last_error)
}

fn same_account(old: &[Value], new: &[Value]) -> bool {
    old.len() == new.len()
        && old.iter().all(|role| {
            new.iter().any(|r| {
                r["game_biz"] == role["game_biz"]
                    && r["game_uid"] == role["game_uid"]
                    && r["region"] == role["region"]
            })
        })
}

fn path_matches(path: &str, scope: &str) -> bool {
    path == scope
        || path
            .strip_prefix(scope)
            .is_some_and(|tail| scope.ends_with('/') || tail.starts_with('/'))
}

fn session_header(window: &WebviewWindow, url: &Url) -> Reply<String> {
    if url.scheme() != "https"
        || !matches!(
            url.host_str(),
            Some(
                "api-takumi.mihoyo.com" | "api-takumi-record.mihoyo.com" | "act-nap-api.mihoyo.com"
            )
        )
    {
        return Err(NETWORK);
    }
    let cookies = window
        .cookies_for_url(url.clone())
        .map_err(|_| LOGIN_ERROR)?;
    // Wry on WKWebView only matches exact domains. Include shared account cookies
    // for these three fixed API origins, without forwarding unrelated site data.
    #[cfg(target_os = "macos")]
    let cookies = {
        let mut matched = cookies;
        let parent = window
            .cookies_for_url(Url::parse("https://mihoyo.com/").unwrap())
            .map_err(|_| LOGIN_ERROR)?;
        for c in parent {
            if c.domain() == Some("mihoyo.com")
                && matches!(
                    c.name(),
                    "cookie_token_v2"
                        | "account_id_v2"
                        | "account_mid_v2"
                        | "cookie_token"
                        | "account_id"
                        | "ltoken_v2"
                        | "ltuid_v2"
                        | "ltmid_v2"
                        | "ltoken"
                        | "ltuid"
                )
                && !matched.iter().any(|exact| exact.name() == c.name())
            {
                matched.push(c);
            }
        }
        matched
    };
    let header = cookies
        .iter()
        .filter(|c| path_matches(url.path(), c.path().unwrap_or("/")))
        .map(|c| format!("{}={}", c.name(), c.value()))
        .collect::<Vec<_>>()
        .join("; ");
    if header.is_empty() {
        Err(LOGIN_ERROR)
    } else {
        Ok(header)
    }
}

pub fn has_session(w: &WebviewWindow) -> bool {
    session_header(w, &Url::parse(BINDING).unwrap()).is_ok()
}

// Only fixed official endpoints receive matching WebView cookies. No redirects or cookie export.
async fn fetch(
    window: &WebviewWindow,
    url: &str,
    tag: &str,
    body: Option<Value>,
) -> Reply<(reqwest::StatusCode, Value)> {
    let url = Url::parse(url).map_err(|_| NETWORK)?;
    let header = session_header(window, &url)?;
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| NETWORK)?;
    let mut request = match body {
        Some(data) => client.post(url).json(&data),
        None => client.get(url),
    };
    if !tag.is_empty() {
        request = request.header("x-rpc-signgame", tag)
    }
    let response = request
        .header(reqwest::header::COOKIE, header)
        .send()
        .await
        .map_err(|_| NETWORK)?;
    let status = response.status();
    let result = response.json::<Value>().await.unwrap_or(Value::Null);
    Ok((status, result))
}

async fn call(window: &WebviewWindow, url: &str, tag: &str, body: Option<Value>) -> Reply<Value> {
    let (status, result) = fetch(window, url, tag, body).await?;
    if !status.is_success() || result.is_null() {
        return Err(NETWORK);
    }
    if result["retcode"] == -100 || result["retcode"] == -10001 {
        return Err(LOGIN_ERROR);
    }
    if result["retcode"] != 0 {
        return Err("米游社未确认请求，请检查登录状态");
    }
    Ok(result["data"].clone())
}

pub async fn roles(window: &WebviewWindow) -> Reply<Vec<Value>> {
    call(window, BINDING, "", None).await?["list"]
        .as_array()
        .cloned()
        .ok_or(LOGIN_ERROR)
}

struct Game {
    id: &'static str,
    name: &'static str,
    biz: &'static str,
    tag: &'static str,
    act: &'static str,
}
const GAMES: [Game; 3] = [
    Game {
        id: "gi",
        name: "原神",
        biz: "hk4e_cn",
        tag: "hk4e",
        act: "e202311201442471",
    },
    Game {
        id: "zz",
        name: "绝区零",
        biz: "nap_cn",
        tag: "zzz",
        act: "e202406242138391",
    },
    Game {
        id: "sr",
        name: "星铁",
        biz: "hkrpg_cn",
        tag: "",
        act: "e202304121516551",
    },
];

fn binding<'a>(roles: &'a [Value], biz: &str) -> Reply<(&'a str, &'a str)> {
    let mut matches = roles.iter().filter(|r| r["game_biz"] == biz);
    let err = "无唯一绑定";
    let role = matches.next().ok_or(err)?;
    let uid = role["game_uid"].as_str().ok_or(err)?;
    let region = role["region"].as_str().ok_or(err)?;
    if matches.next().is_some()
        || uid.is_empty()
        || region.is_empty()
        || !uid.bytes().all(|c| c.is_ascii_digit())
        || !region
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || c == b'_')
    {
        return Err(err);
    }
    Ok((uid, region))
}

#[derive(Default)]
pub struct Session {
    attempts: HashSet<String>,
}
impl Session {
    async fn one(
        &mut self,
        w: &WebviewWindow,
        g: &Game,
        roles: &[Value],
        write: bool,
    ) -> Reply<&'static str> {
        let (uid, region) = binding(roles, g.biz)?;
        let base = if g.id == "zz" {
            "https://act-nap-api.mihoyo.com/event/luna/zzz"
        } else {
            "https://api-takumi.mihoyo.com/event/luna"
        };
        let info = format!(
            "{base}/info?lang=zh-cn&act_id={}&region={region}&uid={uid}",
            g.act
        );
        match call(w, &info, g.tag, None).await?["is_sign"].as_bool() {
            Some(true) => return Ok("已签到"),
            Some(false) if !write => return Err("未签到"),
            None => return Err("状态未知"),
            _ => {}
        }
        let date = Utc::now()
            .with_timezone(&FixedOffset::east_opt(8 * 3600).unwrap())
            .date_naive();
        let key = format!("{date}:{}:{region}:{uid}", g.biz);
        if !self.attempts.insert(key.clone()) {
            return Err("已尝试签到，请在米游社确认");
        }
        let _ = call(
            w,
            &format!("{base}/sign"),
            g.tag,
            Some(json!({"act_id":g.act,"uid":uid,"region":region})),
        )
        .await;
        let signed = call(w, &info, g.tag, None).await?["is_sign"].as_bool();
        if signed == Some(false) {
            self.attempts.remove(&key);
        }
        if signed == Some(true) {
            Ok("已签到并回查")
        } else {
            Err("未确认成功，请在米游社查看")
        }
    }
    pub async fn check(
        &mut self,
        w: &WebviewWindow,
        roles: &[Value],
        selected: &[String],
        write: bool,
    ) -> Reply<Value> {
        let mut messages = vec![];
        let mut complete = true;
        for g in GAMES.iter().filter(|g| selected.iter().any(|s| s == g.id)) {
            let result = self.one(w, g, roles, write).await;
            complete &= result.is_ok();
            messages.push(format!("{} · {}", g.name, result.unwrap_or_else(|e| e)));
        }
        if messages.is_empty() {
            return Err("请先启用游戏");
        }
        Ok(json!({"msg":messages.join("\n"),"payload":{"complete":complete}}))
    }
}

#[test]
fn requires_unique_binding() {
    let role = json!({"game_biz":"hk4e_cn","game_uid":"123","region":"cn_gf01"});
    assert!(binding(std::slice::from_ref(&role), "hk4e_cn").is_ok());
    assert!(binding(&[role.clone(), role], "hk4e_cn").is_err());
    assert!(binding(&[], "nap_cn").is_err());
}

// Only forward account totals and basic roster fields, never equipment or full responses.
fn summarize(game: &str, role: &Value, index: &Value, list: &Value) -> Value {
    let stats = &index["stats"];
    let first = |keys: &[&str]| keys.iter().find_map(|k| stats[*k].as_u64());
    let characters: Vec<_> = [list, index]
        .into_iter()
        .flat_map(|source| {
            ["list", "avatar_list", "avatars"]
                .into_iter()
                .filter_map(move |key| source[key].as_array())
        })
        .find(|rows| !rows.is_empty())
        .into_iter()
        .flatten()
        .filter_map(|item| {
            let name = ["name", "full_name", "avatar_name"]
                .iter()
                .filter_map(|k| item[*k].as_str())
                .find(|s| !s.is_empty())?;
            let icon = [
                "icon",
                "avatar_icon",
                "square_icon",
                "image_url",
                "icon_url",
            ]
            .iter()
            .filter_map(|k| item[*k].as_str())
            .find(|s| s.starts_with("https://"));
            let rank = if game == "gi" {
                item["actived_constellation_num"].as_u64()
            } else {
                item["rank"].as_u64()
            };
            Some(json!({"name":name,"icon":icon,"level":item["level"].as_u64(),"rank":rank}))
        })
        .collect();
    json!({"game":game,"uid":role["game_uid"],"nickname":role["nickname"],
           "server":role.get("region_name").unwrap_or(&role["region"]),"level":role["level"],
           "days":first(&["active_day_number","active_days","active_day"]),
           "count":first(&["avatar_number","avatar_count","avatar_num"]),
           "achievements":first(&["achievement_number","achievement_count","achievement_num","achievement"]),
           "characters":characters})
}

fn record_data(status: reqwest::StatusCode, result: Value) -> Result<Value, String> {
    if !status.is_success() {
        return Err(format!("HTTP {}", status.as_u16()));
    }
    match result["retcode"].as_i64() {
        Some(0) if !result["data"].is_null() => Ok(result["data"].clone()),
        Some(0) => Err("未返回数据".into()),
        Some(code) => Err(format!("米游社返回错误码 {code}")),
        None => Err("响应格式异常".into()),
    }
}

async fn record(window: &WebviewWindow, url: &str, body: Option<Value>) -> Result<Value, String> {
    let (status, result) = fetch(window, url, "", body).await?;
    record_data(status, result)
}

#[test]
fn distinguishes_record_errors() {
    use reqwest::StatusCode;
    let response = json!({"retcode":5003,"message":""});
    assert_eq!(
        record_data(StatusCode::OK, response.clone()).unwrap_err(),
        "米游社返回错误码 5003"
    );
    assert_eq!(
        record_data(StatusCode::FORBIDDEN, response).unwrap_err(),
        "HTTP 403"
    );
    assert!(record_data(StatusCode::OK, Value::Null).is_err());
    assert_eq!(
        record_data(StatusCode::OK, json!({"retcode":0,"data":{"list":[]}})).unwrap(),
        json!({"list":[]})
    );
}

pub async fn profile(window: &WebviewWindow, game: &str, roles: &[Value]) -> Reply<Value> {
    let g = GAMES.iter().find(|g| g.id == game).ok_or("请选择游戏")?;
    let (uid, region) = binding(roles, g.biz)?;
    let role = roles
        .iter()
        .find(|r| r["game_biz"] == g.biz)
        .ok_or("未找到绑定")?;
    let path = match game {
        "gi" => "genshin",
        "sr" => "hkrpg",
        _ => "zzz",
    };
    let base = format!("https://api-takumi-record.mihoyo.com/game_record/app/{path}/api");
    let query = format!("role_id={uid}&server={region}");
    let index_result = record(window, &format!("{base}/index?{query}"), None).await;
    let list_result = if game == "gi" {
        record(
            window,
            &format!("{base}/character/list"),
            Some(json!({"role_id":uid,"server":region})),
        )
        .await
    } else {
        record(window, &format!("{base}/avatar/basic?{query}"), None).await
    };
    let warning = match (&index_result, &list_result) {
        (Err(a), Err(b)) if a == b => Some(format!("战绩和角色获取失败，{a}")),
        (Err(a), Err(b)) => Some(format!("战绩获取失败（{a}），角色获取失败（{b}）")),
        (Err(a), _) => Some(format!("战绩获取失败，{a}")),
        (_, Err(b)) => Some(format!("角色列表获取失败，{b}")),
        _ => None,
    };
    let index = index_result.unwrap_or(Value::Null);
    let list = list_result.unwrap_or(Value::Null);
    let payload = summarize(game, role, &index, &list);
    let msg = if let Some(reason) = warning.as_deref() {
        reason
    } else if payload["characters"].as_array().is_none_or(Vec::is_empty) {
        "已读取绑定信息，米游社未返回角色列表"
    } else if list.is_null() {
        "仅显示米游社战绩页返回的角色"
    } else {
        "已刷新米游社战绩"
    };
    Ok(json!({"msg":msg,"payload":payload}))
}

#[test]
fn limits_profile_fields() {
    let data = json!({"stats":{"active_day_number":12,"achievement_number":30},
        "avatars":[{"name":"示例","level":42,"weapon":{"name":"不应展示"}}]});
    let p = summarize("gi", &Value::Null, &data, &Value::Null);
    assert_eq!(p["characters"][0]["level"], 42);
    assert_eq!(p["days"], 12);
    assert!(p["count"].is_null());
    assert!(!p.to_string().contains("weapon"));
}

#[test]
fn scope_and_account_checks() {
    assert!(path_matches("/binding/api", "/"));
    assert!(!path_matches("/binding/api", "/bind"));
    let a = json!({"game_biz":"a","game_uid":"1"});
    let b = json!({"game_biz":"b","game_uid":"2"});
    assert!(same_account(
        &[a.clone(), b.clone()],
        &[b.clone(), a.clone()]
    ));
    assert!(!same_account(&[a], &[b]));
}
