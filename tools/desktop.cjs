// Assemble only the local assets needed by the desktop webview.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
process.chdir(path.resolve(__dirname, ".."));
const out = "build/desktop";
fs.rmSync(out, {recursive:true, force:true});
fs.mkdirSync(out, {recursive:true});
let html = fs.readFileSync("web/index.html","utf8");
if (!process.argv.includes("--web")) {
  const svg = decodeURIComponent(html.match(/data:image\/svg\+xml,([^"]+)/)[1]);
  fs.writeFileSync("build/desktop-icon.svg", svg.replace('width="35"', 'width="1024" height="1024"'));
  execFileSync(process.execPath, ["node_modules/@tauri-apps/cli/tauri.js","icon","build/desktop-icon.svg","-o","src-tauri/icons"], {stdio:"inherit"});
}
html = html.replace(/<meta\s+http-equiv="Content-Security-Policy"[^>]*>/, "")
  .replace('src="app.js"', 'src="desktop.js"');
// Package the local guide snapshot without a runtime fetch (also works on file://).
function guideBlock(file,id) {
  const data = JSON.parse(fs.readFileSync("web/"+file,"utf8"));
  const rail = data.game==="sr";
  const ids = new Set();
  const names = new Set(data.guides.map(g=>g.name));
  for (const members of Object.values(data.teams)) {
    if (members.length!==(rail ? 4 : 3) || new Set(members).size!==members.length || (!data.game || data.game!=="gi") && members.some(n=>!names.has(n))) {
      throw new Error("攻略队伍成员异常："+members.join("、"));
    }
  }
  for (const guide of data.guides) {
    const validSkill=rail ? guide.traces.some(t=>t.id===guide.keySkill) : [0,1,2,3,6].includes(guide.keySkill);
    if (!validSkill || !guide.id || ids.has(guide.id) || guide.engines.length<2 ||
        new Set(guide.engines.map(e=>e.id)).size!==guide.engines.length ||
        !guide.targets?.length || guide.targets.some(t=>!t.stat ||
          ![t.value].flat().every(Number.isFinite) || (t.requires && !guide.engines.some(e=>e.id===t.requires))) ||
        guide.engines.some(e=>!e.id || !e.name) || !guide.sources.length ||
        guide.sources.some(url=>new URL(url).protocol!=="https:") ||
        !guide.teamIds.length || guide.teamIds.some(id=>!data.teams[id]?.includes(guide.name))) {
      throw new Error("请检查角色攻略数据："+guide.name);
    }
    for (const id of [guide.id,...(guide.otherIds || [])]) {
      if (ids.has(id)) throw new Error("重复的角色 ID "+id);
      ids.add(id);
    }
  }
  return `<script type="application/json" id="${id}">${JSON.stringify(data).replaceAll("<","\\u003c")}</script>`;
}
html = html.replace('<script src="desktop.js">', () =>
  guideBlock("character-guides.json","guide-data")+guideBlock("rail-guides.json","rail-data")+guideBlock("genshin-guides.json","genshin-data")+
  '<script src="guides.js"></script><script src="desktop.js">');
fs.writeFileSync(out+"/index.html",html);
for (const file of ["app.js","desktop.js","style.css","guides.js","genshin-db-LICENSE.txt"]) {
  fs.copyFileSync("web/"+file, out+"/"+file);
}
for (const file of ["achievements.js","game-achievements.js"]) {
  const src = "web/"+file;
  fs.writeFileSync(out+"/"+file, fs.existsSync(src) ? fs.readFileSync(src) : "");
}
