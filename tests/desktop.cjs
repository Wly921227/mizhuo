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
    const values = {enabled:["gi","zz","sr"],auto:true};
    const requests = [];
    let finishLogin, finishRefresh, finishAgent;
    const agentRequest = Promise.withResolvers();
    const rosterRequest = Promise.withResolvers();
    let resume = false, startup = false, rejectStartup = true, opened = false;
    const releases = [null, {needsLogin:true}, {latest:"0.3.0",available:false},
      {latest:"0.4.0",available:false}, {latest:"0.10.0",available:true}];
    await page.exposeFunction("invoke", async (name, args) => {
      if (name === "preferences") return values;
      if (name === "check_update") {
        assert.equal(args.login, releases.length === 3);
        const result = releases.shift();
        if (!result) throw new Error("网络连接失败");
        return result;
      }
      if (name === "open_release") { opened = true; return; }
      if (name === "store") { values[args.key] = args.value; return; }
      assert.equal(name,"desktop");
      requests.push(args);
      if (args.cmd === "refresh" && args.game === "sr")
        return {payload:{game:"sr",source:"guide",uid:"345",characters:[{id:1001,name:"测试角色"}]}};
      if (args.cmd === "guide:345:1001")
        return {payload:{weapon:{name:"测试光锥",subs:[]},stats:[],relics:[{name:"测试遗器",slot:"连结绳",subs:[]}]}};
      if (args.cmd.startsWith("agent:")) return new Promise(resolve => {
        finishAgent = resolve;
        agentRequest.resolve();
      });
      if (args.cmd === "init") return {msg:"",payload:{resume, startup,version:"0.4.0"}};
      if (args.cmd.startsWith("startup:")) {
        if (rejectStartup) throw new Error("开机启动修改失败");
        startup = args.cmd === "startup:on";
        return {msg:"",payload:{startup}};
      }
      if (args.cmd === "logout") return {msg:"已退出米游社",payload:{loggedOut:true}};
      if (args.cmd === "login") return new Promise(resolve => { finishLogin = resolve; });
      if (args.cmd === "switch") throw new Error("已取消登录");
      if (args.cmd === "refresh") {
        if (resume) throw new Error("网络请求失败");
        return new Promise(resolve => {
          finishRefresh = resolve;
          if (args.game === "zz") rosterRequest.resolve();
        });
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
    assert.deepEqual(requests[0], {cmd:"init",game:"gi",selected:["gi","zz","sr"]});
    await page.evaluate(() => autoSign());
    assert(!requests.some(r=>r.cmd==="auto"));
    await page.click("[data-act=settings]");
    assert.equal(await page.locator(".game-option").count(),3);
    await page.click(".game-option:has([value=zz]) span");
    assert(!await page.isChecked("[value=zz]"));
    for (const [button, message] of [["check","网络连接失败"],["check","未找到公开正式版"],
        ["github","无需更新"],["check","已是最新正式版"],["check","发现新版本 v0.10.0"]]) {
      await page.click("[data-act="+button+"]");
      await page.waitForSelector('#updates small:has-text("'+message+'")');
    }
    await page.click("[data-act=release]");
    assert(!await page.isChecked("[value=zz]"));
    assert(opened);
    await page.click(".game-option:has([value=zz])");
    await page.check("#startup");
    await page.click("[data-act=save]");
    await page.waitForSelector("#warn:has-text('开机启动修改失败')");
    assert(!startup);
    rejectStartup=false;
    await page.click("[data-act=save]");
    await page.waitForSelector("#modal",{state:"hidden"});
    assert(startup);
    await page.click("[data-act=settings]");
    assert(await page.isChecked("#startup"));
    await page.uncheck("#startup");
    await page.click("[data-act=save]");
    await page.waitForSelector("#modal",{state:"hidden"});
    assert(!startup);
    await page.click("[data-act=sign]");
    await page.waitForSelector("[data-native=sign]");
    assert.equal(await page.locator(".failed").count(),0);
    await page.click("[data-act=close]");
    await page.click("[data-act=account]");
    await page.waitForSelector("#syncStatus:visible");
    assert.match(await page.textContent("#syncStatus"),/确认登录/);
    assert(await page.isDisabled("[data-act=refresh]"));
    finishLogin({payload:{authenticated:true,accountId:"123456",accountName:"米友<小白>"}});
    await page.waitForFunction(()=>document.querySelector("#syncStatus").textContent.includes("加载"));
    assert.equal(requests.at(-1).cmd, "refresh");
    finishRefresh({msg:"已同步",payload:{game:"gi",nickname:"测试账号",characters:[]}});
    await page.waitForSelector("#syncStatus", {state:"hidden"});
    assert.match(await page.textContent(".account"),/测试账号/);
    assert.match(await page.textContent("[data-act=account]"),/123456/);
    await page.click("[data-act=account]");
    await page.click("#panel [data-native=switch]");
    await page.waitForSelector("output:has-text('取消登录')");
    assert.match(await page.textContent(".account"),/测试账号/);
    assert.equal(requests.filter(r=>r.cmd==="refresh").length,1);
    await page.click("[data-game=zz]");
    await rosterRequest.promise;
    finishRefresh({payload:{game:"zz",uid:"123",characters:[{id:1011,name:"测试代理人"}]}});
    await page.click(".preview button");
    await page.waitForSelector(".character-detail [role=status]");
    await agentRequest.promise;
    assert.equal(requests.at(-1).cmd,"agent:123:1011");
    await page.fill("#query","不存在");
    finishAgent({payload:{weapon:{name:"测试音擎",subs:[]},stats:[],relics:[]}});
    await page.waitForSelector("[data-act=refresh]:enabled");
    assert(await page.isHidden("#modal"));
    assert.doesNotMatch(await page.textContent("#detail"),/测试音擎/);
    await page.fill("#query","");
    assert.match(await page.textContent("#detail"),/测试音擎/);
    assert.equal(requests.filter(r=>r.cmd.startsWith("agent:")).length,1);
    await page.click("[data-game=sr]");
    await page.click(".preview button");
    await page.waitForSelector("#detail:has-text('测试光锥')");
    assert.match(await page.textContent("#detail"), /连结绳/);
    assert.match(await page.textContent("#detail"), /官方养成工具/);
    await page.click("[data-act=account]");
    assert.match(await page.textContent("[data-act=account]"),/米友<小白>/);
    await page.evaluate(()=>{
      desktop.values.giScanOwner = "123";
      localStorage.setItem("mz.giArtifacts","{}");
    });
    await page.click("[data-native=logout]");
    await page.waitForSelector("[data-act=account]:has-text('登录米游社')");
    assert.equal(await page.locator(".preview").count(),0);
    assert.equal(await page.locator("#side").count(),0);
    assert.equal(await page.locator("[data-act=sign].due").count(),0);
    assert(!await page.evaluate(()=>Object.keys(profiles).length));
    assert(await page.evaluate(()=>!desktop.values.giScanOwner && !localStorage.getItem("mz.giArtifacts") && !document.body.textContent.includes("米友<小白>")));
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
