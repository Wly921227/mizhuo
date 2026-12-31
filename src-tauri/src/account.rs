use super::Reply;
use chrono::{FixedOffset, Utc};
use serde_json::{json, Value};
use std::{collections::HashSet, time::Duration};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const LOGIN_ERROR: &str = "未确认登录，请点击左下角账号登录米游社或检查网络。";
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
            let id = identity(main).1;
            let name = nickname(id.as_deref()).await;
            return Ok(json!({"msg":"","payload":{
                "authenticated":true,"accountId":id,"accountName":name
            }}));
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

pub fn identity(w: &WebviewWindow) -> (bool, Option<String>) {
    let Ok(header) = session_header(w, &Url::parse(BINDING).unwrap()) else {
        return (false, None);
    };
    let signed_in = header
        .split("; ")
        .filter_map(|p| p.split_once('='))
        .any(|(key, value)| {
            matches!(
                key,
                "cookie_token_v2" | "cookie_token" | "ltoken_v2" | "ltoken"
            ) && !value.is_empty()
        });
    (
        signed_in,
        public_id(&header).filter(|_| signed_in).map(str::to_owned),
    )
}

// Account IDs are distinct from game UIDs. Never pass session credentials to the UI.
fn public_id(header: &str) -> Option<&str> {
    ["account_id_v2", "account_id", "ltuid_v2", "ltuid"]
        .into_iter()
        .find_map(|name| {
            header
                .split("; ")
                .filter_map(|p| p.split_once('='))
                .find_map(|(key, value)| {
                    (key == name
                        && !value.is_empty()
                        && value.len() <= 20
                        && value.bytes().all(|b| b.is_ascii_digit()))
                    .then_some(value)
                })
        })
}

pub async fn nickname(id: Option<&str>) -> Option<String> {
    let id = id?;
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(4))
        .build()
        .ok()?;
    let result = client
        .get("https://bbs-api.mihoyo.com/user/wapi/getUserFullInfo")
        .query(&[("uid", id)])
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json::<Value>()
        .await
        .ok()?;
    let user = &result["data"]["user_info"];
    if result["retcode"] != 0 || user["uid"] != id {
        return None;
    }
    let name = user["nickname"].as_str()?.trim();
    (!name.is_empty()).then(|| name.to_owned())
}

fn is_account_domain(domain: &str) -> bool {
    ["mihoyo.com", "miyoushe.com"]
        .iter()
        .any(|root| domain == *root || domain.ends_with(&format!(".{root}")))
}

pub async fn logout(w: &WebviewWindow) -> Reply<()> {
    if w.app_handle().get_webview_window("login").is_some() {
        return Err("请先关闭登录窗口");
    }
    let error = "未能清除本机米游社登录，请重试";
    // WebKit and WebView2 schedule the profile wipe asynchronously.
    w.clear_all_browsing_data().map_err(|_| error)?;
    for _ in 0..30 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        let cookies = w.cookies().map_err(|_| error)?;
        if !cookies
            .iter()
            .any(|c| c.domain().is_some_and(is_account_domain))
            && !identity(w).0
        {
            return Ok(());
        }
    }
    Err(error)
}

