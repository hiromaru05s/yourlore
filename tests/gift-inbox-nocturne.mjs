import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:56476';
const out = process.env.LORE_TEST_OUT || '/tmp/lore-inbox-ice';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ reducedMotion: 'reduce', timezoneId: 'America/New_York' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(12000);
const now = Date.parse('2026-12-27T17:00:00+09:00');
const items = Array.from({ length: 12 }, (_, i) => ({
  id: 'day-' + i,
  kind: 'daily-login',
  day: '2026-12-' + (27 - i),
  title: '',
  body: '',
  createdAt: now - (17 + i * 24) * 3600000,
  expiresAt: 253402300799999,
  amount: 10000,
  claimedAt: null,
  readAt: i < 2 ? null : now,
}));
Object.assign(items[2], {
  kind: null,
  day: null,
  title: 'メンテナンス延長のお詫び',
  createdAt: Date.parse('2026-12-25T19:05:00+09:00'),
  body: 'ご協力ありがとうございました。',
  amount: 500,
  expiresAt: now + 86400000,
});
Object.assign(items[7], {
  kind: null,
  day: null,
  title: 'お知らせ'.repeat(20),
  body: '本文です。\n'.repeat(25),
});
const user = { id: 'mail-qa', display: 'シーカー', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE' };
let fail = false;
await page.addInitScript(() => {
  if (!localStorage.getItem('lore_lang')) localStorage.setItem('lore_lang', 'en');
});
await apiFixture(page, ({ url, body }) => {
  const p = new URL(url).pathname;
  if (p === '/api/auth/me') return { user };
  if (p === '/api/expedition/save') return null;
  if (p === '/api/rank/me') return { rating: { season: '2026-12', tier: 'iron', mmr: 1000, rank: 1 } };
  if (p === '/api/rewards/tutorial') return { offered: true, keys: [] };
  const pending = items.filter((x) => !x.claimedAt);
  if (p === '/api/gifts') {
    if (fail) throw Error('Offline fixture');
    return {
      now,
      items,
      pendingCount: pending.length,
      unreadCount: pending.filter((x) => !x.readAt).length,
      pendingAmount: pending.reduce((n, x) => n + x.amount, 0),
      resetsAt: now + 7 * 3600000,
    };
  }
  if (p === '/api/gifts/read') {
    items.find((x) => x.id === body.id).readAt = now;
    return { ok: true };
  }
  if (p === '/api/gifts/claim') {
    const rows = pending.filter((x) => body.all || x.id === body.id);
    const amount = rows.reduce((n, x) => n + x.amount, 0);
    rows.forEach((x) => (x.claimedAt = now));
    user.credits += amount;
    return { count: rows.length, credits: user.credits, amount };
  }
  return {
    ok: true,
    country: 'JP',
    items: [],
    entries: [],
    friends: [],
    incoming: [],
    outgoing: [],
    challenges: [],
    keys: [],
    bot: {},
  };
});
async function open(lang) {
  if (page.url() !== 'about:blank') {
    await page.evaluate((l) => localStorage.setItem('lore_lang', l), lang);
    await page.reload();
  } else await page.goto(origin);
  await page.locator('.rift-start').click({timeout:45000});
  await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor({ timeout: 45000 });
  const home = page.frameLocator('#nocturne-home');
  await home.locator('[data-a="play:2"]').hover();
  // Exercise the standalone glass dialog. The embedded HOME surface is covered by nocturne5-live.
  await page.locator('#homeGifts').evaluate(button => button.click());
  await page.waitForSelector('[data-letter]');
  await page.evaluate(() => document.fonts.ready);
}
const sizes = [
  [1280, 800],
  [947, 699],
  [844, 390],
  [667, 375],
  [390, 844],
  [320, 568],
];
const initial = new Map();
const rect = () => page.locator('.gift-inbox').boundingBox();
async function checkFrame(state) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    assert.deepEqual(await rect(), initial.get(width), state + ' at ' + width);
    assert(await page.locator('.gift-inbox').evaluate(el =>
      el.scrollHeight === el.clientHeight && el.scrollWidth === el.clientWidth), state + ' overflow at ' + width);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}
