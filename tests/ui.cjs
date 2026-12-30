const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    await page.route("https://**/*", route=>route.abort());
    await page.route("https://launcher-webstatic.mihoyo.com/**", route=>route.fulfill({
      contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'
    }));
    await page.goto(pathToFileURL(process.cwd() + (process.argv[2] || "/web/index.html")).href);
    for (const game of ["gi","sr","zz"]) {
      assert.equal(await page.locator('#games .badge img[src^="https://launcher-webstatic.mihoyo.com/"]').count(),3);
      await page.click("[data-game="+game+"]");
      assert.equal(await page.textContent("h1"), "账号总览");
      assert.equal(await page.locator(".submenu button").count(),2);
      assert.match(await page.textContent(".account"),/尚未同步/);
      await page.evaluate(game=>receive("refresh","",{
        game, nickname:"示例", uid:"100",level:52,server:"测试",days:14,
        characters:[{name:"测试甲",level:50,icon:"https://example.org/image.png"},
          {name:"测试乙",level:60,icon:"https://upload-bbs.mihoyo.com/test.png",
           detail:game==="gi" ? {stats:[{name:"攻击力",value:"1234"}],
             weapon:{name:"测试剑",level:90,refinement:2,subs:[],icon:"https://example.org/bad.png"},
             relics:[{name:"测试花",slot:"生之花",level:20,set:"测试套装",
               main:{name:"生命值",value:"4780"},subs:[{name:"暴击率",value:"7%"}],
               icon:"https://launcher-webstatic.mihoyo.com/flower.png"}]} : {
                stats:[],weapon:{name:"示例装备",refinement:3,subs:[],icon:"https://launcher-webstatic.mihoyo.com/gear.png"},
                relics:[{name:"示例部件",slot:game==="sr"?"位面球":"4 号位",subs:[]}]}}],
      }),game);
      assert.equal(await page.locator(".metrics b").last().textContent(),"—");
      await page.click(".preview button:first-child");
      if (game==="gi") assert.match(await page.textContent("#detail"),/未返回.*装备详情/);
      assert(await page.isVisible("#side"));
      await page.click(".submenu [data-act=characters]");
      assert.equal(await page.locator("#list button").count(),2);
      assert.equal(await page.locator('img[src*="example.org"]').count(),0);
      await page.fill("#query","乙");
      assert.equal(await page.locator("#list button").count(),1);
      await page.click("#list button");
      assert.equal(await page.textContent("#detail h1"),"测试乙");
      if (game==="gi") {
        const panel = await page.textContent("#detail");
        for (const s of ["攻击力 1234","测试剑","精炼 2","生之花","测试套装","生命值 4780","暴击率 7%"]) assert(panel.includes(s));
        assert.equal(await page.locator("#detail .gear img").count(),1);
        assert.equal(await page.locator("#detail .gear img").getAttribute("src"),"https://launcher-webstatic.mihoyo.com/flower.png");
      } else {
        const panel = await page.textContent("#detail");
        for (const label of game==="sr"?["光锥","遗器","叠影 3","位面球"]:["音擎","驱动盘","星级 3","4 号位"])
          assert(panel.includes(label));
        assert.equal(await page.locator("#detail .gear img").getAttribute("src"),"https://launcher-webstatic.mihoyo.com/gear.png");
      }
      assert(await page.isHidden("#modal"));
      await page.click("#pin");
      await page.fill("#query","");
      await page.click("[data-mode=fav]");
      assert.equal(await page.locator("#list button").count(),1);
      await page.click("[data-mode=level]");
      assert.match(await page.locator("#list button").first().textContent(),/测试乙/);
      await page.fill("#query",game==="gi"?"测试剑":"示例装备");
      assert.equal(await page.locator("#list button").count(),1);
    }
    await page.setViewportSize({width:390,height:780});
    await page.click("#list button");
    assert(await page.isVisible("#detail"));
    await page.click(".back");
    assert(await page.isVisible("#list"));
    await page.click("[data-game=gi]");
    assert(await page.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.click("[data-act=settings]");
    await page.click("[value=sr]");
    await page.click("[data-act=save]");
    assert.equal(await page.locator("[data-game=sr]").count(),0);
    await page.setViewportSize({width:1250,height:820});
    await page.evaluate(()=>{
      const characters = [10,20].map(id=>({id,name:"测试角色"+id,level:90,
        detail:{stats:[],weapon:{name:"测试剑",level:90,subs:[]},
          relics:slots.map((slot,i)=>({id:id+i,slot,name:"花"+i,level:20,subs:[]}))}}));
      const first = characters[0].detail.relics[0];
      save("giArtifacts",{10:{1:{slot:1,base:itemKey(first),name:"旧识别名称",level:20,
        screenMain:"生命值4,780",screenSubs:["暴击率+9%","元素精通+44"]}}});
      save("giScreenStats",Object.fromEntries(characters.map(c=>
        [c.id,{base:characterKey(c),stats:{攻击力:1234,暴击伤害:"125.6%"}}])));
      window.sampleProfile={uid:"123",game:"gi",characters};
      receive("refresh","",structuredClone(window.sampleProfile));
    });
    await page.click(".submenu [data-act=characters]");
    assert.match(await page.textContent("#detail"),/本机读屏/);
    assert.match(await page.textContent("#detail"),/生命值4,780/);
    assert.match(await page.textContent("#detail"),/暴击率\+9%/);
    assert.match(await page.textContent("#detail"),/攻击力 1234/);
    await page.evaluate(()=>receive("refresh","",{...structuredClone(window.sampleProfile),uid:"456"}));
    assert.doesNotMatch(await page.textContent("#detail"),/本机读屏|暴击率\+9%/);
    await page.evaluate(()=>{
      const p=structuredClone(window.sampleProfile);
      p.characters[0].detail.relics[0].id++;
      receive("refresh","",p);
    });
    assert.doesNotMatch(await page.textContent("#detail"),/本机读屏|暴击率\+9%/);
    await page.evaluate(()=>{
      const p=structuredClone(window.sampleProfile);
      p.characters[0].detail.relics[0].subs=[{name:"暴击率",value:"3.5%"}];
      receive("refresh","",p);
    });
    assert.match(await page.textContent("#detail"),/暴击率 3.5%/);
    assert.doesNotMatch(await page.textContent("#detail"),/暴击率\+9%/);
    assert.deepEqual(errors,[]);
    console.log("Dashboard checks passed");
  } finally {await browser.close();}
})();
