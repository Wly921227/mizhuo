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
  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
  refresh:
    "M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6",
  star: "M12 2l3.1 6.3 7 .95-5.05 5 1.2 7L12 18l-6.25 3.25 1.2-7-5.05-5 7-.95Z",
  characters: "M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17 4a4 4 0 0 1 0 7m1 3q4 1 4 7",
  achievements: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v6m-5 1h10",
  plan: "M3 18l7-7 4 4 7-10m-7 0h7v7",
  sign: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5 3 3 5-5",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  back: "M15 5l-7 7 7 7",
  close: "M5 5l14 14M5 19 19 5",
  gem: "M7 4h10l5 6-10 11L2 10ZM2 10h20m-10 11-4-11 4-6 4 6-4 11",
};
const icon = (key, fill = false) =>
  '<svg width="19" height="19" viewBox="0 0 24 24" fill="' +
  (fill ? "currentColor" : "none") +
  '" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[key] +
  '"/></svg>';
const games = {
  gi: ["原神", "10000089", "命座", "武器", "圣遗物", 5, 90, 20],
  zz: ["绝区零", "zz1091", "影画", "音擎", "驱动盘", 6, 60, 15],
  sr: ["崩坏：星穹铁道", "sr1409", "星魂", "光锥", "遗器", 6, 80, 15],
};
const slots = ["生之花", "死之羽", "时之沙", "空之杯", "理之冠"];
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
let enabled = load("enabled", Object.keys(games)),
  fav = new Set(load("star", [])),
  game = enabled[0],
  mode = "all",
  id,
  records = [],
  busy = false,
  timer;
