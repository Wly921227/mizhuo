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
    await page.goto(pathToFileURL(process.cwd() + (process.argv[2] || "/web/index.html")).href);
    for (const game of ["gi","sr","zz"]) {
      await page.click("[data-game="+game+"]");
      assert.equal(await page.textContent("h1"), "账号总览");
      assert.equal(await page.locator(".submenu button").count(),2);
      assert.match(await page.textContent(".account"),/尚未同步/);
      await page.evaluate(game=>receive("refresh","",{
        game, nickname:"示例", uid:"100",level:52,server:"测试",days:14,
        characters:[{name:"测试甲",level:50,icon:"https://example.org/image.png"},
          {name:"测试乙",level:60,icon:"https://upload-bbs.mihoyo.com/test.png"}],
      }),game);
      assert.equal(await page.locator(".metrics b").last().textContent(),"—");
      await page.click(".submenu [data-act=characters]");
      assert.equal(await page.locator(".cards section").count(),2);
      assert.equal(await page.locator('img[src*="example.org"]').count(),0);
      await page.fill("#query","乙");
      assert.equal(await page.locator(".cards section").count(),1);
      assert.doesNotMatch(await page.textContent("main"),/武器|圣遗物|装备|培养计划/);
    }
    await page.setViewportSize({width:390,height:780});
    await page.click("[data-game=gi]");
    assert(await page.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth));
    await page.click("[data-act=settings]");
    await page.click("[value=sr]");
    await page.click("[data-act=save]");
    assert.equal(await page.locator("[data-game=sr]").count(),0);
    assert.deepEqual(errors,[]);
    console.log("Dashboard checks passed");
  } finally {await browser.close();}
})();
