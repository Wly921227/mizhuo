"use strict";
const $ = (s) => document.querySelector(s);
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (k) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        k
      ],
  );
const paths = {
  user:"M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  switch:"M3 7h17l-4-4M21 17H4l4 4",
  logout:"M10 3H4v18h6M9 12h12m-5-5 5 5-5 5",
  search:"M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  star:"M12 2l3.1 6.3 7 .95-5.05 5 1.2 7L12 18l-6.25 3.25 1.2-7-5.05-5 7-.95Z",
  back:"M15 5l-7 7 7 7",
  refresh:
    "M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  characters: "M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 3q4 1 4 7",
  achievements: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v6m-5 1h10",
  sign: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5 3 3 5-5",
  settings:"M10 2h4l.6 2.4 2 .9 2.2-1.2 2.8 3-1.4 2.2.7 1.8 2.1.6v3.2l-2.4.6-.9 1.7 1.1 2.1-2.8 2.5-2.1-1.3-2 .7-.6 1.8H10l-.6-2.2-1.8-.8-2.1 1.1-2.6-2.7 1.2-2.2-.8-1.8-2.3-.6v-3.3l2.4-.6.8-1.8L3 6l2.8-2.6 2.1 1.3 1.6-.6z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  close: "M5 5l14 14M5 19 19 5",
  gem: "M7 4h10l5 6-10 11L2 10ZM2 10h20m-10 11-4-11 4-6 4 6-4 11",
};
const icon = (key, fill = false) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="' +
  (fill ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[key] +
  '"/></svg>';
const games = {gi:["原神","命座"],zz:["绝区零","影画"],sr:["崩坏：星穹铁道","星魂"]};
const bridge = window.desktop ?? window.webkit?.messageHandlers?.mizhuo;
const load = (k, v) => {
  try {
    if (window.desktop) return window.desktop.values[k] ?? v;
    return JSON.parse(localStorage.getItem("mz." + k)) ?? v;
  } catch {
    return v;
  }
};
function save(k, v) {
  try {
    if (window.desktop) return window.desktop.save(k, v);
    localStorage.setItem("mz." + k, JSON.stringify(v));
  } catch {
    toast("无法写入本地偏好设置");
  }
}
let enabled = load("enabled", Object.keys(games));
let game = enabled[0], page = "home", busy = false, timer;
const profiles = {};
const syncErrors = {};
let requestedGame;
let loggedIn = false, accountId = "", accountName = "", startup, version;
const badges = {gi:"原",zz:"绝",sr:"星"};
// display.icon.url from the official MiHoYo launcher getGames catalog.
const gameIcons = {
  gi:"https://launcher-webstatic.mihoyo.com/launcher-public/2025/10/14/9ebf1bc5af2d83ca5fca21adb49cf341_1713549758249501746.png",
  zz:"https://launcher-webstatic.mihoyo.com/launcher-public/2026/09/02/894b89b5aaea805f6420156c7c07a1a3_1073444568422177775.png",
  sr:"https://launcher-webstatic.mihoyo.com/launcher-public/2026/05/14/d824123e77e762a0f350df1b560dcad0_8859327557457118203.png",
};
function badge(k) {
  return `<b class="badge ${k}" aria-hidden="true">${badges[k]}${officialImage(gameIcons[k])}</b>`;
}
const labels = {home:"账号总览",characters:"角色",achievements:"成就"};
const levels = {gi:"冒险等阶",zz:"绳网等级",sr:"开拓等级"};
const achievementRows = () => game === "gi" ? window.achievements : window.gameAchievements?.[game];

function nav() {
  $("#games").innerHTML = enabled.map(k => {
    const name = games[k][0], active = game === k;
    return `<button data-game="${k}" aria-expanded="${active}" class="${active ? "on" : ""}" title="${name}">
      ${badge(k)}<span>${name}</span></button>
      ${active ? `<div class="submenu">${["characters","achievements"].map(key =>
        `<button data-act="${key}" ${page === key ? 'aria-current="page"' : ""}>${icon(key)}<span>${labels[key]}</span></button>`
      ).join("")}</div>` : ""}`;
  }).join("");
  $("[data-act=settings]").innerHTML = icon("settings");
  $("[data-act=sign]").innerHTML = icon("sign")+"<span>签到</span>";
  drawAccount();
  updateSignBadge();
}

function drawAccount() {
  const b = $("[data-act=account]");
  const title = !bridge ? "离线版" : loggedIn ? accountName || "米游社账号" : "登录米游社";
  const subtitle = loggedIn ? (accountId ? "ID "+accountId : "已登录") : "";
  b.title = [title,subtitle].filter(Boolean).join(" · ");
  b.setAttribute("aria-label",b.title);
  b.innerHTML = `<i class="user-icon">${icon("user")}</i><span>${esc(title)}${subtitle ? `<small>${esc(subtitle)}</small>` : ""}</span>`;
}

function officialImage(link) {
  let src = "";
  try {
    const url = new URL(link);
    if (url.protocol === "https:" && !url.username && !url.password &&
        /\.(mihoyo\.com|miyoushe\.com|hoyoverse\.com|hoyolab\.com|yuanshen\.com)$/.test(url.hostname)) src = url.href;
  } catch {}
  return src ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">` : "";
}
function portrait(c, character = false, list = false) {
  const agent = character && game === "zz";
  const wide = agent && list && officialImage(c.listIcon || c.icon);
  const image = wide || (agent && officialImage(c.portraitIcon)) || officialImage(c.icon);
  return `<span class="portrait${agent ? " agent-avatar" : ""}" aria-hidden="true">${esc(c.name[0])}${image}</span>`;
}
document.addEventListener("error",e => {
  if (e.target.matches?.(".portrait img,.badge img,.hero img")) e.target.remove();
},true);

const slots = ["生之花","死之羽","时之沙","空之杯","理之冠"];
const itemKey = r => JSON.stringify([r.id,r.name,r.level]);
const characterKey = c => JSON.stringify([c.level,c.detail.weapon?.name,c.detail.weapon?.level,
  c.detail.relics.map(itemKey)]);
function restoreScans(profile) {
  const artifacts = load("giArtifacts",{}), attributes = load("giScreenStats",{});
  const rows = profile.characters.filter(c=>c.id && c.detail?.relics?.length);
  // Old scans have no UID. Only adopt them after confirming complete builds.
  const owner = load("giScanOwner",null);
  if (!profile.uid || (owner && owner !== profile.uid)) return;
  if (!owner) {
    const matches = rows.filter(c=>c.detail.relics.length === 5 &&
      attributes[c.id]?.base === characterKey(c));
    if (matches.length < 2) return;
    save("giScanOwner",profile.uid);
  }
  for (const c of rows) {
    const a = attributes[c.id];
    if (a?.base === characterKey(c) && !c.detail.stats.length && a.stats) {
      c.detail.stats = Object.entries(a.stats).map(([name,value])=>({name,value}));
      c.detail.localStats = true;
    }
    for (const r of c.detail.relics) {
      const slot = slots.indexOf(r.slot)+1;
      const old = artifacts[c.id]?.[slot];
      // base contains the synchronized ID, name and level. old.name can be OCR text.
      if (!slot || !r.id || !old || old.slot !== slot || old.base !== itemKey(r) ||
          old.level !== r.level || r.main || r.subs.length) continue;
      if (old.screenMain && old.screenMain !== "未识别主词条") r.main = {name:"主词条",value:old.screenMain};
      r.subs = (old.screenSubs || []).map(value =>
        value && typeof value === "object" ? normalizeSub(value) : parseScannedSub(value));
      r.local = !!(r.main || r.subs.length);
    }
  }
}
function statLine(p) {
  return `<span>${esc(p.name)} <b>${esc(p.value)}</b></span>`;
}

function parseScannedSub(value) {
  const text = String(value ?? "").replace(/[\u200b\uFEFF]/g, "").trim();
  const names = ["元素充能效率", "暴击伤害", "暴击率", "元素精通", "防御力", "攻击力", "生命值"];
  const name = names.find(n=>text.startsWith(n));
  return name ? {name, value:text.slice(name.length).trim() || "—"} : {name:"", value:text};
}

function normalizeSub(sub) {
  const base = {...sub};
  const name = String(base.name ?? "").replace(/[\u200b\uFEFF]/g, "").trim();
  const value = String(base.value ?? "").replace(/[\u200b\uFEFF]/g, "").trim();
  // GI scan/cache data has appeared in both shapes: {name:"", value:"攻击力+16"}
  // and {name:"攻击力+16", value:""}. Always split the complete stat before render.
  for (const raw of [value, name]) {
    const parsed = parseScannedSub(raw);
    if (parsed.name && parsed.value !== "—") return {...base, ...parsed};
  }
  return {...base, name, value};
}

const gearNames = {
  gi:["武器","圣遗物","精炼"], sr:["光锥","遗器","叠影"], zz:["音擎","驱动盘","星级"],
};
function rarityLabel(value) {
  return value && (game === "zz" ? value+" 级" : value+"★");
}
function equipment(item, weapon = false) {
  const meta = [item.slot, item.set, rarityLabel(item.rarity),
    weapon && item.refinement && gearNames[game][2]+" "+item.refinement].filter(Boolean);
  return `<article class="gear item">${portrait(item)}<div class="grow">
    <small>${meta.map(esc).join(" · ")}</small><b title="${esc(item.name)}">${esc(item.name)}</b>
    ${item.main ? `<div class="primary-stat">${statLine(item.main)}</div>` : ""}
    <div class="properties">${item.subs.map(statLine).join("")}</div>
    ${item.local && !item.main ? "<small>主词条未识别</small>" : ""}</div>
    ${item.level != null ? `<span class="item-level">${weapon ? "Lv. " : "+"}${esc(item.level)}</span>` : ""}</article>`;
}

function relicCard(item) {
  const subs = (item.subs || []).map(normalizeSub);
  const meta = [item.slot || "槽位未知", rarityLabel(item.rarity)].filter(Boolean);
  const main = item.main;
  const rows = subs.map(s=>{
    const count = s.upgrades;
    const known = Number.isInteger(count) && count >= 0 && count <= 5;
    const label = known ? (count ? "+"+count : "0") : "—";
    return `<tr><th scope="row" class="disc-name" style="text-align:left">${esc(s.name)}</th> <td>${esc(s.value)}</td>
      ${game==="sr" ? "" : `<td><span class="disc-count${known && count ? " raised" : ""}" title="${known ? "强化 "+count+" 次" : "未返回强化次数"}">${label}</span></td>`}</tr>`;
  }).join("");
  return `<article class="gear disc">
    <div class="disc-head">${portrait(item)}<div>
      <small>${meta.map(esc).join(" · ")}</small>
      <strong title="${esc(item.name)}">${esc(item.set || item.name)}</strong></div>
      ${item.level != null ? `<span class="item-level">Lv. ${esc(item.level)}</span>` : ""}</div>
    ${main || rows ? `<div class="disc-main"><span>${esc(main?.name || "主词条未返回")}</span> <strong>${esc(main?.value ?? "—")}</strong></div>
      ${rows ? `<table><thead><tr><th>副词条</th><th>数值</th>${game==="sr" ? "" : "<th>强化</th>"}</tr></thead><tbody>${rows}</tbody></table>` :
        "<small>副词条未返回</small>"}` : ""}
  </article>`;
}

function railRelics(items) {
  if (!items) return "<p>未返回遗器信息</p>";
  if (!items.length) return "<p>未装备遗器或位面饰品</p>";
  const groups=[["遗器",["头部","手部","躯干","脚部"]],["位面饰品",["位面球","连结绳"]]];
  const known=groups.flatMap(([,slots])=>slots);
  const rest=items.filter(r=>!known.includes(r.slot));
  const grid=list=>`<div class="disc-grid rail-relics">${list.map(relicCard).join("")}</div>`;
  return groups.map(([name,slots])=>{
    const pieces=slots.flatMap(slot=>items.filter(r=>r.slot===slot));
    const missing=slots.filter(slot=>!pieces.some(r=>r.slot===slot));
    return `<h4>${name} · ${pieces.length}/${slots.length}</h4>${grid(pieces)}
      ${missing.length ? `<small>${missing.join("、")}未返回装备信息</small>` : ""}`;
  }).join("")+(rest.length ? "<h4>槽位未知</h4>"+grid(rest) : "");
}

function relicCards(items, {empty, order, missingLabel}) {
  if (!items) return `<p>未返回${empty}信息</p>`;
  if (!items.length) return `<p>未装备${empty}</p>`;
  const sorted = [...items].sort((a,b)=>(order(a.slot)||9)-(order(b.slot)||9));
  const missing = missingLabel?.slots.filter(slot=>!items.some(r=>missingLabel.matches(r.slot,slot))) || [];
  const incomplete = items.some(r=>!r.main && !(r.subs||[]).length);
  return `${incomplete && empty==="圣遗物" ? "<small>部分装备详情未返回</small>" : ""}<div class="disc-grid">${sorted.map(relicCard).join("")}</div>
    ${missing.length ? `<small>${missing.join("、")}${missingLabel.text}</small>` : ""}`;
}

function driveDiscs(discs) {
  const slot = disc => Number(/^([1-6])\s*号位$/.exec(disc)?.[1] || 7);
  return relicCards(discs,{empty:"驱动盘",order:slot,missingLabel:{slots:[1,2,3,4,5,6],matches:(value,n)=>slot(value)===n,text:" 号位未返回装备信息"}});
}

function genshinRelics(items) {
  const order = {"生之花":1,"死之羽":2,"时之沙":3,"空之杯":4,"理之冠":5};
  return relicCards(items,{empty:"圣遗物",order:slot=>order[slot],missingLabel:{slots:Object.keys(order),matches:(value,slot)=>value===slot,text:"未返回装备信息"}});
}

const favorites = new Set(load("star",[]));
const favoriteKey = c => game+"-"+(c.id ?? c.name);
const pinned = c => favorites.has(favoriteKey(c));
const selection = {};
function hero(c) {
  const d = c.detail;
  const [weapon,pieces] = gearNames[game];
  return `<div class="hero ${game}"><svg class="sky" viewBox="0 0 510 205" aria-hidden="true"><g fill="none" stroke="white" opacity=".28"><circle cx="381" cy="136" r="125"/><circle cx="381" cy="136" r="151" stroke-dasharray="2 6"/><path d="M46 187L169 94L216 114L283 40L341 148L486 34M121 0L204 50L283 40L238 202"/></g><g fill="#fff" opacity=".75">${[
    [169, 94],
    [216, 114],
    [283, 40],
    [204, 50],
    [486, 34],
    [238, 190],
    [134, 163],
    [445, 17],
  ]
    .map(
      ([x, y]) =>
        '<path transform="translate(' +
        x +
        " " +
        y +
        ')" d="M0-6L1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z"/>',
    )
    .join("")}</g></svg>
    ${officialImage(c.icon)}<small>${games[game][0]}　/　角色档案</small>
    <h1>${esc(c.name)}<button class="pin" id="pin" aria-label="${pinned(c) ? "取消收藏" : "收藏"}">${icon("star",pinned(c))}</button></h1>
    <div class="row"><span>Lv. ${esc(c.level ?? "—")}</span><span>${games[game][1]} ${esc(c.rank ?? "—")}</span></div>
    <footer>${pieces}　${d?.relics?.length ?? "—"} / ${game==="gi"?5:6}　 ·　${weapon} Lv. ${esc(d?.weapon?.level ?? "—")}</footer></div>`;
}
function talents(skills) {
  if (!skills?.length) return "";
  return `<div class="title"><h3>天赋等级</h3><small>养成计算器记录</small></div><div class="skills">${
    [[31,"普通攻击"],[32,"元素战技"],[39,"元素爆发"]].map(([key,label])=>{
      const skill=skills.find(s=>s.group%100===key);
      return `<div title="${esc(skill?.name || label)}"><small>${label}</small><b>${esc(skill?.level ?? "—")}</b></div>`;
    }).join("")}</div>`;
}

let pendingAgent;
function attributes(d) {
  if (!d.stats.length) return "";
  const basic = ["生命值上限","攻击力","防御力","元素精通","体力上限"];
  const group = stats => `<div class="grid stats">${stats.map(statLine).join("")}</div>`;
  const first = d.localStats ? basic.map(name=>d.stats.find(s=>s.name===name)).filter(Boolean) : d.stats;
  const more = d.stats.filter(s=>!first.includes(s));
  return `<div class="title"><h3>角色属性</h3><small>${d.localStats ? "本机读屏记录" : ""}</small></div>
    ${group(first)}${more.length ? `<details><summary>详细信息 · 进阶与元素属性</summary>${group(more)}</details>` : ""}`;
}
function relicSection(items,name,cached) {
  if (game==="sr") return railRelics(items);
  const incomplete=game==="gi" && items?.length && !items.some(r=>r.main || r.subs.length);
  const note=cached ? "本机读屏 · "+cached+" 件" : incomplete ? "暂无匹配的主副词条" : "";
  const count=items ? items.length+" / "+(game==="gi" ? 5 : 6) : "";
  const title=`<div class="title"><h3>${name} <small>${count}</small></h3><small>${note}</small></div>`;
  if (game==="zz") return title+driveDiscs(items);
  if (game==="gi") return title+genshinRelics(items);
  const cards=items?.length ? items.map(r=>equipment(r)).join("") :
    `<p>${items ? "未装备"+name : "未返回"+name+"信息"}</p>`;
  return title+`<div class="grid">${cards}</div>`;
}

function showCharacter(c, error = "") {
  const [weapon,pieces] = gearNames[game];
  const d = c.detail;
  const guides = game==="sr" ? window.railGuides : game==="zz" ? window.agentGuides : game==="gi" ? window.genshinGuides : null;
  const guide = guides?.match(c);
  const report = d && guides?.report ? guides.report(c) : "";
  let html = hero(c) + report + (guide ? '<div id="guide-view"></div>' : "");
  if (d) {
    const cached = d.relics?.filter(r=>r.local).length;
    if (game === "gi" && profiles.gi.detailError && (!d.stats.length || !d.relics?.length ||
        d.relics.some(r=>!r.main || !r.subs.length))) {
      html += `<p role="alert">${esc(profiles.gi.detailError)}，可刷新米游社重试。</p>`;
    }
    html += `${guide ? "" : attributes(d)}
      ${game==="sr" ? (guides?.traces?.(guide,d.skills) || "") : game==="gi" ? talents(d.skills) : ""}
      <div class="title"><h3>${weapon}</h3></div>${d.weapon ? equipment(d.weapon,true) : `<p>未返回${weapon}信息</p>`}
      ${relicSection(d.relics,pieces,cached)}`;
  } else if ((game === "zz" || (game === "sr" && profiles.sr.source === "guide")) && bridge && c.id && !error && !busy) {
    const cmd = `${profiles[game].source === "guide" ? "guide" : "agent"}:${profiles[game].uid}:${c.id}`;
    pendingAgent = {cmd,c,game};
    html += `<p role="status">正在查询${weapon}和${pieces}…</p>`;
    request(cmd);
  } else {
    html += `<p>${esc(error || profiles[game].detailError || "米游社未返回该角色的装备详情")}，可刷新米游社重试。</p>`;
  }
  if (d && profiles[game].source === "guide") html += game === "gi" ? "<small>角色名单来自官方养成计算器。</small>" : "<small>装备清单来自官方养成工具。</small>";
  $("#detail").innerHTML = html;
  if (guide) guides.mount($("#guide-view"),guide,c);
  $("#pin").onclick = () => {
    if (pinned(c)) favorites.delete(favoriteKey(c));
    else favorites.add(favoriteKey(c));
    save("star",[...favorites]);
    $("#query").oninput();
  };
}

function summary(profile) {
  const rows = achievementRows() || [];
  const goals = new Set(rows.map(a=>a.choice ? "branch-"+a.choice : a.id));
  const done = new Set(load(game+"Achievements",[]));
  const account = profile ? `<h2>${esc(profile.nickname || games[game][0])}</h2>
    <p>UID ${esc(profile.uid)}　·　${esc(profile.server)}</p>` :
    `<h2>尚未同步账号</h2><p>${bridge ? (loggedIn ? "请刷新米游社以获取当前游戏的账号和角色。" : "点击左下角登录米游社，同步账号和角色。") : "请在桌面应用中登录米游社。离线版可查看成就。"}</p>`;
  const metrics = [[levels[game],profile?.level],["活跃天数",profile?.days],["拥有角色",profile?.count],["游戏内成就",profile?.achievements]];
  $("#content").innerHTML = `<section class="account">
    <div>${account}${syncErrors[game] ? `<p role="alert">${esc(syncErrors[game])}</p>` : ""}</div>
    </section>
    <div class="metrics">${metrics.map(([name,n])=>`<div><small>${name}</small><b>${esc(n ?? "—")}</b></div>`).join("")}</div>
    <section><div class="title"><h2>角色</h2><button data-act="characters">查看全部 ›</button></div>
    ${profile?.characters.length ? `<div class="preview">${profile.characters.slice(0,7).map((c,i)=>`<button data-character="${i}">${portrait(c,true)}${esc(c.name)}</button>`).join("")}</div>` :
      '<p>暂无米游社角色数据</p>'}</section>
    <section><div class="title"><h2>成就</h2><button data-act="achievements">全成就列表 ›</button></div>
      <p>本机手动记录　${done.size} / ${goals.size || "—"}</p>
      <progress max="${goals.size || 1}" value="${done.size}" aria-label="本机成就"></progress>
      <small>本机勾选进度与米游社成就总数分别统计。</small></section>`;
}

function setupChecks(rows,guides,refresh) {
  const {evaluate,labels,badges}=guides;
  const host=$("#check-controls");
  host.innerHTML=`<div class="check-tools">
    <select aria-label="养成筛选" id="check-state">
      <option value="all">全部状态</option><option value="fail">仅未达标</option>
      <option value="pending">待检查</option><option value="partial">资料不全</option>
      <option value="missing">暂无标准</option><option value="pass">已达标</option>
    </select>
    <select aria-label="角色排序" id="check-sort">
      <option value="default">默认排序</option><option value="issues">未达标优先</option>
      <option value="level">等级优先</option>
    </select></div>
    <div class="check-keys">${Object.entries(labels).map(([key,name])=>
      `<button data-issue="${key}" aria-pressed="false" title="筛选${name}未达标的角色">${name}</button>`).join("")}</div>
    <small id="coverage"></small>`;
  const state=$("#check-state"), sort=$("#check-sort");
  const keys=new Set();
  const update=()=>{ $("#list").scrollTop=0; refresh(); };
  state.onchange=()=>{
    keys.clear();
    host.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",false));
    update();
  };
  sort.onchange=update;
  host.onclick=e=>{
    const key=e.target.dataset.issue;
    if (!key) return;
    if (keys.has(key)) keys.delete(key); else keys.add(key);
    e.target.setAttribute("aria-pressed",keys.has(key));
    state.value=keys.size ? "fail" : "all";
    update();
  };
  let results;
  return {
    apply(matches) {
      results=new Map(rows.map(c=>[c,evaluate(c)]));
      const complete=rows.filter(c=>results.get(c).complete).length;
      $("#coverage").textContent=`已获取详情 ${rows.filter(c=>c.detail).length}/${rows.length} · 可完整判断 ${complete}/${rows.length}`;
      const filtered=matches.filter(c=>{
        const r=results.get(c);
        if (state.value==="fail") return r.issues.some(k=>!keys.size || keys.has(k));
        if (state.value==="missing") return r.missing;
        return state.value==="all" || state.value===r.status;
      });
      const level=(a,b)=>(b.level||0)-(a.level||0) || (a.id||0)-(b.id||0);
      if (sort.value==="issues") {
        const rank=c=>results.get(c).issues.length || (results.get(c).complete ? 0 : -1);
        filtered.sort((a,b)=>rank(b)-rank(a) || level(a,b));
      } else if (sort.value==="level") filtered.sort(level);
      return filtered;
    },
    badges:c=>badges(results.get(c))
  };
}

function characters(profile) {
  const rows = profile?.characters || [];
  let mode = "all";
  $("main").insertAdjacentHTML("beforebegin",`<div id="side">
    <header><h2>角色库</h2><span id="count"></span></header>
    <div id="search">${icon("search")}<input type="search" id="query" aria-label="搜索角色、武器或装备" placeholder="搜索角色、武器或装备"></div>
    <div id="tabs"></div><div id="check-controls"></div><div id="list"></div></div>`);
  $("main").innerHTML = `<div id="top"><button class="back" aria-label="返回列表">${icon("back")}</button>
    <time>${rows.length ? "已拥有清单 · "+esc(profile.synced) : "暂无角色数据"}</time>
    ${bridge ? `<button data-act="refresh">${icon("refresh")}刷新角色</button>` : ""}</div>
    <article id="detail" class="character-detail"></article>`;
  $("#top .back").onclick = ()=>document.body.classList.remove("focus");
  const guides=game==="sr" ? window.railGuides : game==="zz" ? window.agentGuides : null;
  const checks=guides?.evaluate && setupChecks(rows,guides,()=>filter(false));
  function filter(display=true,keepDetail=false) {
    const q = $("#query").value.trim().toLowerCase();
    let matches = rows.filter(c=>(mode!=="fav" || pinned(c)) &&
      [c.name,c.detail?.weapon?.name,...(c.detail?.relics||[]).map(r=>r.name)].join(" ").toLowerCase().includes(q));
    if (mode==="level") matches.sort((a,b)=>b.level-a.level || b.rank-a.rank);
    if (checks) matches=checks.apply(matches);
    const active = matches.find(c=>selection[game]===c) || (display ? matches[0] : null);
    if (!keepDetail) selection[game] = active;
    $("#count").textContent = matches.length;
    const tabs=[["all","全部"],["fav","收藏"]];
    if (!checks) tabs.push(["level","等级优先"]);
    $("#tabs").innerHTML = tabs.map(([key,label])=>
      `<button data-mode="${key}" class="${key===mode?"on":""}">${label}</button>`).join("");
    const scroll=$("#list").scrollTop;
    $("#list").innerHTML = matches.map(c=>`<button data-character="${rows.indexOf(c)}" class="${checks ? "rated " : ""}${active===c?"on":""}">
      ${portrait(c,true,true)}<span class="grow"><b>${esc(c.name)}${pinned(c)?" ★":""}</b>
      <small>${esc(c.detail?.weapon?.name || (c.rank!=null ? games[game][1]+" "+c.rank : "装备未知"))}</small></span>
      <span class="lv">Lv. ${esc(c.level ?? "—")}</span>${checks ? checks.badges(c) : ""}</button>`).join("") ||
      `<p class="empty">${q || (checks && rows.length) ? "没有匹配的角色" : mode==="fav" ? "点击角色旁的星标收藏" : "暂无角色，请刷新米游社数据。"}</p>`;
    $("#list").scrollTop=scroll;
    if (keepDetail || (!display && active)) { lock(); return; }
    if (!active) {
      $("#detail").innerHTML = `<div class="empty">${matches.length ? "请选择角色查看详情" : "没有可展示的角色"}</div>`;
      document.body.classList.remove("focus");
    } else if (!matchMedia("(max-width:720px)").matches || document.body.classList.contains("focus")) {
      showCharacter(active);
    }
    $("main").scrollTop=0;
    lock();
  }
  $("#tabs").onclick = e=>{
    if (!e.target.dataset.mode) return;
    mode = e.target.dataset.mode;
    $("#list").scrollTop=0;
    filter();
  };
  $("#query").oninput = ()=>filter();
  if (checks) $("#list").refreshChecks=()=>filter(false,true);
  filter();
}

function render(openDetail = false) {
  nav();
  $("#side")?.remove();
  document.body.classList.toggle("library",page==="characters");
  document.body.classList.toggle("focus",openDetail && page==="characters" && matchMedia("(max-width:720px)").matches);
  const profile = profiles[game];
  $("main").className = game;
  $("main").innerHTML = `<header><div><small>${games[game][0]}</small><h1>${labels[page]}</h1></div>
    ${bridge && page !== "achievements" ? `<button class="outline" data-act="refresh">${icon("refresh")}刷新米游社</button>` : ""}</header>
    <div id="content"></div>`;
  if (page === "home") summary(profile);
  if (page === "characters") characters(profile);
  if (page === "achievements") showAchievements();
  $("main").scrollTop = 0;
  lock();
}

function modal(title, html) {
  $("#panel").innerHTML =
    '<div class="title"><h2>' +
    title +
    '</h2><button aria-label="关闭" data-act="close">' +
    icon("close") +
    "</button></div>" +
    html;
  if (!$("#modal").open) $("#modal").showModal();
}
function toast(s) {
  if (!s) return;
  const o = $("output");
  o.hidden = false;
  o.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 4800);
}
function updateSignBadge() {
  const button = $('[data-act=sign]');
  const failed = Boolean(bridge && load("signFailed", false));
  const due = bridge && loggedIn && load("signedDay","") !== todayInChina();
  button.classList.toggle("failed", failed);
  button.classList.toggle("due", Boolean(due));
  button.title = failed ? "签到未完成，点击查看" : due ? "今日签到待确认" : "每日签到";
  button.setAttribute("aria-label", button.title);
}
function lock() {
  document
    .querySelectorAll("[data-game],[data-character],[data-native],[data-act=refresh],[data-act=sign],[data-act=save],[data-act=account],[data-act=settings]")
    .forEach((b) => (b.disabled = busy));
}
function request(cmd) {
  if (!bridge || busy) return;
  busy = true;
  requestedGame = game;
  lock();
  if (["login","switch","refresh"].includes(cmd)) {
    const status = $("#syncStatus");
    status.textContent = cmd === "refresh" ? "正在加载" + games[game][0] + "账号和角色…" : "正在等待米游社确认登录…";
    status.hidden = false;
    $("main").setAttribute("aria-busy", "true");
  }
  bridge.postMessage(cmd);
}
window.receive = (cmd, msg, payload) => {
  busy = false;
  $("#syncStatus").hidden = true;
  $("main").removeAttribute("aria-busy");
  lock();
  if (cmd.startsWith("agent:") || cmd.startsWith("guide:")) {
    if (pendingAgent?.cmd !== cmd) return;
    const {c,game:requested} = pendingAgent;
    pendingAgent = null;
    if (!profiles[requested]?.characters.includes(c)) return;
    if (payload) { c.detail = payload; delete c.detailError; }
    else c.detailError=msg || "未返回角色详情";
    if (page==="characters" && game===requested) {
      const active=selection[game];
      $("#list").refreshChecks?.();
      if (!active) return;
      const row=$(`#list [data-character="${profiles[game].characters.indexOf(c)}"] small`);
      if (row && payload?.weapon) row.textContent=payload.weapon.name;
      showCharacter(active,active===c && !payload ? msg || "未返回角色详情" : "");
    }
    return;
  }
  if (cmd.startsWith("startup:")) {
    $("#preferences")?.removeAttribute("inert");
    if (typeof payload?.startup === "boolean") {
      startup = payload.startup;
      if ($("#modal").open) applySettings();
    } else if ($("#warn")) $("#warn").textContent = msg || "开机启动修改失败";
    return;
  }
  if (cmd === "init") {
    version = payload?.version;
    startup = payload?.startup;
    loggedIn = !!payload?.resume;
    accountName = loggedIn ? payload.accountName || "" : "";
    accountId = loggedIn ? payload.accountId || "" : "";
    drawAccount();
    updateSignBadge();
    if (loggedIn && !window.testOnly) setTimeout(() => request("refresh"), 0);
  }
  if (payload?.loggedOut || (["login","switch"].includes(cmd) && payload?.authenticated)) {
    loggedIn = !payload.loggedOut;
    accountName = loggedIn ? payload.accountName || "" : "";
    accountId = payload.accountId || "";
    for (const k of Object.keys(profiles)) delete profiles[k];
    for (const k of Object.keys(selection)) delete selection[k];
    for (const k of Object.keys(syncErrors)) delete syncErrors[k];
    pendingAgent = null;
    if (loggedIn) resetSignDays();
    else {
      pendingDay = undefined;
      for (const key of ["snapshot","giArtifacts","giScreenStats","giScanOwner","day","signedDay","reminderDay","signFailed"]) {
        if (window.desktop) delete window.desktop.values[key];
        try { localStorage.removeItem("mz." + key); } catch {}
      }
      $("#panel").replaceChildren();
      updateSignBadge();
    }
    page="home";
    render();
    if (loggedIn) setTimeout(() => request("refresh"), 0);
    else toast(msg || "已退出米游社");
    return;
  }
  if (cmd === "refresh") {
    if (payload?.game) {
      loggedIn = true;
      drawAccount();
      if (payload.game === "gi") restoreScans(payload);
      const previous = selection[payload.game];
      selection[payload.game] = previous?.id && profiles[payload.game]?.uid===payload.uid
        ? payload.characters.find(c=>c.id===previous.id) : null;
      payload.synced = new Date().toLocaleString("zh-CN",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
      profiles[payload.game] = payload;
      syncErrors[payload.game] = [payload.warning,payload.detailError].filter(Boolean).join("；");
    } else {
      syncErrors[requestedGame || game] = msg;
    }
    if (page !== "achievements") render();
    if (!window.testOnly) setTimeout(autoSign, 1000);
  }
  if (cmd === "auto") {
    save("day",pendingDay);
    if (!payload?.complete && !document.hidden) save("reminderDay",pendingDay);
  }
  if (["auto", "sign", "status"].includes(cmd)) {
    if (payload?.complete != null) {
      save("signedDay",payload.complete ? todayInChina() : "");
      if (payload.complete) save("day",todayInChina());
    }
    if (payload?.complete || cmd !== "status") {
      save("signFailed", !payload?.complete);
    }
    updateSignBadge();
  }
  if (cmd === "status" || cmd === "sign") {
    modal(
      "每日签到",
      "<p>" +
        esc(msg) +
        '</p><div class="row"><button class="outline" data-native="status">重新检查</button><button class="primary" data-native="sign">签到已启用游戏</button></div>',
    );
  } else if (cmd !== "init") toast(msg);
};
window.activeGames = () => enabled.join(",");
async function checkUpdate(login) {
  const block = $("#updates");
  const status = block.querySelector("small");
  const check = block.querySelector("[data-act=check]");
  const auth = block.querySelector("[data-act=github]");
  const open = block.querySelector("[data-act=release]");
  check.disabled = true;
  auth.hidden = open.hidden = true;
  status.textContent = login ? "请在 GitHub 窗口完成登录…" : "正在检查 GitHub 正式版…";
  try {
    const result = await bridge.checkUpdate(login);
    if (result.needsLogin) {
      status.textContent = "未找到公开正式版。私有仓库可登录后检查。";
      auth.hidden = false;
    } else {
      status.textContent = result.available ? "发现新版本 v"+result.latest
        : result.latest === version ? "已是最新正式版" : "无需更新，最新正式版为 v"+result.latest;
      open.hidden = !result.available;
    }
  } catch (error) {
    status.textContent = String(error);
    auth.hidden = !login;
    open.hidden = login;
  } finally {
    check.disabled = false;
  }
}
function action(a) {
  if (a === "check" || a === "github") return checkUpdate(a === "github");
  if (a === "release") return bridge.openRelease().catch(err => {
    if ($("#updates small")) $("#updates small").textContent = String(err);
  });
  if (a==="account") {
    if (!bridge) return toast("请在桌面应用中登录米游社");
    if (!loggedIn) return request("login");
    modal("米游社账号",`<div class="account-actions">
      <div><i class="user-icon">${icon("user")}</i><b>${accountName ? esc(accountName)+"<br>" : ""}${accountId ? "ID "+esc(accountId) : "已登录米游社"}</b></div>
      <button data-native="switch">${icon("switch")}切换账号</button>
      <button data-native="logout">${icon("logout")}退出登录</button>
      <small>退出仅清除米桌的登录状态，本机收藏和成就记录会保留。</small>
    </div>`);
  }
  if (a === "characters" || a === "achievements") {
    page = a;
    render();
  }
  if (a === "close" && !$("#preferences[inert]")) $("#modal").close();
  if (a === "refresh") request(a);
  if (a === "sign" && !busy) {
    modal(
      "每日签到",
      "<p>" +
        (bridge
          ? "正在查询已启用游戏的签到状态…"
          : "离线版不访问账号，请在桌面应用中签到。") +
        "</p>",
    );
    if (bridge) request("status");
  }
  if (a === "settings") {
    const option = (id,label,hint,checked,disabled=false) => `<label class="setting-option">
      <span><b>${label}</b><small>${hint}</small></span>
      <input type="checkbox" id="${id}" ${checked?"checked":""} ${disabled?"disabled":""}></label>`;
    modal("设置",`<div id="preferences">
      <h3>我的游戏</h3>
      <small>选择侧栏显示和参与签到的游戏。取消勾选会保留本机数据。</small>
      <div class="game-options">${Object.entries(games).map(([k,[label]])=>`
        <label class="game-option">${badge(k)}<span>${label}</span>
        <input type="checkbox" value="${k}" ${enabled.includes(k)?"checked":""}></label>`).join("")}</div>
      ${bridge ? option("startup","开机启动",typeof startup==="boolean" ? "登录系统后自动打开米桌" : "当前无法读取系统登录项",startup,typeof startup!=="boolean")+
      option("auto","自动签到","米桌运行时，每天按北京时间为已选游戏签到",load("auto",false)) : ""}
      ${bridge?.checkUpdate && version ? `<div id="updates" class="setting-option">
        <span><b>米桌 v${esc(version)}</b><small role="status">通过 GitHub 检查正式版更新</small></span>
        <div><button data-act="check" class="outline">检查更新</button>
          <button data-act="github" class="primary" hidden>登录 GitHub 检查</button>
          <button data-act="release" class="primary" hidden>查看发布页</button></div>
      </div>` : ""}
      <div class="row"><small id="warn" role="alert"></small><button class="primary" data-act="save">保存设置</button></div>
    </div>`);
    lock();
  }
  if (a === "save" && !busy) {
    if (!$(".game-option input:checked")) {
      $("#warn").textContent="请至少保留一款游戏";
      return;
    }
    const toggle = $("#startup");
    if (toggle && !toggle.disabled && toggle.checked !== startup) {
      $("#warn").textContent="正在更新系统登录项…";
      $("#preferences").setAttribute("inert","");
      request(toggle.checked ? "startup:on" : "startup:off");
    } else applySettings();
  }
}
function applySettings() {
  const selected = [...document.querySelectorAll(".game-option input:checked")].map(x=>x.value);
  const changed = selected.join(",") !== window.activeGames();
  if (changed) resetSignDays();
  if ($("#auto")?.checked && !load("auto",false)) save("day","");
  enabled = selected;
  save("enabled",enabled);
  if ($("#auto")) save("auto",$("#auto").checked);
  if (!enabled.includes(game)) {
    game = enabled[0];
    page = "home";
  }
  $("#modal").close();
  if (changed) render();
  else updateSignBadge();
  if (loggedIn && !profiles[game] && changed) request("refresh");
  else autoSign();
}
$("#modal").addEventListener("cancel",e=>{
  if ($("#preferences[inert]")) e.preventDefault();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.character != null) {
    const c=profiles[game].characters[d.character];
    selection[game]=c;
    if (page==="home") {
      page="characters";
      render(true);
      return;
    }
    if (page==="characters") {
      $("#list .on")?.classList.remove("on");
      b.classList.add("on");
      document.body.classList.toggle("focus",matchMedia("(max-width:720px)").matches);
      $("main").scrollTop=0;
    }
    showCharacter(c);
    const key=e.target.dataset.check;
    if (key && $(".check-report")) {
      $(".check-report").open=true;
      $(`[data-reason="${key}"]`)?.scrollIntoView({block:"nearest"});
    }
  }
  if (d.game && !busy) {
    game = d.game;
    page = "home";
    render();
    if (Object.keys(profiles).length && !profiles[game]) request("refresh");
  }
  if (d.native) {
    if (["switch","logout"].includes(d.native)) $("#modal").close();
    request(d.native);
  }
  if (d.act) action(d.act);
});
window.currentGame = () => game;
matchMedia("(max-width:720px)").addEventListener("change",e=>{
  document.body.classList.remove("focus");
  if (!e.matches && page==="characters" && !$("#detail .hero")) $("#query").oninput();
});
let pendingDay;
function todayInChina() {
  return new Date().toLocaleDateString("zh-CN", {
    timeZone: "Asia/Shanghai",
  });
}
function resetSignDays() {
  for (const k of ["day","signedDay","reminderDay"]) save(k,"");
  save("signFailed",false);
}
function autoSign() {
  if (!bridge || busy || !loggedIn) return;
  const today = todayInChina();
  updateSignBadge();
  if (load("signedDay","") === today) return;
  if (load("auto",false) && load("day","") !== today) {
    pendingDay = today;
    request("auto");
  } else if (!document.hidden && !$("#modal").open && load("reminderDay","") !== today) {
    save("reminderDay",today);
    toast("今日签到待确认，点击左下角「签到」查看");
  }
}
render(true);
if (bridge) {
  request("init");
  if (!window.testOnly) {
    setTimeout(autoSign, 2000);
    setInterval(autoSign, 60000);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden) autoSign();});
  }
}

