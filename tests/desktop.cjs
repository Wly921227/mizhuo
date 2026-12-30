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
    let finishLogin, finishRefresh;
    let resume = false;
    await page.exposeFunction("invoke", async (name, args) => {
      if (name === "preferences") return values;
      if (name === "store") { values[args.key] = args.value; return; }
      assert.equal(name,"desktop");
      requests.push(args);
      if (args.cmd === "init") return {msg:"",payload:{resume}};
      if (args.cmd === "login") return new Promise(resolve => { finishLogin = resolve; });
      if (args.cmd === "switch") throw new Error("已取消登录");
      if (args.cmd === "refresh") {
        if (resume) throw new Error("网络请求失败");
        return new Promise(resolve => { finishRefresh = resolve; });
      }
      if (args.cmd === "auto") throw new Error("未登录");
      return {msg:"已签到", payload:{complete:true}};
    });
    await page.addInitScript(() => {
      window.testOnly = window.sessionStorage.getItem("resume") !== "yes";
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
    await page.click("[data-act=close]");
    await page.click(".account [data-native=login]");
    await page.waitForSelector("#syncStatus:visible");
    assert.match(await page.textContent("#syncStatus"),/确认登录/);
    assert(await page.isDisabled("[data-act=refresh]"));
    finishLogin({payload:{authenticated:true}});
    await page.waitForFunction(()=>document.querySelector("#syncStatus").textContent.includes("加载"));
    assert.equal(requests.at(-1).cmd, "refresh");
    finishRefresh({msg:"已同步",payload:{game:"gi",nickname:"测试账号",characters:[]}});
    await page.waitForSelector("#syncStatus", {state:"hidden"});
    assert.match(await page.textContent(".account"),/测试账号/);
    await page.click("[data-act=settings]");
    await page.click("#panel [data-native=login]");
    await page.waitForSelector("output:has-text('取消登录')");
    assert.match(await page.textContent(".account"),/测试账号/);
    assert.equal(requests.filter(r=>r.cmd==="refresh").length,1);
    resume = true;
    await page.evaluate(()=>sessionStorage.setItem("resume","yes"));
    await page.reload();
    await page.waitForSelector("output:has-text('网络请求失败')");
    assert(await page.isHidden("#syncStatus"));
    assert(await page.isEnabled("[data-act=refresh]"));
    assert.deepEqual(errors,[]);
    console.log("Tauri bridge checks passed");
  } finally { await browser.close(); }
})();
