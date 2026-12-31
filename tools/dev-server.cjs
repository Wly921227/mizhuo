"use strict";
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const {execFile, execFileSync} = require("node:child_process");

process.chdir(path.resolve(__dirname, ".."));
const root = path.resolve("build/desktop");
const port = 4174;
const clients = new Set();
let timer;
function injectReload() {
  const file = path.join(root, "index.html");
  const html = fs.readFileSync(file, "utf8");
  const reload = `new EventSource('http://127.0.0.1:${port}/__reload').onmessage=()=>location.reload()`;
  fs.writeFileSync(file, html.replace(/<script data-dev-reload>.*?<\/script>/s, "").replace("</body>", `<script data-dev-reload>${reload}</script></body>`));
}
execFileSync(process.execPath, ["tools/desktop.cjs", "--web"], {stdio:"inherit"});
injectReload();

function build(reason) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    execFile(process.execPath, ["tools/desktop.cjs", "--web"], (error, _out, stderr) => {
      if (error) return console.error(`[dev] rebuild failed after ${reason}: ${stderr || error.message}`);
      injectReload();
      console.log(`[dev] rebuilt after ${reason}`);
      for (const response of clients) response.write("data: reload\n\n");
    });
  }, 80);
}

function contentType(file) {
  return {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"}[path.extname(file)] || "application/octet-stream";
}

const server = http.createServer((request, response) => {
  if (request.url === "/__reload") {
    response.writeHead(200, {"Content-Type":"text/event-stream", "Cache-Control":"no-cache", Connection:"keep-alive", "Access-Control-Allow-Origin":"*"});
    response.write("retry: 500\n\n");
    clients.add(response);
    request.on("close", () => clients.delete(response));
    return;
  }
  const requested = decodeURIComponent((request.url || "/").split("?", 1)[0]);
  const file = path.resolve(root, requested === "/" ? "index.html" : requested.slice(1));
  if (!file.startsWith(root + path.sep)) return response.writeHead(403).end();
  fs.readFile(file, (error, data) => {
    if (error) return response.writeHead(404).end("Not found");
    response.writeHead(200, {"Content-Type":contentType(file), "Cache-Control":"no-store"});
    if (path.extname(file) === ".html") {
      const reload = `<script>new EventSource('/__reload').onmessage=()=>location.reload()</script>`;
      return response.end(data.toString().replace("</body>", reload+"</body>"));
    }
    response.end(data);
  });
});

server.listen(port, "127.0.0.1", () => console.log(`[dev] http://127.0.0.1:${port}`));
fs.watch(path.resolve("web"), {recursive:true}, (_event, file) => file && build(file));
process.on("SIGINT", () => server.close(() => process.exit(0)));
