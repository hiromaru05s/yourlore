import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';
import fs from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = process.env.LORE_TEST_OUTPUT || '/tmp/lore-coverage';
await fs.mkdir(out, { recursive: true });
const errors = [],
  passed = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({
  viewport: { width: 1360, height: 900 },
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
});
page.on('pageerror', (e) => errors.push(e.message));
const base = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5275';
const now = Date.now(),
  user = {
    id: 'coverage',
    display: 'シーカー',
    credits: 120000,
    exp: 470,
    wins: 8,
    losses: 1,
    starterCards: { STARTER_TRASH: 8, STARTER_CHEST: 8 },
  };
const gift = {
  title: 'お知らせ',
  body: '本文',
  amount: 100,
  createdAt: now - 3000,
  claimedAt: null,
  readAt: null,
};
let mail = 'normal',
  seen = false,
  conflict = true,
  drop = true,
  failHistory = true;
const purchases = new Map(),
  requests = [];
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('lore_lang', 'ja');
  localStorage.setItem('client-sound', 'no');
});
await apiFixture(page, (r) => {
  const p = new URL(r.url).pathname;
  if (p === '/api/auth/me') return { user };
  if (p === '/api/expedition/save') return null;
  if (p === '/api/social/profile')
    return {
      profile: {
        ...user,
        created_at: now,
        h2h: [{ oppId: 'other', oppName: '対戦相手', wins: 2, losses: 1, games: 3 }],
        self: !new URL(r.url).searchParams.has('id'),
        display: new URL(r.url).searchParams.get('id') === 'other' ? '対戦相手' : user.display,
        frames: ['frame:mirror-silver'],
        effects: ['effect:stardust-foil'],
        sleeves: ['astral'],
        furnitures: ['furniture:gacha-goldfault'],
      },
    };
  if (p === '/api/gifts') {
    if (mail === 'fail') throw Error('Offline');
    return {
      items:
        mail === 'empty'
          ? []
          : [
              { ...gift, id: 'new', readAt: seen ? now : null, expiresAt: now + 86400000 },
              { ...gift, id: 'expired', expiresAt: now - 1000 },
            ],
      now,
      pendingCount: mail === 'empty' ? 0 : 1,
      pendingAmount: mail === 'empty' ? 0 : 100,
    };
  }
  if (p.startsWith('/api/gifts/')) {
    seen = true;
    return { ok: true };
  }
  if (p === '/api/deck') {
    if (conflict) return { conflict: true };
    user.decks = r.body.decks;
    return { ok: true, ...user, deck: user.decks.list[0].cards };
  }
  if (p === '/api/collection/season') return { xp: 300, activity: { days: 3, duels: 0, dailies: 0 }, taken: [], granted: [], credits: user.credits, orange: 0 };
  if (p === '/api/collection')
    return {
      credits: user.credits,
      starterCards: user.starterCards,
      dailyShop: {
        cards: ['STARTER_CHEST'],
        remaining: { STARTER_CHEST: 1 },
        resetsAt: now + 86400000,
        serverNow: now,
      },
    };
  if (p === '/api/collection/draw') {
    const { requestId, count } = r.body;
    requests.push(requestId);
    if (!purchases.has(requestId)) {
      const rewards = Array.from({ length: count }, () => ({ id: 'STARTER_CHEST', refund: 50, owned: 8 }));
      purchases.set(requestId, {
        requestId,
        kind: 'draw',
        cost: 100 * count,
        refund: 50 * count,
        createdAt: now,
        rewards,
      });
      user.credits -= 50 * count;
    }
    if (drop) {
      drop = false;
      return { ok: true };
    }
    return { credits: user.credits, starterCards: user.starterCards, receipt: purchases.get(requestId) };
  }
  if (p === '/api/collection/history' && failHistory) {
    failHistory = false;
    throw Error('History offline');
  }
  if (p === '/api/collection/history') return { receipts: [...purchases.values()] };
  if (p === '/api/rewards/tutorial') return { offered: true, keys: [] };
  if (p === '/api/rewards/progression')
    return { credits: user.credits, ranked: 0, online: 0, bot: {}, resetsAt: now + 86400000, dailies: [] };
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
});
// Preserve real HTTP conflict handling without a network request.
await page.addInitScript(() => {
  const fetch = window.fetch;
  window.fetch = async (...args) => {
    const res = await fetch(...args);
    if (String(args[0]).endsWith('/api/deck') && (await res.clone().json()).conflict)
      return new Response('{"error":"deck conflict"}', {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      });
    return res;
  };
});
page.setDefaultTimeout(15000);
const f = page.frameLocator('#mode-client'),
  click = async (s, root = page) => root.locator(s).first().click(),
  shell = (s) => click(s, f),
  nav = (n) => click('[data-nav=' + n + ']');