function showAchievements() {
  const rows = achievementRows();
  if (!rows?.length) return modal("成就", "<p>尚未下载成就库。请运行 python tools/achievements.py 后重新打包。</p>");
  const currency = {gi: "原石", zz: "菲林", sr: "星琼"}[game];
  const storageKey = game + "Achievements";
  const done = new Set(load(storageKey, []));
  const choices = new Map();
  const goals = new Map();
  for (const row of rows) {
    goals.set(row.choice ? "branch-" + row.choice : row.id, row.reward);
    if (!row.choice) continue;
    if (!choices.has(row.choice)) choices.set(row.choice, []);
    choices.get(row.choice).push(row.id);
  }
  const totalReward = [...goals.values()].reduce((sum,n) => sum + n, 0);
  const excluded = a => a.choice && !done.has(a.id) && choices.get(a.choice).some(id => done.has(id));
  const groups = [...new Set(rows.map(a => a.group))];
  const versions = [...new Set(rows.map(a => a.version))].sort().reverse();
  $("#content").innerHTML = `
    <div id="ach">
      <div class="ach-summary"><b id="achProgress"></b><span id="achReward"></span></div>
      <progress max="${goals.size}" aria-label="成就完成进度"></progress>
      <input type="search" id="achQuery" placeholder="搜索成就名称或达成条件" aria-label="搜索成就">
      <div class="ach-filter">
        <select id="achGroup" aria-label="成就合辑"><option value="">全部合辑</option>${groups.map(g => '<option>'+esc(g)+'</option>').join("")}</select>
        <select id="achVersion" aria-label="游戏版本"><option value="">全部版本</option>${versions.map(v => '<option>'+esc(v)+'</option>').join("")}</select>
        <select id="achState" aria-label="完成状态"><option value="">全部状态</option><option value="todo">未完成</option><option value="done">已完成</option></select>
        <label><input type="checkbox" id="achHidden">仅隐藏</label>
      </div>
      <small id="achCount"></small>
      <div id="achList"></div>
      <small>${games[game][0]} ${versions[0]} · ${game === "gi" ? "genshin-db" : "SEELIE · 互斥成就任选一项，改选将替换原选择"} · 本机保存</small>
    </div>`;
  const list = $("#achList");
  function updateProgress() {
    const earned = rows.reduce((sum,a) => sum + (done.has(a.id) ? a.reward : 0), 0);
    $("#achProgress").textContent = `已完成 ${done.size} / ${goals.size}`;
    $("#achReward").textContent = `${currency} ${earned} / ${totalReward}`;
    $("#ach progress").value = done.size;
  }
  function filter() {
    const q = $("#achQuery").value.trim().toLowerCase();
    const group = $("#achGroup").value, version = $("#achVersion").value;
    const state = $("#achState").value;
    return rows.filter(a =>
      (!group || a.group === group) && (!version || a.version === version) &&
      (!state || (state === "done" ? done.has(a.id) : !done.has(a.id) && !excluded(a))) &&
      (!$("#achHidden").checked || a.hidden || a.hiddenCondition) &&
      (a.title + a.description).toLowerCase().includes(q));
  }
  function conditionText(a) {
    const [summary, ...notes] = a.description.split("※").map(s => s.trim());
    if (!a.hidden && !a.hiddenCondition && !notes.length) return esc(summary);
    const detail = notes.length ? notes.join(" · ") : summary;
    return (notes.length ? esc(summary) + "<br>" : "") +
      '<span class="condition-label">完成条件</span>' + esc(detail);
  }
  function renderList() {
    const matches = filter();
    $("#achCount").textContent = `筛选结果 · ${matches.length} 项`;
    list.innerHTML = matches.map(a => `
      <label class="ach-item">
        <input type="checkbox" value="${a.id}" ${done.has(a.id) ? "checked" : ""}>
        <span><b>${esc(a.title)}</b> ${a.hiddenCondition ? "<small>条件隐藏</small>" : a.hidden === null ? "<small>隐藏状态未知</small>" : a.hidden ? "<small>隐藏</small>" : ""}
          ${a.choice ? `<small>互斥组 ${a.choice}${excluded(a) ? " · 已选其他分支" : ""}</small>` : ""}
          <span class="condition">${conditionText(a)}</span><small>${esc(a.group)} · ${esc(a.version)}</small></span>
        <strong>${icon("gem")} ${a.reward}</strong>
      </label>`).join("") || "<p>没有符合条件的成就，试试更换关键词或筛选条件。</p>";
  }
  $("#ach").oninput = e => {
    if (list.contains(e.target)) {
      const key = Number(e.target.value);
      const choice = rows.find(a => a.id === key).choice;
      if (e.target.checked) {
        if (choice) choices.get(choice).forEach(id => done.delete(id));
        done.add(key);
      } else done.delete(key);
      save(storageKey, [...done]);
      updateProgress();
      if (choice || $("#achState").value) renderList();
    } else {
      list.scrollTop = 0;
      renderList();
    }
  };
  updateProgress();
  renderList();
}