#[test]
fn account_fields_and_logout_scope() {
    assert_eq!(
        public_id("cookie_token_v2=secret; ltuid=123; account_id_v2=456"),
        Some("456")
    );
    assert_eq!(public_id("cookie_token=123; account_id=not-an-id"), None);
    assert!(is_account_domain(".mihoyo.com"));
    assert!(is_account_domain("user.mihoyo.com"));
    assert!(!is_account_domain("notmihoyo.com"));
    assert!(!is_account_domain("tauri.localhost"));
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
    let is_record = url.host_str() == Some("api-takumi-record.mihoyo.com");
    let mut request = match body {
        Some(data) => client.post(url).json(&data),
        None => client.get(url),
    };
    if is_record {
        request = request
            .header("x-rpc-client_type", "5")
            .header("x-rpc-language", "zh-cn");
    }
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

fn character_id(item: &Value) -> Option<u64> {
    let id = &item["id"];
    id.as_u64()
        .or_else(|| id.as_str()?.parse().ok())
        .filter(|id| *id > 0)
}

// Forward only the fields used by the character panel.
fn rarity(item: &Value) -> Value {
    match &item["rarity"] {
        v @ (Value::Number(_) | Value::String(_)) => v.clone(),
        _ => Value::Null,
    }
}

fn equipment_details(game: &str, row: &Value, properties: &Value) -> Value {
    let stat = |p: &Value| {
        let key = &p["property_type"];
        let key = key
            .as_str()
            .map(str::to_owned)
            .unwrap_or_else(|| key.to_string());
        let name = properties[&key]["name"]
            .as_str()
            .or_else(|| p["info"]["name"].as_str())
            .or_else(|| p["property_name"].as_str())
            .or_else(|| p["name"].as_str())?;
        let value = ["value", "final", "base"]
            .iter()
            .map(|k| &p[*k])
            .find(|v| v.is_number() || v.as_str().is_some_and(|s| !s.is_empty()))?;
        Some(json!({"name":name,"value":value}))
    };
    let gear = |item: &Value| {
        let name = item["name"].as_str().filter(|s| !s.is_empty())?;
        let subs: Vec<_> = item
            .get("sub_property")
            .into_iter()
            .chain(
                item[if game == "gi" {
                    "sub_property_list"
                } else {
                    "properties"
                }]
                .as_array()
                .into_iter()
                .flatten(),
            )
            .filter_map(|property| {
                let mut sub = stat(property)?;
                if game == "zz" || game == "gi" {
                    // 原神养成接口使用 times，部分版本/读屏缓存使用 add 或 count。
                    let count = ["times", "add", "count", "level_up_count"]
                        .iter()
                        .map(|key| &property[*key])
                        .find_map(|value| value.as_u64().or_else(|| value.as_str()?.parse().ok()));
                    if let Some(count) = count {
                        sub["upgrades"] = json!(count);
                    }
                }
                Some(sub)
            })
            .collect();
        let main = item["main_properties"]
            .as_array()
            .and_then(|a| a.first())
            .unwrap_or(&item["main_property"]);
        let refinement = match game {
            "sr" => "rank",
            "zz" => "star",
            _ => "affix_level",
        };
        let slot = match game {
            "zz" => item["equipment_type"].as_u64().map(|n| format!("{n} 号位")),
            "sr" => item["pos"].as_u64().and_then(|n| {
                ["", "头部", "手部", "躯干", "脚部", "位面球", "连结绳"]
                    .get(n as usize)
                    .map(|s| s.to_string())
            }),
            _ => item["pos_name"].as_str().map(str::to_owned),
        };
        let set = item["set"]["name"]
            .as_str()
            .or_else(|| item["set_name"].as_str())
            .or_else(|| item["equip_suit"]["name"].as_str());
        Some(
            json!({"id":item["id"].as_u64(),"name":name,"icon":item["icon"].as_str(),"level":item["level"].as_u64(),
            "rarity":rarity(item),"refinement":item[refinement].as_u64(),
            "slot":slot,"set":set,"main":stat(main),"subs":subs}),
        )
    };
    let weapon = gear(&row[if game == "sr" { "equip" } else { "weapon" }]);
    let pieces = row[if game == "zz" { "equip" } else { "relics" }].as_array();
    let ornaments = row["ornaments"].as_array().filter(|_| game == "sr");
    let relics = pieces.or(ornaments).map(|_| {
        pieces
            .into_iter()
            .flatten()
            .chain(ornaments.into_iter().flatten())
            .filter_map(gear)
            .collect::<Vec<_>>()
    });
    let stats: Vec<_> = row[if game == "gi" {
        "selected_properties"
    } else {
        "properties"
    }]
    .as_array()
    .into_iter()
    .flatten()
    .filter_map(stat)
    .collect();
    if game == "sr" {
        let skills: Vec<_> = [&row["skills"], &row["servant_detail"]["servant_skills"]]
            .into_iter()
            .filter_map(Value::as_array)
            .flatten()
            .filter_map(|s| {
                let id = s["point_id"].as_u64().or_else(|| s["point_id"].as_str()?.parse().ok())?;
                Some(json!({"type":id,"level":s["level"].as_u64()?}))
            })
            .collect();
        let empty = row["equip"]["id"].as_u64() == Some(0);
        return json!({"weapon":weapon,"weaponEmpty":empty,"relics":relics,"stats":stats,"skills":skills});
    }
    if game == "zz" {
        let skills: Vec<_> = row["skills"].as_array()
            .or_else(|| row["skill_list"].as_array())
            .into_iter().flatten().filter_map(|s| {
                Some(json!({"type":s["skill_type"].as_u64()?, "level":s["level"].as_u64()?}))
            }).collect();
        let empty = row.get("weapon").is_some_and(|w| w["id"].as_u64() == Some(0));
        return json!({"weapon":weapon,"weaponEmpty":empty,"relics":relics,"stats":stats,"skills":skills});
    }
    let skills: Vec<_> = row["skill_list"].as_array().into_iter().flatten().filter_map(|s|{
        Some(json!({"group":s["group"].as_u64()?,"level":s["level"].as_u64()?,"name":s["name"].as_str()}))
    }).collect();
    json!({"weapon":weapon,"relics":relics,"stats":stats,"skills":skills})
}

fn merge_details(roster: &mut [Value], data: &Value) -> usize {
    let mut matched = HashSet::new();
    for row in data["list"].as_array().into_iter().flatten() {
        let base = row.get("base").unwrap_or(row);
        let Some(id) = character_id(base) else {
            continue;
        };
        let Some(c) = roster.iter_mut().find(|c| c["id"] == id) else {
            continue;
        };
        if c["icon"].is_null() {
            c["icon"] = json!(base["icon"].as_str());
        }
        let mut detail = equipment_details("gi", row, &data["property_map"]);
        if let Some(previous) = c["detail"].as_object() {
            for key in ["weapon", "relics", "stats", "skills"] {
                if detail[key].is_null() || detail[key].as_array().is_some_and(Vec::is_empty) {
                    if let Some(value) = previous.get(key) {
                        detail[key] = value.clone();
                    }
                }
            }
        }
        c["detail"] = detail;
        matched.insert(id);
    }
    matched.len()
}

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
            let name = ["name_mi18n","name", "full_name_mi18n","full_name", "avatar_name"]
                .iter()
                .filter_map(|k| item[*k].as_str())
                .find(|s| !s.is_empty())?;
            let icon = [
                "role_square_url",
                "hollow_icon_path",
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
            let mut c = json!({"id":character_id(item),"name":name,"icon":icon,"level":item["level"].as_u64(),"rank":rank,
                "rarity":rarity(item),"friendship":item["fetter"].as_u64(),"element":item["element"].as_str(),"elementType":item["element_type"].as_u64()});
            if game == "zz" {
                if let Some(url) = item["hollow_icon_path"].as_str().filter(|s| s.starts_with("https://")) {
                    c["listIcon"] = json!(url);
                }
                if let Some(url) = ["role_square_url", "square_icon", "avatar_icon", "icon"]
                    .iter()
                    .filter_map(|key| item[*key].as_str())
                    .find(|url| url.starts_with("https://"))
                {
                    c["portraitIcon"] = json!(url);
                }
            }
            if game=="sr" && ["equip","relics","ornaments","properties","skills"].iter().any(|k|item.get(*k).is_some()) {
                c["detail"] = equipment_details(game,item,&list["property_info"]);
            }
            Some(c)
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
        Some(-100 | -10001) => Err("登录状态失效，请点击左下角账号重新登录米游社".into()),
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

const ZZZ_API: &str = "https://api-takumi-record.mihoyo.com/event/game_record_zzz/api/zzz";
pub async fn agent(window: &WebviewWindow, roles: &[Value], game: &str, cmd: &str) -> Reply<Value> {
    let biz = match game {
        "sr" => "hkrpg_cn",
        "zz" => "nap_cn",
        _ => return Err("未知游戏"),
    };
    let (uid, region) = binding(roles, biz)?;
    let (expected, raw) = cmd
        .strip_prefix("agent:")
        .or_else(|| cmd.strip_prefix("guide:"))
        .and_then(|s| s.split_once(':'))
        .ok_or("缺少代理人编号")?;
    if expected != uid {
        return Err("账号已变更，请刷新米游社");
    }
    let id = raw
        .parse::<u64>()
        .ok()
        .filter(|n| *n > 0)
        .ok_or("代理人编号无效")?;
    let url = format!("{ZZZ_API}/avatar/info?role_id={uid}&server={region}&id_list%5B%5D={id}");
    let data = if game == "zz" && cmd.starts_with("agent:") {
        record(window, &url, None).await
    } else {
        crate::official::read(window, game, uid, region, Some(id)).await
    };
    let data = match data {
        Ok(data) => data,
        Err(msg) => return Ok(json!({"msg":msg})),
    };
    let row = data["avatar_list"]
        .as_array()
        .into_iter()
        .flatten()
        .find(|r| character_id(r) == Some(id))
        .ok_or("米游社未返回该角色详情")?;
    Ok(json!({"msg":"","payload":equipment_details(game,row,&Value::Null)}))
}

pub async fn profile(window: &WebviewWindow, game: &str, roles: &[Value]) -> Reply<Value> {
    let g = GAMES.iter().find(|g| g.id == game).ok_or("请选择游戏")?;
    let (uid, region) = binding(roles, g.biz)?;
    let role = roles
        .iter()
        .find(|r| r["game_biz"] == g.biz)
        .ok_or("未找到绑定")?;
    let base = match game {
        "gi" => "https://api-takumi-record.mihoyo.com/game_record/app/genshin/api",
        "sr" => "https://api-takumi-record.mihoyo.com/game_record/app/hkrpg/api",
        _ => ZZZ_API,
    };
    let query = format!("role_id={uid}&server={region}");
    let index_result = record(window, &format!("{base}/index?{query}"), None).await;
    let list_result = if game == "gi" {
        record(
            window,
            &format!("{base}/character/list"),
            Some(json!({"role_id":uid,"server":region})),
        )
        .await
    } else if game == "sr" {
        record(
            window,
            &format!("{base}/avatar/info?{query}&need_wiki=true"),
            None,
        )
        .await
    } else {
        record(window, &format!("{base}/avatar/basic?{query}"), None).await
    };
    let mut from_page = false;
    let list_result = if list_result.as_ref().map_or(true, |data| {
        !["list", "avatar_list", "avatars"]
            .iter()
            .any(|k| data[*k].as_array().is_some_and(|a| !a.is_empty()))
    }) {
        match crate::official::read(window, game, uid, region, None).await {
            Ok(data) => {
                from_page = true;
                Ok(data)
            }
            Err(msg) => Err(msg),
        }
    } else {
        list_result
    };
    let warning = match (&index_result, &list_result) {
        (Err(_), Ok(_)) if from_page => {
            Some("角色已通过官方养成工具同步，部分账号统计暂不可用".into())
        }
        (Err(a), Err(b)) if a == b => Some(format!("战绩和角色获取失败，{a}")),
        (Err(a), Err(b)) => Some(format!("战绩获取失败（{a}），角色获取失败（{b}）")),
        (Err(a), _) => Some(format!("战绩获取失败，{a}")),
        (_, Err(b)) => Some(format!("角色列表获取失败，{b}")),
        _ => None,
    };
    let index = index_result.unwrap_or(Value::Null);
    let list = list_result.unwrap_or(Value::Null);
    let mut payload = summarize(game, role, &index, &list);
    if from_page {
        payload["source"] = json!("guide");
        payload["count"] = json!(payload["characters"].as_array().unwrap().len());
    }
    if game == "gi" && from_page {
        merge_details(payload["characters"].as_array_mut().unwrap(), &list);
    }
    // Calculator IDs can still be used when character/list is unavailable.
    if game == "gi" {
        let roster = payload["characters"].as_array_mut().unwrap();
        let ids: Vec<_> = roster.iter().filter_map(character_id).collect();
        if !ids.is_empty() {
            let result = record(
                window,
                &format!("{base}/character/detail"),
                Some(json!({"role_id":uid,"server":region,"character_ids":ids})),
            )
            .await;
            let error = match result {
                Ok(data) => (merge_details(roster, &data) < roster.len())
                    .then_some("部分角色详情未返回".to_string()),
                Err(e) => Some(format!("角色详情获取失败，{e}")),
            };
            if let Some(reason) = error {
                payload["detailError"] = json!(reason);
            }
        }
    }
    if let Some(reason) = &warning {
        payload["warning"] = json!(reason);
    }
    let msg = if let Some(reason) = warning.as_deref() {
        reason
    } else if payload["characters"].as_array().is_none_or(Vec::is_empty) {
        "已读取绑定信息，米游社未返回角色列表"
    } else if let Some(error) = payload["detailError"].as_str() {
        error
    } else if from_page {
        "角色已通过官方养成工具同步"
    } else if list.is_null() {
        "仅显示米游社战绩页返回的角色"
    } else {
        "已刷新米游社战绩"
    };
    Ok(json!({"msg":msg,"payload":payload}))
}

#[test]
fn starrail_includes_planar_ornaments_and_light_cone() {
    let list = json!({"property_info":{"5":{"name":"速度"}},"avatar_list":[{
        "id":1001,"name":"测试","properties":[{"property_type":5,"final":"141"}],
        "skills":[{"point_id":"1001002","level":8}],
        "servant_detail":{"servant_skills":[{"point_id":1407301,"level":5}]},
        "equip":{"name":"光锥","rank":3,"icon":"https://a.mihoyo.com/cone.png"},
        "relics":[{"pos":1,"name":"头","properties":[{"property_type":5,"value":"2"}]}],
        "ornaments":[{"pos":6,"name":"绳","main_property":{"property_name":"攻击力","value":"43%"}}]
    }]});
    let profile = summarize("sr", &Value::Null, &Value::Null, &list);
    let d = &profile["characters"][0]["detail"];
    assert_eq!(d["weapon"]["refinement"], 3);
    assert_eq!(d["weapon"]["icon"], "https://a.mihoyo.com/cone.png");
    assert_eq!(d["stats"][0]["value"], "141");
    assert_eq!(d["relics"][0]["subs"][0]["name"], "速度");
    assert_eq!(d["skills"],json!([{"type":1001002,"level":8},{"type":1407301,"level":5}]));
    assert_eq!(d["relics"][1]["slot"], "连结绳");
    assert_eq!(d["relics"][1]["main"]["value"], "43%");
}

#[test]
fn zzz_agent_and_discs_preserve_official_fields() {
    let row = json!({"name_mi18n":"代理人","id":123,"rarity":"S","role_square_url":"https://a.mihoyo.com/head",
      "properties":[{"property_name":"攻击力","base":"10","final":"12"}],
      "skills":[{"skill_type":0,"level":10},{"level":3}],
      "weapon":{"name":"音擎","rarity":"A","star":4},
      "equip":[{"equipment_type":5,"name":"驱动盘","equip_suit":{"name":"套装"},
        "main_properties":[{"property_name":"生命值","base":"12%"}],
        "properties":[{"property_name":"防御力","base":"8","level":1},
          {"property_name":"攻击力","base":"19","add":0},
          {"property_name":"暴击率","base":"7.2%","add":"2"}]}]});
    let p = summarize(
        "zz",
        &Value::Null,
        &Value::Null,
        &json!({"avatar_list":[row]}),
    );
    assert_eq!(p["characters"][0]["icon"], "https://a.mihoyo.com/head");
    let d = equipment_details("zz", &row, &Value::Null);
    assert_eq!(d["skills"], json!([{"type":0,"level":10}]));
    assert_eq!(d["weapon"]["rarity"], "A");
    assert_eq!(d["weapon"]["refinement"], 4);
    assert_eq!(d["stats"][0]["value"], "12");
    assert_eq!(d["relics"][0]["slot"], "5 号位");
    assert_eq!(d["relics"][0]["main"]["value"], "12%");
    assert_eq!(d["relics"][0]["subs"][0]["value"], "8");
    let subs = &d["relics"][0]["subs"];
    assert!(subs[0]["upgrades"].is_null());
    assert_eq!(subs[1]["upgrades"], 0);
    assert_eq!(subs[2]["upgrades"], 2);
    assert_eq!(d["relics"][0]["set"], "套装");
}

#[test]
fn matches_equipment_by_id_and_resolves_stats() {
    let mut roster = vec![json!({"id":1}), json!({"id":2})];
    let data = json!({"property_map":{"9":{"name":"暴击率"}},"list":[
        {"base":{"id":"2"},"weapon":{"name":"剑","affix_level":2,"secret":"private"},
         "relics":[{"name":"花","main_property":{"property_type":9,"value":"3%"},
         "sub_property_list":[{"property_type":9,"value":"2%"}]}]},
        {"base":{"id":3},"weapon":{"name":"其他"}}]});
    assert_eq!(merge_details(&mut roster, &data), 1);
    assert!(roster[0]["detail"].is_null());
    let detail = &roster[1]["detail"];
    assert_eq!(detail["weapon"]["refinement"], 2);
    assert_eq!(detail["relics"][0]["main"]["name"], "暴击率");
    assert_eq!(detail["relics"][0]["subs"][0]["value"], "2%");
    assert!(!detail.to_string().contains("private"));
}

#[test]
fn zenless_portrait_keeps_detail_art() {
    let data = json!({"list":[{"name":"示例","hollow_icon_path":"https://example.com/art",
        "square_icon":"https://example.com/face"}]});
    let p = summarize("zz", &Value::Null, &Value::Null, &data);
    assert_eq!(p["characters"][0]["icon"], "https://example.com/art");
    assert_eq!(p["characters"][0]["listIcon"], "https://example.com/art");
    assert_eq!(p["characters"][0]["portraitIcon"], "https://example.com/face");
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
