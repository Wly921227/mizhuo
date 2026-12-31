// The official page owns authentication and requests. Only read its selected
// roster/equipment responses for the bound UID and region.
({ game, uid, server, agent }) => {
  const paths = {
    gi:"/ys/event/calculator/index.html",
    sr:"/sr/event/cultivation-tool/index.html",
    zz:"/zzz/gt/character-builder-h/index.html",
  };
  if (location.origin !== "https://act.mihoyo.com" || location.pathname !== paths[game]) return;
  const api = {
    gi:"https://api-takumi.mihoyo.com/event/e20200928calculate/v1/sync/avatar/list",
    sr:"https://act-api-takumi.mihoyo.com/event/rpgcultivate/avatar/" + (agent ? "recommend" : "list"),
    zz:"https://act-api-takumi.mihoyo.com/event/nap_cultivate_tool/user/" + (agent ? "batch_avatar_detail_v2" : "avatar_basic_list"),
  }[game];
  const rows = new Map();
  const propertyMap = {};
  let total, result, stage = 0;

  function genshin(data) {
    if (!Array.isArray(data?.list) || !Number.isInteger(data.total) || data.total <= 0) return;
    if (total != null && total !== data.total) { result = {incomplete:true}; return; }
    total = data.total;
    Object.assign(propertyMap, data.property_map);
    const gear = e => e && ({
      id:e.id, name:e.name, icon:e.icon, level:e.level_current,
      rarity:e.reliquary_level ?? e.weapon_level, affix_level:e.affix_level,
      pos_name:e.pos_name || ["","生之花","死之羽","时之沙","空之杯","理之冠"][e.reliquary_cat_id],
      set:e.set, main_property:e.main_property, sub_property_list:e.sub_property_list
    });
    for (const a of data.list) {
      if (!a.id || !a.name || !(a.constellation_num >= 0 && a.constellation_num <= 6)) continue;
      rows.set(String(a.id), {id:a.id,name:a.name,icon:a.icon,
        level:a.level_current,actived_constellation_num:a.constellation_num,
        selected_properties:a.selected_properties,
        rarity:a.avatar_level,fetter:a.fetter_level,
        skill_list:a.skill_list?.map(s=>({group:s.group_id,name:s.name,level:s.level_current})),weapon:gear(a.weapon),relics:a.reliquary_list?.map(gear)});
    }
    if (rows.size === total) result = {list:Array.from(rows.values()),property_map:propertyMap};
  }

  function starRail(data) {
    const integer = v => /^\d+$/.test(String(v)) ? Number(v) : undefined;
    if (!agent) {
      if (!data.is_login || !Array.isArray(data.avatars)) return;
      const list = data.avatars.filter(a=>a.is_own).map(a=>({
        id:Number(a.item_id),name:a.item_name,icon:a.icon_url || a.new_icon_url,
        level:integer(a.cur_level),rarity:integer(a.rarity),rank:integer(a.rank),element:a.damage_type,
      }));
      if (list.length) result = {list};
      return;
    }
    // Only the current equipment and dress_relics belong to the player.
    const w = data.equipment?.equipment;
    const equipped = data.relics_v2?.dress_relics;
    if (!data.is_login || (!w && !Array.isArray(equipped))) return;
    const equip = w && {id:integer(w.item_id),name:w.item_name,rank:integer(w.rank),level:integer(w.cur_level),icon:w.item_url,rarity:integer(w.rarity)};
    const positions = {HEAD:1,HAND:2,BODY:3,FOOT:4,SIDEBALL:5,ROPE:6};
    const relics = equipped?.map(r=>({
      name:r.item_name || r.set_name,icon:r.icon_url,level:integer(r.level),rarity:integer(r.rarity),
      set_name:r.set_name,pos:positions[r.body_type] ?? integer(r.body_type),
      main_property:r.main_property ?? {property_name:"主属性",value:r.main_property_name},properties:r.properties
    }));
    const properties = data.avatar_property_v2?.flatMap(group=>group.values.map(p=>({
      property_name:p.name,final:p.cur_num_display || p.cur_num
    })));
    result = {avatar_list:[{id:agent,equip,relics,properties,skills:data.skills}]};
  }

  function zenless(data) {
    if (!Array.isArray(data.list)) return;
    if (!agent) {
      const list = data.list.filter(a=>a.unlocked && a.avatar?.id).map(a=>a.avatar);
      if (list.length) result = {list};
      return;
    }
    const row = data.list.find(a=>Number(a.avatar?.id) === agent && !a.teaser?.is_teaser);
    if (row) result = {avatar_list:[{id:agent,properties:row.avatar.properties,weapon:row.weapon,equip:row.equip,
      skills:row.skills ?? row.avatar.skills ?? row.skill_list ?? row.avatar.skill_list}]};
  }

  const matches = raw => raw?.split("?")[0] === api;
  function accept(raw,json,body) {
    if (result || !matches(raw) || !json) return;
    const params = new URL(raw).searchParams;
    const input = game === "gi" && typeof body === "string" ? JSON.parse(body) : {};
    const role = params.get("badge_uid") ?? params.get("uid") ?? input.role_id ?? input.uid;
    const region = params.get("badge_region") ?? params.get("region") ?? input.server ?? input.region;
    if (String(role) !== uid || region !== server) return;
    if (game === "sr" && agent && Number(params.get("item_id")) !== agent) return;
    if (json.retcode !== 0) {
      if (Number.isInteger(json.retcode)) result = {error:json.retcode};
      return;
    }
    if (json.data) ({gi:genshin,sr:starRail,zz:zenless})[game](json.data);
  }
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function(body) {
    this.addEventListener("load", () => {
      if (!matches(this.responseURL)) return;
      try { accept(this.responseURL, this.responseType === "json" ? this.response : JSON.parse(this.responseText), body); } catch {}
    }, {once:true});
    return send.apply(this, arguments);
  };
  const fetchPage = window.fetch;
  window.fetch = async function(...args) {
    const response = await fetchPage.apply(this,args);
    if (matches(response.url))
      response.clone().json().then(j=>accept(response.url,j,args[1]?.body)).catch(()=>{});
    return response;
  };

  const visible = () => Array.from(document.querySelectorAll("body *")).reverse().filter(e=>e.offsetWidth && e.offsetHeight);
  const label = text => visible().find(e=>e.innerText?.trim() === text);
  window.__mzRead = () => {
    if (result) return result;
    if (game === "gi" && document.body) {
      if (!stage && document.body.innerText.includes("自定义计算") && label("角色")) {
        stage = 1;
        label("角色").click();
      } else if (stage === 1 && label("已拥有")) {
        stage = 2;
        label("已拥有").click();
      } else if (stage === 2 && total) {
        let root = visible().find(e=>/^Lv\.\d+\s+\S+/.test(e.innerText?.trim()));
        while (root && !(root.scrollHeight > root.clientHeight && /auto|scroll/.test(getComputedStyle(root).overflowY))) root = root.parentElement;
        if (root) root.scrollTop = root.scrollHeight;
      }
    }
    return null;
  };
}