const data = window.seed ?? { gi: { 角色列表: [] }, zz: [], sr: [] };
function normalize() {
  records = data.gi.角色列表.map((c) => ({
    id: String(c.角色ID),
    name: c.角色,
    level: c.等级,
    rank: c.命座,
    weapon: c.武器,
    wl: c.武器等级,
    skills: ["普通攻击", "元素战技", "元素爆发"].map((x) => [
      x,
      c[x],
      c[x + "名称"],
    ]),
    gear: c.圣遗物.map((e) => [
      slots[e.slot - 1],
      e.name,
      e.level,
      null,
      null,
      e.id,
      e.max,
    ]),
  }));
}
normalize();
const current = () => (game === "gi" ? records : data[game]);
const key = (c) => game + "-" + c.id;
const pinned = (c) => fav.has(key(c));
function advice(c) {
  const [, , , weapon, gear, slots, cap, lim] = games[game];
  const gap = slots - c.gear.length;
  const under = c.gear
    .filter((e) => e[2] < (e[6] || lim))
    .sort((a, b) => a[2] - b[2]);
  const tasks = [];
  if (gap > 0)
    tasks.push("清单中缺少 " + gap + " 件" + gear + "，先确认是否已穿戴。");
  if (c.wl < c.level && c.wl < cap)
    tasks.push(
      "将" +
        weapon +
        "「" +
        c.weapon +
        "」从 " +
        c.wl +
        " 级提升到 " +
        Math.min(cap, c.level) +
        " 级，优先补足基础属性。",
    );
  if (under.length)
    tasks.push(
      "先检查「" +
        under[0][1] +
        "」的主属性，合适再从 +" +
        under[0][2] +
        " 强化到 +" +
        (under[0][6] || lim) +
        "。",
    );
  if (!tasks.length && game === "gi") {
    const s = c.skills
      .slice(1)
      .filter((x) => x[1] < 8)
      .sort((a, b) => a[1] - b[1])[0];
    if (s && c.level >= 70)
      tasks.push(
        "若「" +
          (s[2] || s[0]) +
          "」是常用技能，可先从 " +
          s[1] +
          " 级升至 8 级，突破条件以游戏内为准。",
      );
  }
  return {
    text:
      tasks.join(" ") ||
      "当前清单未发现明显的装备等级缺口。可按常用队伍检查套装效果和关键属性。",
    score: tasks.length
      ? c.level * 10 + gap * 8 + under.length * 3 + Math.max(0, c.level - c.wl)
      : 0,
  };
}
function asset(id) {
  return window.pictures?.[id] || "images/" + encodeURIComponent(id) + ".png";
}
function image(id, name, i = 0) {
  return (
    '<span class="pic" data-tone="' +
    i +
    '"><img alt="" src="' +
    asset(id) +
    '" data-alt="' +
    esc(name[0]) +
    '"></span>'
  );
}
document.addEventListener(
  "error",
  (e) => {
    const im = e.target;
    if (im.tagName === "IMG") {
      if (im.dataset.alt) im.parentElement.textContent = im.dataset.alt;
      else if (im.closest("[data-game]")) im.replaceWith(im.closest("button").title[0]);
      else im.remove();
    }
  },
  true,
);
const gameMenu = [
  { key: "characters", label: "角色", mode: "all" },
  { key: "plan", label: "培养计划", mode: "plan" },
  { key: "achievements", label: "成就", open: showAchievements },
];
let expanded = true;
function nav() {
  const active = gameMenu.find(item => item.mode === mode)?.key ?? "characters";
  $("#games").innerHTML = enabled.map(k => {
    const [name, image] = games[k];
    const open = game === k && expanded;
    const items = gameMenu.map(item => {
      const disabled = item.available && !item.available.includes(k);
      const title = name + " · " + item.label + (disabled ? "（暂未收录）" : "");
      return `<button data-act="${item.key}" title="${title}" aria-label="${title}"
        ${disabled ? "disabled" : ""} ${active === item.key ? 'aria-current="page"' : ""}>
        ${icon(item.key)}<span>${item.label}</span></button>`;
    }).join("");
    return `<button data-game="${k}" title="${name}" aria-label="${name}"
      aria-expanded="${open}" aria-controls="menu-${k}" class="${game === k ? "on" : ""}">
      <img src="${asset(image)}" alt=""><span>${name}</span></button>
      <div class="submenu" id="menu-${k}" ${open ? "" : "hidden"}>${open ? items : ""}</div>`;
  }).join("");
  $("[data-act=settings]").innerHTML = icon("settings") + "<span>设置</span>";
  $("[data-act=sign]").innerHTML = icon("sign") + "<span>签到</span>";
  updateSignBadge();
}
function render(reset = false) {
  nav();
  const q = $("#query").value.trim().toLowerCase();
  let rows = current().filter((c) =>
    [c.name, c.weapon, ...c.gear.map((a) => a[1])]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  if (mode === "fav") rows = rows.filter(pinned);
  if (mode === "plan")
    rows = rows
      .filter((c) => advice(c).score)
      .sort((x, y) => advice(y).score - advice(x).score);
  if (mode === "level")
    rows.sort((a, b) => b.level - a.level || b.rank - a.rank);
  if (reset || !rows.some((c) => c.id === id)) id = rows[0]?.id;
  $("#heading").textContent = mode === "plan" ? "培养计划" : "角色库";
  $("#count").textContent = rows.length;
  $("#tabs").innerHTML = [
    ["all", "全部"],
    ["fav", "收藏"],
    ["level", "等级优先"],
  ]
    .map(
      ([k, n]) =>
        '<button data-mode="' +
        k +
        '" class="' +
        (mode === k ? "on" : "") +
        '">' +
        n +
        "</button>",
    )
    .join("");
  $("#list").innerHTML =
    rows
      .map(
        (c, i) =>
          '<button data-id="' +
          esc(c.id) +
          '" class="' +
          (c.id === id ? "on" : "") +
          '">' +
          image(c.id, c.name, Number(c.id.slice(-2)) % 3) +
          '<div class="grow"><b>' +
          esc(c.name) +
          (pinned(c) ? " ★" : "") +
          "</b><small>" +
          esc(c.weapon || "装备未知") +
          '</small></div><span class="lv">Lv. ' +
          esc(c.level) +
          "</span></button>",
      )
      .join("") ||
    '<div class="empty">' +
      (q
        ? "没有匹配的角色"
        : mode === "fav"
          ? "点击角色旁的星标收藏"
          : "当前没有待提升项") +
      "</div>";
  if (reset) $("#list").scrollTop = 0;
  const gi = game === "gi",
    when = new Date(gi ? data.gi.同步时间 : "2026-12-28T15:45:00+08:00");
  $("#top").innerHTML =
    '<button class="back" data-act="back" aria-label="返回列表">' +
    icon("back") +
    '</button><time class="' +
    (gi ? "" : "old") +
    '">' +
    (current().length ? (gi ? "已拥有清单" : "展示快照") +
    " · " +
    when.toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) : "暂无角色数据") +
    "</time>" +
    (gi && bridge
      ? '<button data-act="refresh">' + icon("refresh") + "刷新角色</button>"
      : '<button data-act="source">数据来源</button>');
  const c = rows.find((c) => c.id === id);
  $("#detail").innerHTML = c
    ? detail(c)
    : '<div class="empty">没有可展示的角色</div>';
  lock();
}
function detail(c) {
  const [name, , rank, weapon, gear, total] = games[game];
  const gi = game === "gi",
    weaponImg = gi
      ? image("w" + c.id, c.weapon || weapon)
      : '<span class="pic">' + icon("gem") + "</span>";
  const gearCards = c.gear
    .map(
      ([slot, n, l, m, sub, aid]) =>
        '<div class="item">' +
        (gi
          ? image("a" + aid, n)
          : '<span class="pic">' + icon("gem") + "</span>") +
        '<div class="grow"><small>' +
        esc(slot) +
        '</small><b title="' +
        esc(n) +
        '">' +
        esc(n) +
        "</b>" +
        (m ? "<p>" + esc(m) + "<br>" + esc(sub.join(" · ")) + "</p>" : "") +
        '</div><span class="badge">+' +
        esc(l) +
        "</span></div>",
    )
    .join("");
  const suggest =
    '<div class="suggest">' +
    icon("plan") +
    "<div><b>培养建议</b>" +
    esc(advice(c).text) +
    "</div></div>";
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
 <img src="${asset(c.id)}" alt=""><small>${name}　/　角色档案</small>
 <h1>${esc(c.name)}<button class="pin ${pinned(c) ? "fav" : ""}" data-act="star" aria-label="${pinned(c) ? "取消收藏" : "收藏"}">${icon("star", pinned(c))}</button></h1>
 <div class="row"><span>Lv. ${esc(c.level)}</span><span>${rank} ${esc(c.rank)}</span></div>
 <footer>${gear}　${c.gear.length} / ${total}　 ·　${weapon} Lv. ${esc(c.wl)}</footer></div>
 ${mode === "plan" ? suggest : ""}
 <div class="title"><h3>${gi ? "天赋" : "技能"}等级</h3><small>${gi ? "养成计算器记录" : "历史展示记录"}</small></div>
 <div class="skills">${c.skills.map(([k, v, t]) => '<div title="' + esc(t || k) + '"><small>' + esc(k) + "</small><b>" + esc(v ?? "—") + "</b></div>").join("")}</div>
 <div class="title"><h3>${weapon}</h3></div>
 <div class="item">${weaponImg}<div class="grow"><b>${esc(c.weapon || "暂无记录")}</b></div><span class="badge">Lv. ${esc(c.wl)}</span></div>
 <div class="title"><h3>${gear} <small>　${c.gear.length} / ${total}</small></h3><small>${gi ? "未提供主副词条" : "历史词条"}</small></div>
 <div class="grid">${gearCards || "<small>本次清单未返回装备</small>"}</div>${mode === "plan" ? "" : suggest}
 <p class="help">${mode === "plan" ? "优先列出等级较高且有装备或技能缺口的角色。" : ""}建议根据清单生成，不含词条评分。${gi ? "" : "仅展示 2026 年 12 月 28 日的公开快照。"}</p>`;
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
    .querySelectorAll("[data-native],[data-act=refresh],[data-act=sign],[data-act=save]")
    .forEach((b) => (b.disabled = busy));
}
function request(cmd) {
  if (!bridge || busy) return;
  busy = true;
  lock();
  if (cmd === "refresh") toast("正在同步原神角色…");
  bridge.postMessage(cmd);
}
window.receive = (cmd, msg, payload) => {
  busy = false;
  lock();
  if (payload?.角色列表?.length) {
    data.gi = payload;
    normalize();
    render();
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
  const item = gameMenu.find(entry => entry.key === a);
  if (item) {
    if (item.open) return item.open();
    mode = item.mode;
    $("#query").value = "";
    render(true);
    return;
  }
  if (a === "back") document.body.classList.remove("focus");
  if (a === "close") $("#modal").close();
  if (a === "star") {
    const k = game + "-" + id;
    fav.has(k) ? fav.delete(k) : fav.add(k);
    save("star", [...fav]);
    render();
  }
  if (a === "refresh") request(a);
  if (a === "source")
    modal(
      "数据来源",
      "<p>原神使用米游社养成计算器的已拥有清单。绝区零和崩坏：星穹铁道为本机历史展示快照，仅覆盖部分角色。未获取的属性不会补零。</p><p>使用桌面应用可重新同步原神清单并查询签到。</p>",
    );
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
          ? "米游社登录保存在这台 Mac 上。开启后立即检查，之后每天按北京时间在应用运行时检查。签到未完成时，“签到”会显示红点。"
          : "离线版仅查看本机快照。") +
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
      mode = "all";
      expanded = true;
    }
    $("#modal").close();
    $("#query").value = "";
    render(true);
    autoSign();
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.game === game) {
    expanded = !expanded;
    nav();
    $(`[data-game="${game}"]`).focus();
    return;
  }
  if (d.game || d.mode) {
    expanded = true;
    game = d.game || game;
    mode = d.mode || "all";
    $("#query").value = "";
    render(true);
  }
  if (d.id) {
    id = d.id;
    render();
    document.body.classList.add("focus");
    $("main").scrollTop = 0;
  }
  if (d.native) {
    if (d.native === "login") $("#modal").close();
    request(d.native);
  }
  if (d.act) action(d.act);
});
$("#query").oninput = () => render(true);
$("#search").insertAdjacentHTML("afterbegin", icon("search"));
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
  modal(games[game][0] + "成就", `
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
    </div>`);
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
