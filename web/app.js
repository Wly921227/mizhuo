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
  refresh:
    "M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  characters: "M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 3q4 1 4 7",
  achievements: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v6m-5 1h10",
  sign: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5 3 3 5-5",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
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
const badges = {gi:"原",zz:"绝",sr:"星"};
const labels = {home:"账号总览",characters:"角色",achievements:"成就"};
const levels = {gi:"冒险等阶",zz:"绳网等级",sr:"开拓等级"};
const achievementRows = () => game === "gi" ? window.achievements : window.gameAchievements?.[game];

function nav() {
  $("#games").innerHTML = enabled.map(k => {
    const name = games[k][0], active = game === k;
    return `<button data-game="${k}" aria-expanded="${active}" class="${active ? "on" : ""}" title="${name}">
      <b class="badge ${k}">${badges[k]}</b><span>${name}</span></button>
      ${active ? `<div class="submenu">${["characters","achievements"].map(key =>
        `<button data-act="${key}" ${page === key ? 'aria-current="page"' : ""}>${icon(key)}<span>${labels[key]}</span></button>`
      ).join("")}</div>` : ""}`;
  }).join("");
  for (const [key,label] of [["settings","设置"],["sign","签到"]]) {
    $(`[data-act=${key}]`).innerHTML = icon(key) + "<span>" + label + "</span>";
  }
  updateSignBadge();
}

