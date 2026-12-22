// Run against the built picker with LORE_TEST_ORIGIN and PLAYWRIGHT_MODULE.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5508';
const browser = await chromium.launch({channel: 'chrome'});
const page = await browser.newPage({viewport: {width: 1440, height: 900}, hasTouch: true, reducedMotion: 'no-preference'});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const feature = page.locator('.mode-feature');
const pause = page.locator('.feature-pause');
const active = i => page.locator('[data-slide="' + i + '"][aria-pressed=true]');
const visible = i => feature.evaluate((button, index) => {
  const slide = button.querySelectorAll('.feature-slide')[index];
  return !slide.hidden && button.getAttribute('aria-controls') === slide.dataset.dialog;
}, i);
try {
  await page.goto(origin + '/expedition/client/?design=4');
  await feature.waitFor();
  await page.evaluate(() => postMessage({type:'lore:account', user:{
    name:'Seeker', tag:'#04f4', level:5, progress:70, required:100, credits:1000, orange:0,
    avatar:'/art/seekers/daylight-v1/portrait.webp'
  }},location.origin));
  await page.locator('.feature-slide img').evaluateAll(images => Promise.all(images.map(i=>i.decode())));
  await page.mouse.move(0,0);
  await active(1).waitFor({timeout: 9000});
  await feature.evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished)));
  assert(await visible(1));
  await active(0).waitFor({timeout: 8500});
  await pause.tap();
  await page.waitForTimeout(6500);
  assert(await visible(0), 'paused banner changed');
  await pause.tap();
  await active(1).waitFor({timeout: 8500});
  await feature.press('ArrowLeft');
  await feature.press('Enter');
  await page.locator('#season-info[open] [data-close]').click();
  await page.emulateMedia({reducedMotion:'reduce'});
  await pause.waitFor({state:'hidden'});
  const client = await page.context().newCDPSession(page);
  const r = await feature.boundingBox();
  for (const [type, dx] of [['touchStart',135],['touchMove',75],['touchEnd',0]]) {
    await client.send('Input.dispatchTouchEvent', {type, touchPoints: dx ? [{x:r.x+dx,y:r.y+r.height/2}] : []});
  }
  assert(await visible(1), 'swipe should select the library');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await feature.tap();
  await page.locator('#library-info[open] [data-close]').click();
  await page.waitForTimeout(6500);
  assert(await visible(1), 'reduced motion should disable automatic rotation');
  for (const [width,height] of [[1440,900],[844,390],[390,844],[320,568]]) {
    await page.setViewportSize({width,height});
    const bounds = await page.locator('#selection').evaluate(el => {
      const {width:w,height:h} = el.getBoundingClientRect();
      const [a,b,c] = [...el.querySelectorAll('.ticket,.feature-rail')].map(x=>x.getBoundingClientRect());
      return Math.abs(c.height-h*(w/h<=.95 ? .15 : h<=530 ? .195 : .2025)) < 1 &&
        b.bottom <= c.top && Math.abs(a.height-b.height)<1 && a.height>c.height;
    });
    assert(bounds, 'unexpected banner layout at ' + width);
  }
  // Keep the longest localized titles clear of all three controls on the smallest viewport.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await pause.tap();
  for (const lang of ['ja','en','ko']) {
    await page.evaluate(lang => postMessage({type:'lore:language',lang}, location.origin), lang);
    await page.locator('html[lang=' + lang + ']').waitFor();
    for (const i of [0,1]) {
      await page.locator('[data-slide="' + i + '"]').tap();
      await feature.evaluate(el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished)));
      await page.evaluate(() => document.fonts.ready);
      const title = await feature.locator('.feature-name strong').nth(i).boundingBox();
      const controls = await page.locator('.feature-controls').boundingBox();
      assert(title.x + title.width <= controls.x, lang + ' title overlaps banner controls');
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS banner size, autoplay, loop, pause/resume, keyboard, dialogs, swipe, reduced motion');
} finally {
  await browser.close();
}
