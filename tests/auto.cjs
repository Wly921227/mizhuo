const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({channel:"chrome", headless:true});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.addInitScript(() => {
      window.testOnly = true;
      window.commands = [];
      window.webkit = {messageHandlers:{mizhuo:{postMessage(cmd) {
        commands.push(cmd);
        if (cmd === "init") window.receive(cmd, "", {resume:true,accountId:"123",startup:false});
      }}}};
    });
    await page.goto(require("node:url").pathToFileURL("web/index.html").href);
    await page.evaluate(()=>autoSign());
    assert.match(await page.textContent("output"),/今日签到待确认/);
    assert.equal(await page.locator("[data-act=sign].due").count(),1);
    await page.evaluate(()=>{document.querySelector("output").hidden=true;autoSign()});
    assert(await page.isHidden("output"));
    await page.click("[data-act=settings]");
    await page.check("#auto");
    await page.click("[data-act=save]");
    assert.deepEqual(await page.evaluate(() => commands), ["init", "auto"]);
    await page.evaluate(() => receive("auto", "未登录", null));
    const badge = page.locator("[data-act=sign].failed");
    assert.equal(await badge.count(), 1);
    await page.reload();
    await page.evaluate(() => autoSign());
    assert.deepEqual(await page.evaluate(() => commands), ["init"]);
    assert.equal(await badge.count(), 1);
    await page.click("[data-act=sign]");
    await page.evaluate(() => receive("status", "未签到", {complete:false}));
    assert.equal(await badge.count(), 1);
    await page.click("[data-native=sign]");
    await page.evaluate(() => receive("sign", "已签到", {complete:true}));
    assert.equal(await badge.count(), 0);
    assert.equal(await page.locator("[data-act=sign].due").count(),0);
    await page.evaluate(() => {save("day","yesterday");save("signedDay","yesterday");autoSign();autoSign()});
    assert.deepEqual(await page.evaluate(() => commands), ["init","status","sign","auto"]);
    await page.evaluate(() => receive("auto", "部分成功", {complete:false}));
    assert.equal(await badge.count(), 1);
  } finally { await browser.close(); }
})();