try {
  for (const lang of ['en', 'ko', 'ja']) {
    await open(lang);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(200);
      await page.screenshot({ path: out + '/' + lang + '-' + width + '.png' });
      const geometry = await page.locator('.gift-inbox').evaluate((dialog) => {
        const list = dialog.querySelector('.gift-list').getBoundingClientRect();
        const rect = dialog.getBoundingClientRect();
        const rows = [...dialog.querySelectorAll('[data-letter]')].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= list.top - 1 && r.bottom <= Math.min(list.bottom, rect.bottom) + 1;
        });
        const overflow = [
          dialog,
          ...dialog.querySelectorAll(
            '.gift-heading,.gift-content,.gift-detail,.gift-reward,.gift-footer,small,button',
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.className || el.tagName);
        const text = dialog.querySelector('.gift-text');
        return {
          visible: rows.length,
          overflow,
          extraText: text.scrollHeight - text.clientHeight,
          scroll: dialog.scrollHeight - dialog.clientHeight,
          blur: getComputedStyle(dialog).backdropFilter,
        };
      });
      const buttons = page.locator('.gift-heading .lds-icon-button');
      assert.equal(await buttons.count(), 2);
      assert(await buttons.evaluateAll((nodes, size) => nodes.every(b =>
        b.offsetWidth === size && b.offsetHeight === size && b.getAttribute('aria-label') &&
        b.querySelector('svg').getBoundingClientRect().width === size &&
        getComputedStyle(b).backgroundImage === 'none'), width <= 620 ? 32 : 36));
      if (lang === 'ja') initial.set(width, await rect());
      console.log(lang, width, geometry);
      assert.equal(geometry.visible, 5);
      assert.equal(geometry.scroll, 0);
      if (lang === 'ja') assert.equal(geometry.extraText, 0);
      assert.deepEqual(geometry.overflow, []);
      assert.match(geometry.blur, /blur\(5px\)/);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    assert.equal(await page.evaluate(() => localStorage.getItem('lore_lang')), lang);
    if (lang !== 'ja') await page.keyboard.press('Escape');
  }
  const get = (selector) => page.locator('.gift-inbox ' + selector);
  assert.match(await get('.gift-list time').first().textContent(), /12月27日\s+0+:00/);
  assert.match(await get('[data-letter=day-2] time').textContent(), /12月25日\s+19:05/);
  assert.doesNotMatch(await get('.gift-list').innerText(), /DEC|NEW|2026-/i);
  assert.equal(await get('.gift-unread').count(), 2);
  const checkSelection = async (id) => {
    assert.equal(await get('[data-letter][aria-pressed=true]').getAttribute('data-letter'), id);
    const layers = await get('.gift-detail, [data-letter]').evaluateAll((nodes) =>
      nodes.map((el) => {
        const style = getComputedStyle(el);
        return {
          selected: el.matches('[aria-pressed=true]'),
          color: style.backgroundColor,
          surface: style.backgroundImage,
        };
      }),
    );
    for (const layer of layers) {
      assert.equal(layer.color, 'rgba(0, 0, 0, 0)');
      if (layer.selected) assert.match(layer.surface, /linear-gradient/);
      else assert.equal(layer.surface, 'none');
    }
  };
  await checkSelection('day-0');
  await get('[data-letter=day-1]').click();
  await page.waitForFunction(() => document.querySelectorAll('.gift-unread').length === 1);
  await checkSelection('day-1');
  await get('[data-letter=day-7]').click();
  await page.waitForFunction(
    () =>
      document.querySelector('.gift-text').scrollHeight > document.querySelector('.gift-text').clientHeight,
  );
  await get('[data-reload]').click();
  await page.waitForTimeout(250);
  assert(await get('.gift-list').evaluate((el) => el.scrollTop > 0));
  await get('[data-claim]').click();
  await get('[data-letter=day-7]').waitFor({ state: 'detached' });
  assert.equal(user.credits, 11200);
  await checkFrame('individual claim');
  await get('[data-all]').click();
  await get('.gift-empty').waitFor();
  assert.equal(user.credits, 111700);
  await checkFrame('bulk claim and empty inbox');
  await get('[data-tab=history]').click();
  assert.equal(await get('[data-letter]').count(), 12);
  assert(await get('[data-claim]').isDisabled());
  await checkFrame('history');
  fail = true;
  await get('[data-reload]').click();
  await get('.gift-error').waitFor();
  await checkFrame('reload error');
  fail = false;
  await get('[data-reload]').click();
  await get('.gift-error').waitFor({ state: 'detached' });
  // Move through the five-row boundary and claim the last gift individually.
  for (const item of items.slice(0, 5)) item.claimedAt = null;
  await get('[data-tab=pending]').click();
  await get('[data-reload]').click();
  await get('[data-letter=day-4]').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const claimBox = await get('[data-claim]').boundingBox();
  for (let i = 0; i < 5; i++) {
    await get('[data-claim]').click();
    await get('[data-letter=day-' + i + ']').waitFor({ state: 'detached' });
    assert.deepEqual(await rect(), initial.get(390));
    if (i < 4) assert.deepEqual(await get('[data-claim]').boundingBox(), claimBox);
  }
  await get('.gift-empty').waitFor();
  await checkFrame('last individual claim');
  await get('[data-close]').click();
  assert.equal(await page.locator('.gift-inbox').count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS Nocturne mail, dates, reading, individual and bulk claims, history, failure and retry');
} finally {
  await browser.close();
}
