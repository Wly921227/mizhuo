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
    let agentRequest = Promise.withResolvers();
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
    await page.click("[data-game=zz]");
    assert.equal(await page.locator("[data-act=guides]").count(),0);
    assert.equal(await page.evaluate(()=>agentGuides.match({name:"雅"}).id),1091);
    await page.click("[data-game=gi]");
    assert.equal(await page.locator("[data-act=guides]").count(),0);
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
    finishRefresh({payload:{game:"zz",uid:"123",characters:[{id:1011,name:"测试代理人"},
      {id:1091,name:"雅",level:60,detail:{stats:[{name:"攻击力",value:"2,500"},{name:"暴击率",value:"73.5%"},{name:"暴击伤害",value:"160%"}],
        weapon:{id:13008,name:"双生泣星",subs:[]},relics:[]}}]}});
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
    assert.equal(await page.locator("[data-act=guides]").count(),0);
    const checks = await page.evaluate(()=>{
      const book=JSON.parse(document.getElementById("guide-data").textContent);
      const root=document.createElement("div");
      const render = (id,stats=[])=>{
        const c={id,level:60,detail:{stats}};
        agentGuides.mount(root,agentGuides.match(c),c);
        return root.textContent;
      };
      for (const guide of book.guides) {
        const content=render(guide.id);
        if (/undefined|NaN/.test(content) || !content.includes(guide.name) ||
            root.querySelectorAll("[data-engine]").length!==2 ||
            root.querySelectorAll("tbody tr").length!==guide.targets.length) throw Error(guide.name);
      }
      const crit=[{name:"暴击率",value:"52%"}];
      return [book.guides.length,render(1431,crit).includes("超出 2 个百分点"),
        render(1601,crit).includes("仅参考"),render(1131).includes("2777"),
        render(1191).includes("深海访客"),render(1521,crit).includes("仅参考")];
    });
    assert.deepEqual(checks,[65,true,true,true,true,true]);
    await page.click('#list button:has-text("雅")');
    assert(await page.isVisible("#guide-view .stats"));
    await page.click('#guide-view [data-mode-view="guide"]');
    assert.match(await page.innerText("#guide-view"),/差 1.5 个百分点/);
    assert.match(await page.innerText("#guide-view"),/持平/);
    assert.match(await page.innerText("#guide-view"),/高出 10 个百分点/);
    assert.equal(await page.getAttribute('#guide-view [data-engine="13008"]',"aria-pressed"),"true");
    await page.click('#guide-view [data-engine="14109"]');
    assert.match(await page.innerText("#guide-view .engine-tip"),/暴击率/);
    assert.match(await page.innerText("#guide-view"),/73.5%/);
    await page.click('#guide-view [data-mode-view="current"]');
    assert(await page.isVisible("#guide-view .stats"));
    await page.evaluate(()=>{
      const agent=(id,level=60)=>({id,name:"角色"+id,level,detail:{
        weapon:{id:14109,name:"霰落星殿",level:60,subs:[]},
        relics:Array.from({length:6},(_,i)=>({name:"盘",slot:(i+1)+" 号位",rarity:"S",level:15,subs:[]})),
        skills:[{type:0,level:10}],stats:[{name:"攻击力",value:2500},{name:"暴击率",value:"75%"},{name:"暴击伤害",value:"150%"}]
      }});
      const pass=agent(1091), low=agent(1191), unknown=agent(9999), single=agent(1131);
      low.detail.weapon={id:14119,name:"深海访客",level:40,subs:[]};
      low.detail.skills=[{type:3,level:9}];
      low.detail.relics[2].level=12;
      single.detail.weapon.level=30;
      const pending={id:1011,name:"待查"};
      receive("refresh","",{game:"zz",uid:"123",characters:[pass,pending,single,unknown,low]});
    });
    assert.match(await page.innerText("#coverage"),/4\/5.*2\/5/);
    await page.selectOption("#check-sort","issues");
    assert.deepEqual(await page.locator("#list b").allTextContents(),["角色1191","角色1131","角色1091","角色9999","待查"]);
    assert.equal(await page.locator("#list button:first-child .check-fail").count(),4);
    await page.click('#list [data-check="disc"]');
    assert.match(await page.innerText(".check-report"),/3 号位 12 级/);
    await page.click('[data-issue="skill"]');
    assert.equal(await page.locator("#list button").count(),1);
    await page.click('[data-issue="engine"]');
    assert.equal(await page.locator("#list button").count(),2);
    await page.fill("#query","1131");
    assert.equal(await page.locator("#list button").count(),1);
    await page.fill("#query","");
    for (const [state,count] of Object.entries({partial:1,missing:2,pass:1,fail:2,pending:1})) {
      await page.selectOption("#check-state",state);
      assert.equal(await page.locator("#list button").count(),count);
    }
    assert.equal(requests.filter(r=>r.cmd.startsWith("agent:")).length,1);
    await page.setViewportSize({width:700,height:680});
    agentRequest=Promise.withResolvers();
    await page.click("#list button");
    await page.waitForSelector(".character-detail [role=status]");
    await agentRequest.promise;
    finishAgent({payload:{stats:[],relics:null,skills:[]}});
    await page.waitForSelector(".check-report");
    assert(await page.isVisible("#detail"));
    await page.click("#top .back");
    assert.equal(await page.locator("#list button").count(),0);
    assert.equal(await page.inputValue("#check-state"),"pending");
    await page.setViewportSize({width:1280,height:720});
    await page.click("[data-game=sr]");
    await page.click(".preview button");
    await page.waitForSelector("#detail:has-text('测试光锥')");
    assert.match(await page.textContent("#detail"), /连结绳/);
    assert.match(await page.textContent("#detail"), /官方养成工具/);
    const railChecks=await page.evaluate(()=>{
      const data=JSON.parse(document.getElementById("rail-data").textContent);
      const root=document.createElement("div");
      const ids=new Set();
      for (const source of data.guides) {
        for (const id of [source.id,...source.otherIds]) {
          const g=railGuides.match({id});
          railGuides.mount(root,g,{id,level:80});
          if (!g || !g.traces.some(t=>t.id===g.keySkill) || !root.textContent.includes(g.name)
              || /undefined|NaN|音擎|驱动盘/.test(root.textContent)
              || root.querySelectorAll("[data-engine]").length!==2
              || root.querySelectorAll(".guide-team span").length!==4) throw Error(id);
          ids.add(id);
        }
      }
      return [ids.size,railGuides.match({id:8008}).keySkill,railGuides.match({id:1224}).name];
    });
    assert.deepEqual(railChecks,[101,8008301,"三月七·巡猎"]);
    await page.evaluate(()=>{
      const guide=railGuides.match({id:1308});
      const c={id:1308,name:"黄泉",level:80,detail:{
        stats:[{name:"攻击力",value:"3,000"},{name:"暴击率",value:"78.5%"},{name:"暴击伤害",value:"170%"}],
        weapon:{...guide.engines[0],subs:[],level:80,refinement:1},
        skills:[{type:1308003,level:7}],
        relics:["连结绳","头部","手部","躯干","脚部","位面球"].map(slot=>({
          slot,name:slot+"装备",level:slot==="连结绳" ? 12 : 15,rarity:5,subs:[{name:"速度",value:5}],
          main:{name:"攻击力",value:"43%"}
        }))
      }};
      receive("refresh","",{game:"sr",uid:"345",characters:[c]});
    });
    assert.deepEqual(await page.locator("#list .check-fail").allTextContents(),["遗器","行迹","面板"]);
    assert.equal(await page.locator(".rail-traces .priority strong").textContent(),"7");
    assert.match(await page.innerText(".rail-relics >> nth=1"),/位面球[\s\S]*连结绳/);
    await page.click('[data-issue="engine"]');
    assert.equal(await page.locator("#list button").count(),0);
    await page.click('[data-issue="skill"]');
    await page.click('#list button');
    await page.click('[data-mode-view="guide"]');
    assert.match(await page.innerText("#guide-view"),/差 1.5 个百分点/);
    assert.match(await page.innerText("#guide-view"),/出云显世与高天神国/);
    await page.click('.guide-options button:last-child');
    assert.match(await page.textContent(".engine-tip"),/光锥/);
    await page.setViewportSize({width:820,height:710});
    assert(await page.locator(".guide-card").evaluate(n=>n.scrollWidth<=n.clientWidth));
    await page.setViewportSize({width:1280,height:720});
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
