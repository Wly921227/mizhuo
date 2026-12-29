const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 852 } });
    p.setDefaultTimeout(3500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      require("node:url").pathToFileURL(process.cwd() + (process.argv[2] || "/web/index.html")).href,
    );
    const click = (s) => p.click(s),
      txt = (s) => p.textContent(s);
    await p.evaluate(() => {
      const fixture = {id:"test", name:"测试", level:60, rank:0, gear:[], skills:[], wl:10};
      data.zz = [fixture];
      data.sr = [fixture];
      data.gi = {同步时间:new Date().toISOString(), 角色列表:[1,2].map(i=>({
        角色ID:i,角色:"测试"+i,等级:60,命座:0,武器等级:10,圣遗物:[]
      }))};
      normalize();
      render(true);
    });
    assert.equal(await txt("#count"), "2");
    await click("[data-act=star]");
    await click("[data-mode=fav]");
    assert.equal(await txt("#count"), "1");
    await click("[data-mode=all]");
    await p.fill("#query", "测试2");
    assert.match(await txt("h1"), /测试2/);
    await click("[data-game=zz]");
    assert.equal(await txt("#count"), "1");
    assert(await p.isEnabled("#menu-zz [data-act=achievements]"));
    await click("[data-game=zz]");
    assert(await p.isHidden("#menu-zz"));
    await click("[data-game=zz]");
    await click("[data-act=plan]");
    assert.equal(await txt("#heading"), "培养计划");
    await click("[data-act=characters]");
    assert.equal(await txt("#heading"), "角色库");
    await click("[data-game=sr]");
    assert.equal(await txt("#count"), "1");
    await click("[data-game=gi]");
    await click("[data-act=plan]");
    assert.ok(Number(await txt("#count")) > 0);
    await click("[data-act=settings]");
    await click("[value=sr]");
    await click("[data-act=save]");
    assert.equal(await p.locator("[data-game=sr]").count(), 0);
    await p.setViewportSize({ width: 390, height: 780 });
    await click("[data-act=characters]");
    assert(await p.isVisible("#menu-gi [data-act=achievements]"));
    await click("#list button");
    await p.screenshot({ path: "mobile.png" });
    assert(await p.isVisible("h1"));
    await click(".back");
    assert(await p.isVisible("#list"));
    assert.deepEqual(errors, []);
    console.log("UI checks passed");
  } finally {
    await b.close();
  }
})();
