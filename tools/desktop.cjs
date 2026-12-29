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
fs.writeFileSync(out+"/index.html",html);
for (const file of ["app.js","desktop.js","style.css","genshin-db-LICENSE.txt"]) {
  fs.copyFileSync("web/"+file, out+"/"+file);
}
for (const file of ["data.js","achievements.js","game-achievements.js"]) {
  const src = "web/"+file;
  fs.writeFileSync(out+"/"+file, fs.existsSync(src) ? fs.readFileSync(src) : "");
}
if (fs.existsSync("web/images")) {
  fs.mkdirSync(out+"/images");
  for (const file of fs.readdirSync("web/images")) {
    if (/^[\w-]+\.png$/.test(file)) fs.copyFileSync("web/images/"+file,out+"/images/"+file);
  }
}
