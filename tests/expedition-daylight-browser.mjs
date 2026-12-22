// Exercise the real menu iframe. The local guest owns a disposable browser save.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const url = new URL('/expedition/client/?archive=local-guest-user', process.env.LORE_URL || 'http://127.0.0.1:5294');
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  await page.goto(url.href);
  const art = selector => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundImage);
  assert.match(await art('.rebirth .scenery'), /traveler-daylight\.webp/);
  assert.match(await art('.lore .scenery'), /dual-records\.png/);
  await page.locator('.ticket.rebirth').click();
  const frame = page.frameLocator('#slot iframe');
  const prepare = frame.locator('[data-act="prepare"]');
  await prepare.waitFor();
  const sizes = [[1440,815], [910,620], [844,390], [390,844], [320,640]];
  async function check(selector) {
    for (const [width,height] of sizes) {
      await page.setViewportSize({ width, height });
      const button = frame.locator(selector);
      // Hit-testing also accounts for the parent menu, irrespective of scale.
      await button.click({ trial: true });
      const box = await button.boundingBox();
      const leave = await page.locator('#leave').boundingBox();
      assert(leave.x + leave.width <= box.x || leave.y + leave.height <= box.y,
        selector + ' covered by mode exit at ' + width);
      if (process.env.CAPTURE) {
        await page.mouse.move(0,0);
        await page.waitForTimeout(220);
        await page.screenshot({ path: process.env.CAPTURE + '/' + width + '-' + selector.slice(1,-1).split('=')[0] + '.jpg' });
      }
    }
  }
  await check('[data-act=prepare]');
  await prepare.click();
  await frame.locator('#difficulty').waitFor();
  await check('[data-home]');
  await frame.locator('[data-next]').click();
  await check('[data-back]');
  await frame.locator('[data-back]').click();
  await frame.locator('[data-home]').click();
  await prepare.waitFor();
  assert.deepEqual(errors, []);
  console.log('Embedded mode picker, class selection and deck navigation passed at', sizes);
} finally {
  await browser.close();
}
