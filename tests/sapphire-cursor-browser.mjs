import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/cursor-fixture', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
 <button>Action</button><button disabled>Blocked</button><dialog><button>Inside</button></dialog>
 <script type="module">import { installLoreCursor } from '/src/ui/loreCursor.ts'; window.dispose=installLoreCursor()</script>`,
    }),
  );
  await page.goto(origin + '/cursor-fixture');
  const press = page.locator('.lore-cursor-press'),
    dial = page.locator('.lore-cursor-dial'),
    burst = page.locator('.lore-cursor-burst');
  const cursor = (sel) => page.locator(sel).evaluate((el) => getComputedStyle(el).cursor);
  const pixels = (el) => el.evaluate((c) => c.toDataURL());
  const wait = (ms) => page.waitForTimeout(ms);
  await press.waitFor({ state: 'attached' });
  // Cover releases during the squeeze, after settling, and on a second click.
  const releases = await page.evaluate(async () => {
    const { CursorPress } = await import('/src/ui/cursorPress.ts');
    const hand = new CursorPress();
    const pose = (time) => {
      const { v, compression, active } = hand.sample(time);
      return { v, compression, active };
    };
    return [0, 25, 63, 110, 650].map((held) => {
      hand.cancel();
      hand.begin(0, 0, 0);
      const pressed = pose(held);
      hand.finish(held);
      const frames = Array.from({ length: 11 }, (_, i) => pose(held + i * 15.5));
      hand.begin(held + 62, 0, 0);
      return { pressed, frames, repeated: pose(held + 62) };
    });
  });
  for (const { pressed, frames, repeated } of releases) {
    assert.deepEqual(frames[0], pressed, 'release must start at the pressed size and shape');
    assert.deepEqual(repeated, frames[4], 'pressing again mid-return must preserve the current pose');
    assert.deepEqual(frames.at(-1), { v: 0, compression: 0, active: false });
    for (let i = 1; i < frames.length; i++) {
      assert.ok(frames[i].compression <= frames[i - 1].compression, 'release must not overshoot');
      assert.ok(frames[i].v <= frames[i - 1].v);
    }
    assert.ok(frames[1].v > pressed.v * 0.95);
    assert.ok(frames[9].v < pressed.v * 0.05);
  }
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.match(await cursor('body'), /normal\.svg/);
  assert.match(await cursor('button:enabled:visible'), /hover\.svg/);
  assert.match(await cursor('button:disabled'), /blocked\.svg/);
  await page.locator('button:disabled').hover();
  await page.mouse.down();
  await page.mouse.up();
  assert.equal(await burst.count(), 0);
  await page.mouse.move(370, 210);
  await page.mouse.down();
  await press.waitFor({ state: 'visible', timeout: 1000 });
  assert.equal(await cursor('body'), 'none');
  const pos = await burst.boundingBox();
  await page.mouse.move(495, 317);
  assert.deepEqual(await burst.boundingBox(), pos);
  assert.equal((await press.boundingBox()).x, 491);
  await wait(660);
  assert.equal(await burst.count(), 0);
  assert.ok(await press.isVisible());
  assert.equal(await page.evaluate(() => document.elementFromPoint(495, 317).tagName), 'HTML');
  await page.mouse.up();
  await press.waitFor({ state: 'hidden', timeout: 1000 });
  assert.match(await cursor('body'), /normal\.svg/);
  await page.evaluate(() => document.body.classList.add('game-loading'));
  await dial.waitFor({ state: 'visible', timeout: 1000 });
  assert.equal((await dial.boundingBox()).width, 56);
  await page.waitForFunction(() => document.querySelector('.lore-cursor-dial').width === 112, null, {
    timeout: 2000,
  });
  const start = await pixels(dial);
  await wait(175);
  assert.notEqual(start, await pixels(dial));
  await page.mouse.down();
  await page.mouse.up();
  assert.equal(await burst.count(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await wait(120);
  const reduced = await pixels(dial);
  await wait(170);
  assert.equal(reduced, await pixels(dial));
  // The still glint is the first frame. A quarter turn ends on that same silhouette.
  const glint = await dial.evaluate(async (canvas) => {
    const { createDialPainter } = await import('/src/ui/cursorDial.ts');
    const paint = createDialPainter();
    const sample = document.createElement('canvas');
    sample.width = sample.height = canvas.width;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    const frame = (ms) => {
      paint(ctx, ms);
      return sample.toDataURL();
    };
    const first = frame(0);
    const mid = sample.width / 2;
    const center = Array.from(ctx.getImageData(mid, mid, 1, 1).data);
    return { first, center, half: frame(790), repeat: frame(1580) };
  });
  assert.equal(reduced, glint.first);
  assert.deepEqual(glint.center, [232, 248, 255, 255]);
  assert.notEqual(glint.half, glint.first);
  assert.equal(glint.repeat, glint.first);
  await page.evaluate(() => document.body.classList.remove('game-loading'));
  await dial.waitFor({ state: 'hidden', timeout: 1000 });
  await page.mouse.down();
  assert.ok(await press.isVisible());
  await page.mouse.up();
  await press.waitFor({ state: 'hidden', timeout: 1000 });
  await page.evaluate(() => document.querySelector('dialog').showModal());
  await page.locator('dialog button').hover();
  await page.mouse.down();
  assert.ok(await press.isVisible());
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.ok(!(await press.isVisible()));
  await page.mouse.up();
  await page.evaluate(() => window.dispose());
  assert.equal(await page.locator('canvas').count(), 0);
  assert.deepEqual(errors, []);
  console.log('Sapphire cursor states and cleanup passed.');
} finally {
  await browser.close();
}
