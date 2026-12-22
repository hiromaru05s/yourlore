// Disposable progress only. No shared save requests leave the browser.
import assert from 'node:assert/strict';
import { fresh, apply } from '../client/dist/expedition/src/engine.mjs';
import { CARDS, RELICS } from '../client/dist/expedition/src/catalog.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const url = new URL('/expedition/?archive=packing-check', process.env.LORE_URL || 'http://127.0.0.1:8433');
try {
  for (const [width, height] of [
    [320, 640],
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const touch = width < 1000;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, serviceWorkers: 'block' });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    let save = fresh(),
      writes = 0;
    if (width !== 320)
      Object.assign(save.profile, {
        cards: CARDS.slice(0, 42)
          .map((c) => c.id)
          .concat(save.profile.cards, 'fireball'),
        relics: RELICS.slice(0, 15).map((r) => r.id),
        unlocks: ['slot7', 'slot8', 'relic2'],
        recentCards: ['fireball'],
        recentRelics: ['compass'],
      });
    if (width === 320) {
      save = apply(apply(save, 'START'), 'MOVE', {id: '1:2'});
      save.profile.lastOrigin = save.run.origin = 'mage';
      save.profile.lastLoadout = ['attune', 'scout', 'arrow', 'fireball', 'flow', 'mage'];
      save.profile.unlocks = ['mage-skill-meteor', 'mage-slot7'];
    }
    await page.route('**/api/expedition/save', async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: save });
      const body = route.request().postDataJSON();
      assert.equal(body.previousRevision, save.revision);
      save = body.save;
      writes++;
      await route.fulfill({ json: { revision: save.revision } });
    });
    const shot = async (key) => {
      if (!process.env.PACK_SHOTS) return;
      await page.mouse.move(2, 2);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(350);
      await page.screenshot({
        path: process.env.PACK_SHOTS + '/' + width + '-' + key + '.jpg',
        type: 'jpeg',
        quality: 93,
      });
    };
    const el = (s) => page.locator(s).first();
    const click = (s) => (touch ? el(s).tap() : el(s).click());
    const cdp = await page.context().newCDPSession(page);
    const drag = async (a, b) => {
      const center = async (s) => {
        const r = await el(s).boundingBox();
        assert(r, s);
        return [r.x + r.width / 2, r.y + r.height / 2];
      };
      const [x, y] = await center(a),
        [u, v] = await center(b);
      if (touch) {
        const send = (type, x, y) =>
          cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        await send('touchStart', x, y);
        for (let j = 1; j <= 4; j++) await send('touchMove', x + ((u - x) * j) / 4, y + ((v - y) * j) / 4);
        await send('touchEnd');
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(u, v, { steps: 6 });
        await page.mouse.up();
      }
      await page.waitForTimeout(80);
    };
    await page.goto(url.href);
    if (width === 320) {
      const resume = el('[data-act=resume]');
      assert(await resume.isDisabled());
      assert.match(await resume.innerText(), /ロック/);
      await shot('locked-save');
    }
    await click('[data-act=prepare]');
    await el('#difficulty').waitFor();
    await page.waitForFunction(() => !window.expeditionStatus.busy);
    await shot('choose');
    assert.equal(await el('.title h1').textContent(), 'クラスを選ぶ');
    assert.deepEqual(await page.locator('[data-race]').allInnerTexts(), [
      '人間',
      'エルフ',
      '魔法使い',
      'ゴブリン',
      '魔族',
    ]);
    const positions = await page
      .locator('[data-race]')
      .evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
    assert.equal(new Set(positions.map((r) => r.left)).size, 1);
    assert(positions.every((r,i)=>!i || positions[i-1].bottom < r.top));
    assert.equal(await page.locator('[data-art]').count(),4);
    const difficulty = el('#difficulty');
    await click('#difficulty');
    await shot('difficulty');
    assert.equal(await difficulty.getAttribute('aria-expanded'), 'true');
    assert.equal(await el('#levels [aria-selected=true]').getAttribute('data-level'), 'normal');
    assert.deepEqual(
      await page.locator('#levels [role=option]').evaluateAll((rows) =>
        rows.map((row) => row.innerText.replace(/\s+/g, ''))
      ),
      ['やさしい得点100%', 'ふつう得点150%', 'むずかしい得点200%']
    );
    const menu = await el('#levels').boundingBox();
    assert(menu.y >= 0 && menu.x >= 0 && menu.x + menu.width <= width);
    assert(menu.y + menu.height <= (await difficulty.boundingBox()).y);
    await page.keyboard.press('End');
    assert.equal(await difficulty.getAttribute('aria-activedescendant'), 'level-hard');
    await page.keyboard.press('Escape');
    assert.equal(await difficulty.getAttribute('aria-expanded'), 'false');
    assert.equal(await difficulty.getAttribute('value'), 'normal');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    assert.equal(await difficulty.getAttribute('value'), 'easy');
    assert.equal(await el('.difficulty h3').innerText(), '難易度');
    await click('#difficulty');
    if (touch) await page.touchscreen.tap(4, 4);
    else await page.mouse.click(4, 4);
    assert.equal(await difficulty.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('[data-race]:disabled > svg').count(), 4);
    await el('[data-race="0"]').focus();
    for (const key of ['ArrowDown', 'End', 'ArrowLeft']) await page.keyboard.press(key);
    for (const item of await page.locator('[data-race]:disabled').all()) {
      const box = await item.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      assert.equal(await el('[data-race="0"]').getAttribute('aria-pressed'), 'true');
      assert.match(await el('.talents h3').innerText(), /人間/);
    }
    assert.equal(await difficulty.getAttribute('value'), 'easy');
    await click('#difficulty');
    await click('#level-hard');
    assert.equal(await difficulty.getAttribute('value'), 'hard');
    assert.equal(await el('.difficulty h3').innerText(), '難易度');
    assert(await difficulty.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth));
    await click('[data-next]');
    await el('.load.cards .card--silver').waitFor();
    await shot('deck');
    if (width !== 320) {
      await drag('[data-own][data-key=fireball]', '.load.cards [data-index="7"]');
      assert.equal(await el('.load.cards [data-used="7"]').getAttribute('data-key'), 'fireball');
      await drag('.load.cards [data-used="7"]', '.load.cards [data-index="1"]');
      assert.equal(await el('.load.cards [data-used="1"]').getAttribute('data-key'), 'fireball');
      await click('[data-undo]');
      await click('button[data-tab=relics]');
      await drag('[data-own][data-key=compass]', '.load.relics [data-index="1"]');
      await shot('relics');
      assert.equal(await el('.load.relics [data-used="1"]').getAttribute('data-key'), 'compass');
    }
    assert.equal(writes, 0);
    await click('[data-start]');
    if (width === 320) {
      await el('.restart-check').waitFor();
      await click('.restart-check [data-act=close]');
      assert.equal(writes, 0);
      await click('[data-start]');
      await click('[data-act=confirm-start]');
    }
    await el('.road-table').waitFor();
    assert.equal(writes, 1);
    const r = save.run;
    assert.deepEqual([r.origin, r.difficulty, r.hp, r.gold, r.elements.white], ['human', 'hard', 35, 100, 3]);
    assert.equal(r.deck.length, width === 320 ? 6 : 7);
    assert.deepEqual(r.relics, width === 320 ? [] : ['compass']);
    if (!touch) {
      save.run.wins = 3;
      await page.reload();
      await click('[data-act=prepare]');
      await el('#difficulty').waitFor();
      assert.equal(await difficulty.getAttribute('value'), 'hard');
      await click('[data-next]');
      await click('[data-start]');
      await el('.restart-check').waitFor();
      await click('.restart-check [data-act=close]');
      assert.equal(writes, 1);
      await click('[data-back]');
      await click('[data-home]');
      await click('[data-act=resume]');
      await el('.road-table').waitFor();
      assert.equal(writes, 1);
      await page.reload();
      await click('[data-act=settings]');
      await click('[data-act=retreat]');
      await click('[data-act=confirm-retreat]');
      await el('.result-stats').waitFor();
      assert.equal(save.profile.points, 30);
      assert.match(await el('.result-stats').innerText(), /200%/);
      await click('[data-act=return]');
      await el('[data-act=prepare]').waitFor();
      assert.equal(save.profile.total, 30);
      assert.equal(save.profile.runs, 1);
    }
    assert.deepEqual(errors, []);
    console.log(url.host, width, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
