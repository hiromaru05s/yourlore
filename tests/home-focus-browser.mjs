import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';
import { profileSamples } from './fixtures/publicProfile.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5374';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await apiFixture(page, ({ url }) => profileSamples(url.replace('/api/', '/')));
    if (fallback) await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' && window !== window.top ? null : get.call(this, kind, ...args);
      };
    });
    await page.goto(origin + '/?from=home&lang=ja', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#nocturne-stage:not([hidden]):not([inert])');
    const home = page.frameLocator('#nocturne-home');
    const mode = i => home.locator('[data-a="play:' + i + '"]');
    const sky = home.locator('.home-sky canvas').first();
    await mode(0).waitFor();
    assert.equal(await sky.evaluate(el => el.hidden), fallback);
    // Read what the live renderer actually submitted. Do not advance its clock.
    const sample = () => sky.evaluate((el) => {
      if (el.hidden) {
        const photos = [...document.querySelectorAll('.sky-library img')];
        return { visible: photos.flatMap((img, i) => Number(img.style.opacity) > 0 ? [i] : []) };
      }
      const gl = el.getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM);
      const read = name => Array.from(gl.getUniform(program, gl.getUniformLocation(program, name)));
      const [prior, , next] = read('runs');
      const coverage = read('planes')[2];
      return { visible: coverage === 0 ? [prior] : coverage === 1 ? [next] : [prior, next],
        optics: read('optics'), gaze: read('gaze') };
    });
    await page.waitForTimeout(600);
    const before = await mode(0).boundingBox();
    await page.mouse.move(40, 50);
    await page.waitForTimeout(550);
    const left = await sample();
    await page.mouse.move(1370, 835);
    await page.waitForTimeout(550);
    const right = await sample();
    assert.deepEqual(before, await mode(0).boundingBox());
    if (!fallback) assert(left.gaze.every(x => x < 0) && right.gaze.every(x => x > 0));
    await mode(1).hover();
    const samples = [];
    for (let i = 0; i < 16; i++) {
      samples.push(await sample());
      await page.waitForTimeout(20);
    }
    assert(samples.every(s => s.visible.length === 1));
    if (!fallback) {
      assert(samples.some(s => s.optics[0] > .3 && s.optics[1] > .3));
      assert(samples.every((s, i) => !i || s.optics[2] >= samples[i - 1].optics[2]));
    }
    await page.waitForTimeout(500);
    assert.deepEqual((await sample()).visible, [1]);
    await home.locator('.mode-list').evaluate(list => {
      for (const i of [2, 1, 3, 4]) list.children[i].focus();
    });
    await page.waitForTimeout(590);
    const last = await sample();
    assert.deepEqual(last.visible, [4]);
    if (!fallback) assert.deepEqual(last.optics.slice(0, 2), [0, 0]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await mode(2).focus();
    await page.mouse.move(300, 410);
    await page.waitForTimeout(120);
    const reduced = await sample();
    assert.deepEqual(reduced.visible, [2]);
    if (!fallback) {
      assert.deepEqual(reduced.optics.slice(0, 2), [0, 0]);
      assert.deepEqual(reduced.gaze, [0, 0]);
    }
    assert.deepEqual(errors, []);
    console.log(fallback ? 'Fallback' : 'WebGL', 'focus, retarget, HUD and reduced motion OK');
    await page.close();
  }
} finally {
  await browser.close();
}
