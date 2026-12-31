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
    await page.route("https://launcher-webstatic.mihoyo.com/face.png", route=>route.fulfill({
      contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"><rect width="80" height="120" fill="teal"/></svg>'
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
          {name:"测试乙",level:60,icon:"https://launcher-webstatic.mihoyo.com/art.png",
           listIcon:"https://launcher-webstatic.mihoyo.com/wide.png",portraitIcon:"https://launcher-webstatic.mihoyo.com/face.png",
           detail:game==="gi" ? {stats:[{name:"攻击力",value:"1234"}],
             weapon:{name:"测试剑",level:90,refinement:2,subs:[],icon:"https://example.org/bad.png"},
             relics:[{name:"测试花",slot:"生之花",level:20,set:"测试套装",
               main:{name:"生命值",value:"4780"},subs:[{name:"暴击率",value:"7%",upgrades:2}],
               icon:"https://launcher-webstatic.mihoyo.com/flower.png"}]} : {
                stats:[],weapon:{name:"示例装备",refinement:3,subs:[],icon:"https://launcher-webstatic.mihoyo.com/gear.png"},
                relics:game==="sr" ? [{name:"示例部件",slot:"位面球",subs:[]}] : [
                  {name:"示例部件",slot:"4 号位",level:0,subs:[]},
                  {name:"折枝剑歌[1]",set:"折枝剑歌",slot:"1 号位",rarity:"S",level:15,
                   main:{name:"生命值",value:"2200"},subs:[
                     {name:"暴击率",value:"7.2%",upgrades:2},
                     {name:"攻击力",value:19,upgrades:0},
                     {name:"超长属性名称测试能量自动回复",value:"12%"}]}]}}],
      }),game);
      assert.equal(await page.locator(".metrics b").last().textContent(),"—");
      async function checkAvatar(selector) {
        const img = page.locator(selector+" .portrait img").first();
        const agent = game==="zz";
        assert((await img.getAttribute("src")).endsWith(agent ? (selector==="#list" ? "/wide.png" : "/face.png") : "/art.png"));
        assert.equal(await img.evaluate(i=>getComputedStyle(i).objectFit),agent ? "contain" : "cover");
      }
      await checkAvatar(".preview");
      await page.click(".preview button:first-child");
      if (game==="gi") assert.match(await page.textContent("#detail"),/未返回.*装备详情/);
      assert(await page.isVisible("#side"));
      await page.click(".submenu [data-act=characters]");
      assert.equal(await page.locator("#list button").count(),2);
      assert.equal(await page.locator('img[src*="example.org"]').count(),0);
      await checkAvatar("#list");
      await page.fill("#query","乙");
      assert.equal(await page.locator("#list button").count(),1);
      await page.click("#list button");
      assert.equal(await page.textContent("#detail h1"),"测试乙");
      if (game==="zz") {
        assert((await page.locator(".hero > img").getAttribute("src")).endsWith("/art.png"));
        const cards = page.locator(".disc");
        assert.equal(await cards.count(),2);
        assert.match(await cards.first().innerText(),/1 号位/);
        assert.match(await cards.last().innerText(),/Lv. 0/);
        assert.equal(await cards.last().locator("table").count(),0);
        assert.deepEqual(await cards.locator(".disc-count").allTextContents(),["+2","0","—"]);
        assert.equal(await cards.locator(".disc-main strong").textContent(),"2200");
        assert.match(await page.innerText("#detail"),/2、3、5、6 号位未返回/);
        assert.match(await page.evaluate(()=>driveDiscs([])),/未装备/);
        assert.match(await page.evaluate(()=>driveDiscs(null)),/未返回/);
        for (const width of [1280,820]) {
          await page.setViewportSize({width,height:680});
          assert(await cards.evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth)));
          const first = await cards.first().boundingBox(), last = await cards.last().boundingBox();
          assert.equal(first.y===last.y,width===1280);
        }
        await checkAvatar("#list");
        const face = page.locator("#list .portrait");
        const box = await face.boundingBox();
        assert(box.width>=2*box.height);
        await face.locator("img").evaluate(i=>i.dispatchEvent(new Event("error")));
        assert.equal(await face.innerHTML(),"测");
        await page.setViewportSize({width:1280,height:720});
      }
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
    assert.match(await page.textContent("#detail"),/暴击率\s+\+9%/);
    {
      const row = page.locator("#detail table tbody tr").first();
      assert.equal(await row.locator("th").textContent(), "暴击率");
      assert.equal(await row.locator("td").first().textContent(), "+9%");
    }
    assert.match(await page.textContent("#detail"),/攻击力 1234/);
    await page.evaluate(()=>receive("refresh","",{...structuredClone(window.sampleProfile),uid:"456"}));
    assert.doesNotMatch(await page.textContent("#detail"),/本机读屏|暴击率\s+\+9%/);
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
    await page.evaluate(()=>{
      const p=structuredClone(window.sampleProfile);
      p.characters[0].detail.relics[0].subs=[{name:"",value:"防御力+23"}];
      receive("refresh","",p);
    });
    {
      const row = page.locator("#detail table tbody tr").first();
      assert.equal(await row.locator("th").textContent(), "防御力");
      assert.equal(await row.locator("td").first().textContent(), "+23");
    }
    await page.evaluate(()=>{
      const p=structuredClone(window.sampleProfile);
      p.characters[0].detail.relics[0].subs=[{name:"攻击力+16",value:""}];
      receive("refresh","",p);
    });
    {
      const row = page.locator("#detail table tbody tr").first();
      assert.equal(await row.locator("th").textContent(), "攻击力");
      assert.equal(await row.locator("td").first().textContent(), "+16");
    }
    assert.deepEqual(errors,[]);
    console.log("Dashboard checks passed");
  } finally {await browser.close();}
})();
