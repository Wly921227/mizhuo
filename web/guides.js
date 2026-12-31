"use strict";
function createGuideBook(elementId) {
  let book;
  try {
    book = JSON.parse(document.getElementById(elementId).textContent);
    if (book.schemaVersion !== 2 || !book.guides.length) throw new Error("未知攻略版本");
  } catch {
    return {match:()=>null};
  }
  const rail=book.game==="sr";
  const genshin=book.game==="gi";
  const byId=new Map();
  for (const g of book.guides) {
    byId.set(g.id,g);
    for (const id of g.otherIds || []) {
      // 同一命途的两位开拓者使用不同的角色和行迹 ID。
      const offset=(id-g.id)*1000;
      byId.set(id,{...g,id,keySkill:g.keySkill+offset,traces:g.traces.map(t=>({...t,id:t.id+offset}))});
    }
  }
  const match = c => {
    const found = c.id ? byId.get(Number(c.id)) : book.guides.find(g=>g.name===c.name || g.aliases.includes(c.name));
    // 原神战绩接口的角色 ID 会随版本变化；通用模板仍可给出可执行的基础目标。
    return found || (genshin && c.id && c.name ? {...book.guides[0], name:c.name, aliases:[c.name]} : null);
  };

  function compareMetric(target,stats,engine) {
    const {stat:name,value,percent=false,requires,referenceOnly,limit} = target;
    const entries = stats.filter(s=>s.name===name || (rail && name==="生命值" && s.name==="生命值上限"));
    const raw = entries.length===1 ? String(entries[0].value ?? "").trim().replaceAll("％","%") : "";
    const numeric = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?%?$/.test(raw) && raw.endsWith("%")===percent;
    const [goal,end] = Array.isArray(value) ? value : [value];
    const upper = limit==="max";
    const label = (end ? goal+"–"+end : (upper ? "≤" : "≥")+goal)+(percent ? "%" : "");
    const condition = target.condition || (requires ? "专属音擎" : "");
    let color = "", diff = "无法比较";
    if (referenceOnly || (requires && requires!==engine?.id)) {
      diff = "仅参考";
    } else if (numeric) {
      const delta = Math.round((Number(raw.replace(/[,%]/g,""))-goal)*100)/100;
      const amount = Math.abs(delta)+(percent ? " 个百分点" : "");
      if (upper) {
        color = delta>0 ? "below" : "";
        diff = delta>0 ? "超出 "+amount : "未超上限";
      } else {
        color = delta<0 ? "below" : "met";
        diff = delta===0 ? "持平" : (delta<0 ? "差 " : "高出 ")+amount;
      }
    }
    return {name,raw,label,condition,color,diff};
  }

  function metric(target,stats,engine) {
    const {name,raw,label,condition,color,diff}=compareMetric(target,stats,engine);
    return `<tr><th scope="row">${esc(name)}${target.required ? "<small>关键</small>" : ""}${condition ? "<small>"+esc(condition)+"</small>" : ""}</th>
      <td>${esc(raw || "—")}</td><td>${label}</td><td class="${color}">${diff}</td></tr>`;
  }

  function engineTip(e) {
    if (rail) return e.name+" · "+e.rarity+" 星光锥 · 参考叠影 "+e.stars+" 阶";
    return e.tip || e.name+"的高级属性为"+e.secondary+"。";
  }

  function recommendations(g,c) {
    const stats = c?.detail?.stats || [];
    const w = c?.detail?.weapon;
    const current = equipped(g,w);
    const rows = g.targets.map(t=>metric(t,stats,current)).join("");
    return `<section class="guide-card${stats.length ? "" : " reference-only"}">
      <div class="guide-heading"><strong>${esc(g.build)}</strong><small>Lv. ${book.level} 参考面板</small></div>
      <table><thead><tr><th>属性</th><th>当前</th><th>参考目标</th><th>差距</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <p>${esc(g.note)} ${c && c.level!==book.level ? "当前等级与参考条件可能不同。" : ""}</p>
      <h4>推荐${labels.engine}</h4>
      ${w && !current ? `<p>当前装备「${esc(w.name)}」未匹配推荐方案。</p>` : ""}
      <div class="guide-options">${g.engines.map((e,i)=>`<button data-engine="${e.id}" aria-pressed="${e===(current || g.engines[0])}">
        <small>${i ? "备选" : "首选"} · ${rail ? "叠影 "+e.stars+" 阶" : "示例 "+e.stars+" 星"}${e===current ? " · 已装备" : ""}</small>${esc(e.name)}</button>`).join("")}</div>
      <p class="engine-tip">${esc(engineTip(current || g.engines[0]))}</p>
      <small>区间按下限对照。切换${labels.engine}只查看建议，当前面板保持不变。</small>
      ${rail ? `<h4>推荐套装</h4><div class="rail-set">遗器 <strong>${esc(g.relicSet)}</strong></div>
        <div class="rail-set">位面饰品 <strong>${esc(g.planarSet)}</strong></div>` : ""}
      <h4>推荐配队</h4>
      ${g.teamIds.map(id=>`<div class="guide-team">${book.teams[id].map(name=>`<span class="${name===g.name ? "self" : ""}">${esc(name)}</span>`).join(" + ")}</div>`).join("")}
      <footer>${rail ? "星穹铁道" : genshin ? "原神" : "绝区零"} ${book.gameVersion} · 攻略 v${book.revision} · ${g.sources.map(url=>esc(new URL(url).hostname.replace(/^www\./,""))).join(" / ")}</footer>
    </section>`;
  }

  function mount(root,g,c) {
    const detail = c?.detail;
    const hasStats = !!detail?.stats?.length;
    root.innerHTML = `<div class="guide-switch" ${hasStats ? "" : "hidden"}>
      ${hasStats ? '<button data-mode-view="current" aria-pressed="true">当前面板</button>' : ""}
      <button data-mode-view="guide" aria-pressed="${!hasStats}">面板对照与攻略</button></div>
      <div data-view="current" ${hasStats ? "" : "hidden"}>${hasStats ? attributes(detail) : ""}</div>
      <div data-view="guide" ${hasStats ? "hidden" : ""}>${recommendations(g,c)}</div>`;
    root.onclick = event=>{
      const btn = event.target.closest("button");
      if (!btn) return;
      const mode = btn.dataset.modeView;
      if (mode) {
        root.querySelectorAll("[data-view]").forEach(el=>el.hidden=el.dataset.view!==mode);
        root.querySelectorAll("[data-mode-view]").forEach(el=>el.setAttribute("aria-pressed",el===btn));
      } else if (btn.dataset.engine) {
        root.querySelectorAll("[data-engine]").forEach(el=>el.setAttribute("aria-pressed",el===btn));
        root.querySelector(".engine-tip").textContent = engineTip(g.engines.find(e=>e.id===Number(btn.dataset.engine)));
      }
    };
  }

  function traces(g,skills=[]) {
    if (!g?.traces || !Array.isArray(skills)) return "";
    const cards=g.traces.map(t=>{
      const lv=skills.find(s=>s.type===t.id)?.level;
      const key=t.id===g.keySkill;
      return `<div class="${key ? "priority" : ""}"><small>${esc(t.name)}${key ? " · 关键" : ""}</small>
        <strong>${esc(lv ?? "—")}</strong></div>`;
    });
    return `<h4>行迹等级</h4><div class="rail-traces">${cards.join("")}</div>`;
  }

  const labels = rail ? {engine:"光锥",disc:"遗器",skill:"行迹",panel:"面板"} : genshin ? {engine:"武器",disc:"圣遗物",skill:"天赋",panel:"面板"} : {engine:"音擎",disc:"驱动盘",skill:"技能",panel:"面板"};
  const skillNames = {0:"普通攻击",1:"特殊技",2:"闪避",3:"连携技",6:"支援技"};
  const {engineLevel,discLevel,skillLevel} = book.checks;
  const railSlots=["头部","手部","躯干","脚部","位面球","连结绳"];
  const equipped = (g,w) => g?.engines.find(e=>w && (e.id===Number(w.id) || e.name===w.name));

  function evaluate(c) {
    const d=c.detail, g=match(c);
    const issues=[], reasons=[];
    let partial=false, missing=false;
    function record(key,reason,state="pass") {
      if (state==="fail") issues.push(key);
      if (state==="unknown") partial=true;
      if (state==="none") missing=true;
      reasons.push({key,reason,state});
    }
    if (!d) return {issues,reasons,status:c.detailError ? "partial" : "pending",complete:false};
    const w=d.weapon;
    if (d.weaponEmpty) record("engine","未装备","fail");
    else if (!Number.isInteger(w?.level)) record("engine","等级未返回","unknown");
    else record("engine",w.level+" / "+engineLevel+" 级",w.level<engineLevel ? "fail" : "pass");

    const discs=d.relics || [];
    const slots=new Set(), low=[];
    for (const r of discs) {
      if (rail ? !railSlots.includes(r.slot) : !/^[1-6] 号位$/.test(r.slot)) continue;
      if (Number.isInteger(r.level) && r.level>=discLevel) slots.add(r.slot);
      else if (Number.isInteger(r.level) && (rail ? Number(r.rarity)===5 : r.rarity==="S")) {
        slots.add(r.slot);
        low.push(r.slot+" "+r.level+" 级");
      }
    }
    if (Array.isArray(d.relics) && !discs.length) record("disc","未装备","fail");
    else if (low.length) {
      partial ||= slots.size!==6;
      record("disc",low.join("、")+"，目标 "+discLevel+" 级"+(slots.size!==6 ? "，其余资料不全" : ""),"fail");
    } else if (slots.size!==6) record("disc","可核对 "+slots.size+"/6 件","unknown");
    else record("disc","6 件均达到 "+discLevel+" 级");

    if (!g) {
      record("skill","暂无角色标准","none");
      record("panel","暂无角色标准","none");
    } else {
      const trace=g.traces?.find(t=>t.id===g.keySkill);
      const skill=trace?.name || skillNames[g.keySkill];
      const goal=trace?.goal ?? skillLevel;
      const levels=(d.skills || []).filter(s=>s.type===g.keySkill);
      const lv=levels.length===1 ? levels[0].level : null;
      if (!Number.isInteger(lv)) record("skill",skill+"等级未返回","unknown");
      else record("skill",skill+" "+lv+" / "+goal+" 级",lv<goal ? "fail" : "pass");

      const engine=equipped(g,w);
      const required=g.targets.filter(t=>t.required && !t.referenceOnly && (!t.requires || t.requires===engine?.id));
      if (!required.length) record("panel","仅有条件或参考指标","none");
      else if (!w) record("panel","缺少"+labels.engine+"信息","unknown");
      else if (!engine) record("panel",labels.engine+"未匹配，数值仅供参考","none");
      else if (c.level!==book.level) record("panel","仅检查 "+book.level+" 级面板","none");
      else {
        const checks=required.map(t=>compareMetric(t,d.stats || [],engine));
        const gaps=checks.filter(x=>x.color==="below").map(x=>x.name+x.diff);
        const unknown=checks.filter(x=>!x.color).map(x=>x.name);
        partial ||= !!unknown.length;
        if (unknown.length) gaps.push(unknown.join("、")+"无法比较");
        record("panel",gaps.join("，") || "关键属性均达到参考下限",
          checks.some(x=>x.color==="below") ? "fail" : unknown.length ? "unknown" : "pass");
      }
    }
    const complete=!partial && !missing;
    return {issues,reasons,complete,missing,status:partial ? "partial" : missing ? "missing" : issues.length ? "fail" : "pass"};
  }

  const states={pending:"待检查",partial:"资料不全",missing:"暂无标准",pass:"达标",fail:"未达标"};
  function badges(result) {
    const chips=result.issues.map(key=>`<span class="check-fail" data-check="${key}">${labels[key]}</span>`);
    if (result.status!=="fail") chips.push(`<span class="check-${result.status}">${states[result.status]}</span>`);
    if (result.missing && result.status==="partial" && !result.issues.length) chips.push('<span>暂无标准</span>');
    return `<span class="check-badges">${chips.join("")}</span>`;
  }

  function report(c) {
    const result=evaluate(c);
    const guide=match(c);
    const goal=guide?.traces?.find(t=>t.id===guide.keySkill)?.goal ?? skillLevel;
    return `<details class="check-report"><summary>养成检查 ${badges(result)}</summary>
      ${result.reasons.map(r=>`<div data-reason="${r.key}"><b class="check-${r.state}">${labels[r.key]}</b><span>${esc(r.reason)}</span></div>`).join("")}
      <small>默认目标为${labels.engine} ${engineLevel} 级、${rail ? "五星遗器及位面饰品" : "S 级盘"} ${discLevel} 级、关键${labels.skill} ${goal} 级。面板仅检查匹配${labels.engine}的满级角色关键属性。</small></details>`;
  }
  return book.ratingEnabled ? {match,mount,evaluate,labels,badges,report,traces} : {match,mount};
}
window.agentGuides=createGuideBook("guide-data");
window.railGuides=createGuideBook("rail-data");
window.genshinGuides=createGuideBook("genshin-data");
