use super::Reply;
use chrono::{FixedOffset, Utc};
use serde_json::{json, Value};
use std::{collections::HashSet, time::Duration};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const TAKUMI: &str = "https://api-takumi.mihoyo.com";
const LOGIN_ERROR: &str = "未确认登录，请在设置中登录米游社或检查网络。";
const NETWORK: &str = "网络请求失败";

pub fn login(app: &AppHandle) -> Reply<Value> {
    if let Some(existing) = app.get_webview_window("login") {
        existing.set_focus().map_err(|_| "无法激活登录窗口")?;
    } else {
        WebviewWindowBuilder::new(
            app,
            "login",
            WebviewUrl::External("https://user.mihoyo.com/".parse().unwrap()),
        )
        .title("米游社登录 · 完成后关闭此窗口并刷新")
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
    Ok(json!({"msg":"请在官方窗口完成登录"}))
}

// Only fixed official endpoints receive matching WebView cookies. No redirects or cookie export.
async fn call(window: &WebviewWindow, url: &str, tag: &str, body: Option<Value>) -> Reply<Value> {
    let url = Url::parse(url).map_err(|_| NETWORK)?;
    let cookies = window
        .cookies_for_url(url.clone())
        .map_err(|_| LOGIN_ERROR)?;
    let header = cookies
        .iter()
        .map(|c| format!("{}={}", c.name(), c.value()))
        .collect::<Vec<_>>()
        .join("; ");
    if header.is_empty() {
        return Err(LOGIN_ERROR);
    }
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
    let result: Value = request
        .header(reqwest::header::COOKIE, header)
        .send()
        .await
        .map_err(|_| NETWORK)?
        .json()
        .await
        .map_err(|_| NETWORK)?;
    if result["retcode"] != 0 {
        return Err("米游社未确认请求，请检查登录状态");
    }
    Ok(result["data"].clone())
}

pub async fn roles(window: &WebviewWindow) -> Reply<Vec<Value>> {
    call(
        window,
        &format!("{TAKUMI}/binding/api/getUserGameRolesByCookie"),
        "",
        None,
    )
    .await
    .map_err(|_| LOGIN_ERROR)?["list"]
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
    let index = call(window, &format!("{base}/index?{query}"), "", None)
        .await
        .unwrap_or(Value::Null);
    let list = if game == "gi" {
        call(
            window,
            &format!("{base}/character/list"),
            "",
            Some(json!({"role_id":uid,"server":region})),
        )
        .await
    } else {
        call(window, &format!("{base}/avatar/basic?{query}"), "", None).await
    }
    .unwrap_or(Value::Null);
    let payload = summarize(game, role, &index, &list);
    let msg = if payload["characters"].as_array().is_none_or(Vec::is_empty) {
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