function portrait(c) {
  let src = "";
  try {
    const url = new URL(c.icon);
    if (url.protocol === "https:" && !url.username && !url.password &&
        /\.(mihoyo\.com|miyoushe\.com|hoyoverse\.com|hoyolab\.com|yuanshen\.com)$/.test(url.hostname)) src = url.href;
  } catch {}
  return `<div class="portrait">${esc(c.name[0])}${src ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(src)}" alt="">` : ""}</div>`;
}
document.addEventListener("error",e => {
  if (e.target.matches?.(".portrait img")) e.target.remove();
},true);

function summary(profile) {
  const rows = achievementRows() || [];
  const goals = new Set(rows.map(a=>a.choice ? "branch-"+a.choice : a.id));
  const done = new Set(load(game+"Achievements",[]));
  const account = profile ? `<h2>${esc(profile.nickname || games[game][0])}</h2>
    <p>UID ${esc(profile.uid)}　·　${esc(profile.server)}</p>` :
    `<h2>尚未同步账号</h2><p>${bridge ? "登录后将自动获取当前游戏的账号和角色。" : "请在桌面应用中登录米游社。离线版可查看成就。"}</p>`;
  const metrics = [[levels[game],profile?.level],["活跃天数",profile?.days],["拥有角色",profile?.count],["游戏内成就",profile?.achievements]];
  $("#content").innerHTML = `<section class="account">
    <div>${account}${syncErrors[game] ? `<p role="alert">${esc(syncErrors[game])}</p>` : ""}</div>
    ${!profile && bridge ? '<button class="primary" data-native="login">登录米游社</button>' : ""}
    </section>
    <div class="metrics">${metrics.map(([name,n])=>`<div><small>${name}</small><b>${esc(n ?? "—")}</b></div>`).join("")}</div>
    <section><div class="title"><h2>角色</h2><button data-act="characters">查看全部 ›</button></div>
    ${profile?.characters.length ? `<div class="preview">${profile.characters.slice(0,7).map(c=>`<div>${portrait(c)}${esc(c.name)}</div>`).join("")}</div>` :
      '<p>暂无米游社角色数据</p>'}</section>
    <section><div class="title"><h2>成就</h2><button data-act="achievements">全成就列表 ›</button></div>
      <p>本机手动记录　${done.size} / ${goals.size || "—"}</p>
      <progress max="${goals.size || 1}" value="${done.size}" aria-label="本机成就"></progress>
      <small>本机勾选进度与米游社成就总数分别统计。</small></section>`;
}

function characters(profile) {
  const rows = profile?.characters || [];
  $("#content").innerHTML = `<div class="row"><input type="search" id="query" aria-label="搜索角色" placeholder="搜索角色名称">
    <span id="count"></span></div><div class="cards" id="list"></div>`;
  function filter() {
    const q = $("#query").value.trim().toLowerCase();
    const matches = rows.filter(c=>c.name.toLowerCase().includes(q));
    $("#count").textContent = matches.length + " 位角色";
    $("#list").innerHTML = matches.map(c=>`<section>${portrait(c)}<b>${esc(c.name)}</b>
      <small>${[c.level != null ? "Lv. "+c.level : "",c.rank != null ? games[game][1]+" "+c.rank : ""].filter(Boolean).map(esc).join(" · ")}</small></section>`).join("") ||
      `<p>${q ? "未找到匹配角色" : "暂无角色，请刷新米游社数据。"}</p>`;
  }
  $("#query").oninput = filter;
  filter();
}

function render() {
  nav();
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
  const o = $("output");
  o.hidden = false;
  o.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 4800);
}
function updateSignBadge() {
  const button = $('[data-act=sign]');
  const failed = Boolean(bridge && load("signFailed", false));
  button.classList.toggle("failed", failed);
  button.title = failed ? "签到未完成，点击查看" : "每日签到";
  button.setAttribute("aria-label", button.title);
}
function lock() {
  document
    .querySelectorAll("[data-game],[data-native],[data-act=refresh],[data-act=sign],[data-act=save]")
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
  if (cmd === "init" && payload?.resume && !window.testOnly) {
    setTimeout(() => request("refresh"), 0);
  }
  if ((cmd === "login" || cmd === "switch") && payload?.authenticated) {
    for (const k of Object.keys(profiles)) delete profiles[k];
    for (const k of Object.keys(syncErrors)) delete syncErrors[k];
    render();
    setTimeout(() => request("refresh"), 0);
    return;
  }
  if (cmd === "refresh") {
    if (payload?.game) {
      profiles[payload.game] = payload;
      delete syncErrors[payload.game];
    } else {
      syncErrors[requestedGame || game] = msg;
    }
    if (page !== "achievements") render();
  }
  if (cmd === "auto") save("day", pendingDay);
  if (["auto", "sign", "status"].includes(cmd)) {
    if (payload?.complete || cmd !== "status") {
      save("signFailed", !payload?.complete);
      updateSignBadge();
    }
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
function action(a) {
  if (a === "characters" || a === "achievements") {
    page = a;
    render();
  }
  if (a === "close") $("#modal").close();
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
    modal(
      "设置",
      "<p>选择要显示和参与签到的游戏。关闭游戏不会清除数据。</p>" +
        Object.entries(games)
          .map(
            ([k, v]) =>
              '<label class="row">' +
              v[0] +
              '<input type="checkbox" value="' +
              k +
              '" ' +
              (enabled.includes(k) ? "checked" : "") +
              "></label>",
          )
          .join("") +
        "<p>" +
        (bridge
          ? "米游社登录保存在这台设备上。开启后立即检查，之后每天按北京时间在应用运行时检查。签到未完成时，“签到”会显示红点。"
          : "离线版仅提供成就记录。") +
        "</p>" +
        (bridge
          ? '<label class="row">自动签到<input id="auto" type="checkbox" ' +
            (load("auto", false) ? "checked" : "") +
            '></label><button class="outline" data-native="login">米游社登录 / 切换账号</button>'
          : "") +
        '<div class="row"><small id="warn"></small><button class="primary" data-act="save">保存设置</button></div>',
    );
    lock();
  }
  if (a === "save" && !busy) {
    const selected = [
      ...$("#panel").querySelectorAll("input[value]:checked"),
    ].map((x) => x.value);
    if (!selected.length) {
      $("#warn").textContent = "请至少保留一款游戏";
      return;
    }
    const changed = selected.join(",") !== window.activeGames();
    if (changed) save("signFailed", false);
    if ($("#auto")?.checked && (changed || !load("auto", false))) save("day", "");
    enabled = selected;
    save("enabled", enabled);
    if ($("#auto")) save("auto", $("#auto").checked);
    if (!enabled.includes(game)) {
      game = enabled[0];
      page = "home";
    }
    $("#modal").close();
    render(true);
    autoSign();
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.game && !busy) {
    game = d.game;
    page = "home";
    render();
    if (Object.keys(profiles).length && !profiles[game]) request("refresh");
  }
  if (d.native) {
    if (d.native === "login") $("#modal").close();
    request(d.native === "login" && b.closest("#panel") && Object.keys(profiles).length ? "switch" : d.native);
  }
  if (d.act) action(d.act);
});
window.currentGame = () => game;
let pendingDay;
function autoSign() {
  const today = new Date().toLocaleDateString("zh-CN", {
    timeZone: "Asia/Shanghai",
  });
  if (bridge && !busy && load("auto", false) && load("day", "") !== today) {
    pendingDay = today;
    request("auto");
  }
}
render(true);
if (bridge) {
  request("init");
  if (!window.testOnly) {
    setTimeout(autoSign, 2000);
    setInterval(autoSign, 60000);
  }
}

function showAchievements() {
  const rows = game === "gi" ? window.achievements : window.gameAchievements?.[game];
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
