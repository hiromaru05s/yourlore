// Exercise the actual game routes at short heights. Requests stay in fixtures,
// including when this test points at the released assets.
import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';
import { fresh, apply } from '../client/dist/expedition/src/engine.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5291';
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({
  viewport: { width: 320, height: 568 },
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
});
const now = Date.now();
const user = {
  id: 'audit',
  display: 'シーカー',
  avatar: 'SEEKER_BLUE',
  credits: 120000,
  tutorialOffered: true,
  wins: 8,
  losses: 1,
  starterCards: { STARTER_TRASH: 8, STARTER_CHEST: 8 },
};
const daily = {
  day: '2026-12-21',
  slot: 0,
  revision: 0,
  rerollsLeft: 3,
  progress: 0,
  claimed: false,
  quest: { kind: 'heal', target: 40, reward: 300 },
};
const cards = ['GRAPE', 'HALF_ELF', 'STARTER_CHEST', 'STARTER_MANA', 'CASTLE'];
let expedition = null;
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('lore_lang', 'ja'));
await apiFixture(page, (r) => {
  switch (new URL(r.url).pathname) {
    case '/api/auth/me':
      return { user };
    case '/api/expedition/save':
      return expedition;
    case '/api/gifts':
      return { now, items: [], pendingCount: 0, pendingAmount: 0 };
    case '/api/social/profile':
      return { profile: { ...user, self: true, created_at: now } };
    case '/api/collection/season':
      return { xp: 300, activity: { days: 3, duels: 0, dailies: 0 }, taken: [], granted: [], credits: user.credits, orange: 0 };
    case '/api/collection':
      return {
        ...user,
        dailyShop: {
          cards,
          remaining: Object.fromEntries(cards.map((id) => [id, 2])),
          day: daily.day,
          serverNow: now,
          resetsAt: now + 86400000,
        },
      };
    case '/api/rewards/progression':
      return {
        credits: user.credits,
        ranked: 0,
        online: 0,
        bot: {},
        resetsAt: now + 86400000,
        dailies: [daily],
      };
    case '/api/rewards/tutorial':
      return { offered: true, keys: [] };
    default:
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
        seasons: [],
        decks: [],
      };
  }
});
const shell = page.frameLocator('#mode-client');
const open = async () => {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await shell.locator('[data-route=lore]').waitFor();
  await page.locator('.screen-loader').waitFor({ state: 'detached' });
};
const click = (s, root = page) => root.locator(s).first().click();
const size = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
};
const reachable = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  await locator.click({ trial: true, timeout: 5000 });
  assert(
    await locator.evaluate((e) => {
      const b = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    }),
    String(locator),
  );
};
const separated = async (selector) => {
  const list = page.locator(selector);
  await list.first().waitFor();
  const boxes = await list.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
  assert(boxes.length >= 2, selector);
  for (let i = 1; i < boxes.length; i++) assert(boxes[i].top >= boxes[i - 1].bottom - 0.5, selector);
};
try {
  await open();
  await click('[data-route=lore]', shell);
  await click('#openQuests');
  await click('[data-quest]:enabled');
  const modal = page.locator('.daily-replace-overlay');
  await modal.locator('[data-no]:focus').waitFor();
  await page.keyboard.press('Tab');
  assert(await modal.locator('[data-yes]:focus').count());
  await page.keyboard.press('Shift+Tab');
  assert(await modal.locator('[data-no]:focus').count());
  await page.keyboard.press('Escape');
  await click('#deck');
  await click('.deck-banner');
  for (const [w, h] of [
    [320, 568],
    [375, 667],
    [360, 740],
    [390, 844],
  ]) {
    await size(w, h);
    for (const control of ['#deckRename', '[data-setting=sleeve]', '[data-swatch=plain]', '#save'])
      await reachable(page.locator(control));
  }
  await click('#watchTab');
  await click('#watchNext');
  assert.match(await page.locator('#watchPage').innerText(), /^2\s*\//);
  await size(320, 568);
  await click('#watchPrev');
  assert.match(await page.locator('#watchPage').innerText(), /^1\s*\//);
  console.log('PASS quest keyboard, deck appearance and notification paging');
  await open();
  await click('[data-action=shop]', shell);
  await click('.tab[data-go=gacha]');
  await page.locator('[data-pull="1"]:enabled').waitFor();
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [844, 390],
  ]) {
    await size(w, h);
    if (w === 667 || w === 844) {
      assert(
        await page
          .locator('#shopGacha')
          .evaluate(
            (el) =>
              el.querySelector('.gacha-draw').getBoundingClientRect().bottom <=
              el.getBoundingClientRect().bottom + 0.5,
          ),
        'prices fit on first paint at ' + w,
      );
    }
    const links = await page
      .locator('.gacha-table-links button')
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().bottom));
    const drawTop = await page
      .locator('.gacha-draw')
      .first()
      .evaluate((item) => item.getBoundingClientRect().top);
    assert(Math.max(...links) <= drawTop + 0.5, 'links clear the draw actions at ' + w);
    for (const id of ['rates', 'items', 'history']) {
      await click('[data-info=' + id + ']');
      await page.locator('.gacha-dialog[open]').waitFor();
      await page.keyboard.press('Escape');
    }
    assert(
      await page.locator('.gacha-draw').evaluateAll((es) =>
        es.every((e) => {
          const b = e.getBoundingClientRect(),
            t = e.querySelector('small').getBoundingClientRect();
          return t.bottom <= b.bottom && t.right <= b.right;
        }),
      ),
      'draw price fits ' + w,
    );
  }
  await size(320, 568);
  for (const [category, button] of [
    ['starter', '[data-buy-starter]'],
    ['accessories', '[data-buy-frame]'],
  ]) {
    await click('[data-category=' + category + ']');
    await separated(button);
    await reachable(page.locator(button + ':enabled').first());
    await page.locator(button).last().scrollIntoViewIfNeeded();
    assert(
      await page
        .locator(button)
        .last()
        .evaluate((e) => e.getBoundingClientRect().bottom < innerHeight),
    );
  }
  console.log('PASS gacha links, currency, starter and frame purchase rows');
  expedition = apply(fresh(), 'START', {});
  await open();
  await click('[data-route=rebirth]', shell);
  const trip = shell.frameLocator('#slot iframe');
  await trip.locator('[data-act=resume]').waitFor();
  assert(await shell.locator('body.expedition #full').isHidden());
  assert(await shell.locator('#content').evaluate((el) => el.clientHeight === window.innerHeight));
  await reachable(shell.locator('#leave'));
  await click('[data-act=resume]', trip);
  for (const action of ['help', 'settings']) {
    await click('header [data-act=' + action + ']', trip);
    await click('[data-act=close]', trip);
  }
  assert(await trip.locator('header .header-hp').evaluate((e) => e.getBoundingClientRect().top >= 0));
  console.log('PASS integrated expedition header');
} finally {
  await browser.close();
}
