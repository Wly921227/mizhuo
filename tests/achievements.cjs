const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try {
    for (const file of ["build/米桌.app/Contents/Resources/web/index.html","build/米桌离线版.html"]) {
      const page = await browser.newPage();
      page.setDefaultTimeout(4000);
      await page.goto(require("node:url").pathToFileURL(file).href);
      const open = () => page.click(".submenu [data-act=achievements]");
      await open();
      const items = page.locator(".ach-item");
      assert.equal(await items.count(),1923);
      assert.equal(await page.locator("#achGroup option").count(),76);
      await page.selectOption("#achVersion","7.3");
      assert.equal(await items.count(),14);
      await page.fill("#achQuery","404");
      assert.equal(await items.count(),1);
      await items.first().click();
      await page.reload();
      await open();
      await page.selectOption("#achState","done");
      assert.equal(await items.count(),1);
      await items.first().click();
      assert.equal(await items.count(),0);
      await page.selectOption("#achState","todo");
      await page.check("#achHidden");
      assert.equal(await items.count(),1046);
      assert.equal(await page.locator(".condition-label").count(),1046);
      await page.setViewportSize({width:390,height:844});
      assert.ok(await page.locator("main").evaluate(el=>el.scrollWidth<=el.clientWidth));
      await page.click("[data-game=gi]");
      for (const [game,count,goal,reward] of [["zz",864,852,"菲林"],["sr",2024,1959,"星琼"]]) {
        await page.click("[data-game="+game+"]");
        await open();
        assert.equal(await items.count(), count);
        assert.equal(await page.textContent("#achProgress"), "已完成 0 / "+goal);
        assert.ok((await page.textContent("#achReward")).includes(reward));
        await page.check("#achHidden");
        assert.equal(await page.locator(".condition-label").count(), game === "zz" ? 720 : 1157);
        if (game === "sr") {
          await page.fill("#achQuery","你登上了星穹列车");
          assert.match(await items.first().innerText(), /条件隐藏/);
          assert.match(await items.first().innerText(), /完成条件.*你登上了星穹列车/);
          await page.fill("#achQuery","");
        }
        await page.uncheck("#achHidden");
        const ids = await page.evaluate(k => {
          const rows = window.gameAchievements[k];
          const choice = rows.find(a => a.choice).choice;
          return rows.filter(a => a.choice === choice).map(a => a.id);
        }, game);
        const box = id => page.locator('#achList input[value="'+id+'"]');
        await box(ids[0]).check();
        await box(ids[1]).check();
        assert.equal(await box(ids[0]).isChecked(), false);
        assert.equal(await page.textContent("#achProgress"), "已完成 1 / "+goal);
        await page.selectOption("#achState","todo");
        assert.equal(await items.count(), count-ids.length);
        await page.reload();
        await page.click("[data-game="+game+"]");
        await open();
        assert(await box(ids[1]).isChecked());
        await page.click("[data-game=gi]");
      }
      await page.close();
    }
  } finally { await browser.close(); }
})();