const capture = async (n) => {
  await page.screenshot({ path: out + '/' + n + '.png' });
  passed.push(n);
  console.log('PASS', n);
};
const check = async (name, run) => {
  if (process.env.ONLY && !process.env.ONLY.includes(name)) return;
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await f.locator('[data-route=lore]').waitFor({ timeout: 45000 });
    await page.locator('.screen-loader').waitFor({ state: 'detached', timeout: 45000 });
    await run();
  } catch (e) {
    console.log(name, String(e).slice(0, 500));
    errors.push(name + ' ' + String(e));
    await page.screenshot({ path: out + '/' + name + '-failure.png' });
  }
};
const enter = async () => {
  await shell('[data-route=lore]');
  await page.locator('body.integrated #ranked').waitFor();
};
try {
  await check('mail', async () => {
    await shell('[data-multi=mail]');
    await click('[data-letter=new]');
    await page.locator('[data-tab=history]').click();
    await page.locator('[data-letter=expired]').waitFor();
    assert.match(await page.locator('.gift-inbox').innerText(), /期限切れ/);
    assert(seen);
    await capture('mail-expired');
    await page.keyboard.press('Escape');
    await f.locator('[data-multi=mail]:focus').waitFor();
    mail = 'fail';
    await shell('[data-multi=mail]');
    await click('[data-reload]');
    await page.locator('.gift-error').waitFor();
    await capture('mail-offline');
    mail = 'empty';
    await click('[data-reload]');
    await page.locator('.gift-empty').waitFor();
    await capture('mail-empty');
  });
  await check('settings', async () => {
    await shell('[data-action=settings]');
    assert(!(await f.locator('#motion').isChecked()));
    assert(!(await f.locator('#sound').isChecked()));
    await shell('#sound');
    assert.equal(await page.evaluate(() => localStorage.getItem('client-sound')), 'yes');
    await shell('#sound');
    await shell('[data-multi=settings]');
    for (const lang of ['en', 'ko', 'ja']) {
      await page.locator('#langSel').selectOption(lang);
      await f.locator('html[lang=' + lang + ']').waitFor();
      await shell('[data-action=settings]');
      assert.equal(
        await f.locator('#pref-title').innerText(),
        { en: 'Client settings', ko: '클라이언트 설정', ja: 'クライアント設定' }[lang],
      );
      await capture('settings-' + lang);
      await shell('#prefs [data-close]');
    }
  });
  await check('profile', async () => {
    await enter();
    await shell('.profile');
    await click('#renameBtn');
    await page.keyboard.press('Escape');
    await page.locator('#renameBtn:focus').waitFor();
    await click('[data-tab=h2h]');
    const row = page.locator('button.h2h-row').first();
    assert.equal(await row.evaluate((b) => getComputedStyle(b).borderImageSource), 'none');
    await capture('profile-record');
    await row.press('Enter');
    await page.locator('#pfName').filter({ hasText: '対戦相手' }).waitFor();
    await capture('opponent');
  });
  await check('deck', async () => {
    await enter();
    await click('#deck');
    await click('.deck-banner');
    await page.locator('#save').waitFor();
    for (const width of [1360, 1024, 850, 768, 600, 430, 390, 375, 360, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(250);
      assert(
        await page.locator('#save').evaluate((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.height >= 48 &&
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b
          );
        }),
        String(width),
      );
      if ([1360, 390, 320].includes(width)) await capture('deck-' + width);
    }
    await page.setViewportSize({ width: 1360, height: 900 });
    await click('#deckRepresentative');
    await click('.picker-grid .card');
    await click('#deckRename');
    await page.fill('#deckNameInput', '青の旅');
    await page.locator('#deckNameInput').press('Enter');
    await page.locator('#deckNameInput').waitFor({ state: 'detached' });
    for (const kind of ['sleeve', 'furniture', 'effect', 'frame']) {
      await click('[data-setting=' + kind + ']');
      const group = page.locator('[data-cosmetic-kind=' + kind + ']');
      await group.first().waitFor();
      assert((await group.count()) > 1);
      await click('[data-cosmetic-kind=' + kind + ']:enabled:not([data-cosmetic-id=default])');
      assert.equal(await page.locator('[data-cosmetic-kind=' + kind + '][aria-pressed=true]').count(), 1);
      await capture('try-' + kind);
    }
    assert((await page.locator('[data-cosmetic-kind=frame]:disabled').count()) > 0);
    await click('#save');
    await page.waitForFunction(() => document.querySelector('#deckMsg').textContent.includes('競合'));
    await capture('deck-conflict');
    await nav('single');
    await page.locator('.modal').waitFor();
    await capture('deck-unsaved');
    await page.keyboard.press('Escape');
    conflict = false;
    await click('#save');
    await page.waitForFunction(() => document.querySelector('#deckMsg').textContent.includes('保存完了'));
    assert.equal(user.decks.list[0].name, '青の旅');
    await capture('deck-saved');
  });
  await check('cards', async () => {
    await enter();
    await nav('cards');
    await click('.card-hub-tile');
    await page.fill('#search', '孤独な狼');
    const wolf = page.locator('#grid [data-card-id=TSO2]').first();
    await page.waitForFunction(
      () =>
        document.querySelectorAll('#grid .card').length === 1 &&
        !document.querySelector('#grid .card')?.closest('[inert]'),
    );
    await wolf.focus();
    await page.waitForTimeout(350);
    await wolf.press('Enter');
    const heading = await page.locator('.inspect-heading h1').innerText();
    const term = page.locator('#zoomOverlay .card-key-label[aria-controls]').first();
    await term.hover();
    await page.locator('.psv-item.hl').first().waitFor();
    await term.click();
    await page.locator('.psv-item:focus').waitFor();
    await capture('card-terms');
    await click('.inspect-return-rules');
    await page.locator('.ztc-grid .card').first().press('Enter');
    await click('.inspect-back');
    assert.equal(await page.locator('.inspect-heading h1').innerText(), heading);
    await page.keyboard.press('Escape');
    await page.locator('#zoomOverlay').waitFor({ state: 'detached' });
    await page.locator('#typeRow button').first().press('ArrowRight');
    assert(
      await page
        .locator('#typeRow button')
        .nth(1)
        .evaluate((b) => b === document.activeElement),
    );
    await capture('card-back');
  });
  await check('shop', async () => {
    await shell('[data-action=shop]');
    await click('.tab[data-go=gacha]');
    await click('[data-pull="1"]');
    await page.locator('#collectionRetry:visible').waitFor();
    await capture('draw-dropped');
    await click('.gacha-dialog [data-close]');
    await click('#collectionRetry');
    await page.locator('#collectionRecovery').waitFor({ state: 'hidden' });
    assert.equal(requests.length, 2);
    assert.equal(requests[0], requests[1]);
    assert.equal(purchases.size, 1);
    await click('[data-pull="1"]');
    await click('[data-redraw]');
    await click('[data-redraw-no]');
    assert.equal(purchases.size, 2);
    await click('[data-redraw]');
    const previous = await page.locator('[data-receipt]').first().getAttribute('data-receipt');
    await click('[data-redraw-yes]');
    await page.waitForFunction((id) => {
      const result = document.querySelector('[data-receipt]');
      return result && result.dataset.receipt !== id;
    }, previous);
    await page.locator('[data-redraw]').waitFor();
    assert.equal(purchases.size, 3);
    await capture('draw-again');
    await click('.gacha-dialog [data-close]');
    await click('[data-info=history]');
    await page.locator('.gacha-dialog [role=alert]').waitFor();
    await click('.gacha-dialog-body button');
    await page.locator('[data-receipt]').first().waitFor();
    assert.equal(await page.locator('[data-receipt]').count(), 3);
    for (const selector of ['.reward-results-summary strong', '.reward-tile > small', '.reward-tile-kind']) {
      const rgb = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).color);
      assert(['rgb(19, 56, 108)', 'rgb(69, 95, 128)'].includes(rgb), selector + ' on paper');
    }
    await capture('draw-history');
    await click('.gacha-dialog header [data-close]');
    await page.locator('.gacha-dialog').waitFor({ state: 'detached' });
  });
  await fs.writeFile(out + '/report.json', JSON.stringify({ base, passed, errors }, null, 2));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
