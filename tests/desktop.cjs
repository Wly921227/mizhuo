const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({channel:"chrome", headless:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    const values = {enabled:["gi","zz"],auto:true};
    const requests = [];
    await page.exposeFunction("invoke", async (name, args) => {
      if (name === "preferences") return values;
      if (name === "store") { values[args.key] = args.value; return; }
      assert.equal(name,"desktop");
      requests.push(args);
      if (args.cmd === "init") return {msg:"",payload:null};
      if (args.cmd === "auto") throw new Error("未登录");
      return {msg:"已签到", payload:{complete:true}};
    });
    await page.addInitScript(() => {
      window.testOnly = true;
      window.__TAURI__ = {core:{invoke:window.invoke}};
    });
    await page.goto(pathToFileURL("build/desktop/index.html").href);
    await page.waitForSelector("[data-act=sign]:enabled");
    assert.deepEqual(requests[0], {cmd:"init",game:"gi",selected:["gi","zz"]});
    await page.evaluate(() => autoSign());
    await page.waitForSelector("[data-act=sign].failed");
    await page.reload();
    await page.waitForSelector("[data-act=sign].failed:enabled");
    await page.click("[data-act=sign]");
    await page.waitForSelector("[data-native=sign]");
    assert.equal(await page.locator(".failed").count(),0);
    assert.deepEqual(errors,[]);
    console.log("Tauri bridge checks passed");
  } finally { await browser.close(); }
})();
