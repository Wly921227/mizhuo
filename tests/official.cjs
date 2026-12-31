const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = fs.readFileSync("shared/official.js","utf8");
const paths = {gi:"ys/event/calculator",sr:"sr/event/cultivation-tool",zz:"zzz/gt/character-builder-h"};
function guide(game,agent) {
  class Request {
    addEventListener(_,cb) { this.onload=cb; }
    send() { this.onload(); }
  }
  const window = {};
  const location = new URL("https://act.mihoyo.com/"+paths[game]+"/index.html");
  vm.runInNewContext("("+script+")",{XMLHttpRequest:Request,window,URL,location,document:{}})(
    {game,agent,uid:"123",server:"cn"});
  return (url,data,body) => {
    const xhr = Object.assign(new Request(),{responseURL:url,responseType:"json",response:{retcode:0,data}});
    xhr.send(JSON.stringify(body));
    return window.__mzRead();
  };
}
const gi = guide("gi");
const endpoint = "https://api-takumi.mihoyo.com/event/e20200928calculate/v1/sync/avatar/list";
const page = id => ({total:2,list:[{id,name:"角色",constellation_num:0,weapon:{name:"剑"},reliquary_list:[]}]});
const account = {uid:"123",region:"cn"};
assert.equal(gi(endpoint,page(2),{...account,uid:"999"}),null);
assert.equal(gi(endpoint,page(1),account),null);
assert.equal(gi(endpoint,page(1),account),null);
assert.equal(gi(endpoint,page(2),account).list[0].weapon.name,"剑");
const api = "https://act-api-takumi.mihoyo.com/event/";
const sr = api+"rpgcultivate/avatar/";
const query = "?badge_uid=123&badge_region=cn";
const roster = guide("sr")(sr+"list"+query,{is_login:true,avatars:[
  {item_id:"7",is_own:true,rank:"0"},{item_id:"8",is_own:false}]});
assert.equal(roster.list.length,1);
assert.equal(roster.list[0].rank,0);
const character = guide("sr",7);
const build = {is_login:true,equipment:{equipment:{item_id:"23024",item_name:"实装",rank:"2"},own_recommend_equips:["推荐"]},
  relics_v2:{dress_relics:[{body_type:"ROPE",item_name:"连结绳"}]}};
assert.equal(character(sr+"recommend"+query+"&item_id=8",build),null);
const detail = character(sr+"recommend"+query+"&item_id=7",build).avatar_list[0];
assert.equal(detail.equip.name,"实装");
assert.equal(detail.relics[0].pos,6);
assert.equal(detail.equip.id,23024);
assert.equal(detail.equip.rank,2);
const zz = api+"nap_cultivate_tool/user/";
const agent = guide("zz",5);
const batch = {list:[{avatar:{id:3}},{avatar:{id:5,skills:[{skill_type:0,level:10}]},weapon:{name:"音擎"},equip:[]}]};
assert.equal(agent(zz+"batch_avatar_detail_v2?uid=123&region=other",batch),null);
assert.equal(agent(zz+"batch_avatar_detail_v2?uid=123&region=cn",batch).avatar_list[0].weapon.name,"音擎");
const withSkills=guide("zz",5);
assert.equal(withSkills(zz+"batch_avatar_detail_v2?uid=123&region=cn",batch).avatar_list[0].skills[0].level,10);
console.log("Official guide checks passed");
