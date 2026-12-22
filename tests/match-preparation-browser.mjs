import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5508';
const out = process.env.LORE_TEST_OUT || '/tmp/match-flow-qa';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  }),
  page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const presets = [
  {
    name: '白銀の城塞',
    cards: ['CASTLE', 'TRUMPET', 'GUILD_HALL', 'FORESIGHT', 'STARTER_CHEST', 'CASTLE', 'AMBUSH', 'FOCUS'],
  },
  {
    name: '精霊の森',
    background: 'sage',
    cards: [
      'ELF_HAVEN',
      'HALF_ELF',
      'ANCIENT_CIV',
      'RUST_SHROOM',
      'TRIBE_PACT',
      'ELF_HAVEN',
      'STARTER_CHEST',
      'REFRESH_HAND',
    ],
  },
  {
    name: '紅蓮の契約',
    background: 'rose',
    cards: ['FLAME', 'BLOOD_RITE', 'GHOST', 'AMBUSH', 'FLAME', 'DUNGEON_FLOOR', 'FATE_WHEEL', 'CASINO'],
  },
];
const decks = {
  sel: 0,
  list: Array.from({ length: 9 }, (_, i) => ({
    ...presets[i % 3],
    ...(i > 2 ? { name: 'デッキ ' + (i + 1) } : {}),
  })),
};
const rival = { id: 'test-abcd', display: 'リリィ', online: true, state: 'menu' };
const sent = [],
  cancelled = [],
  queues = [],
  responses = [];
let incoming = [];
await page.addInitScript(() => localStorage.setItem('lore_lang', 'ja'));
await page.routeWebSocket('**/ws/**', (ws) => {
  queues.push(ws.url());
  ws.onMessage((data) => {
    if (JSON.parse(data).type === 'queue') ws.send(JSON.stringify({ type: 'queued' }));
  });
});
await apiFixture(page, (r) => {
  const p = new URL(r.url).pathname;
  if (p === '/api/expedition/save') return null;
  if (p === '/api/auth/me')
    return {
      user: { id: 'test-1134', display: 'シーカー', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE', decks },
    };
  if (p === '/api/social/friends')
    return {
      friends: [rival, { ...rival, id: 'test-0234', display: '空', online: false }],
      incoming: [],
      outgoing: [],
      challenges: incoming,
    };
  if (p === '/api/rank/me')
    return { rating: { season: '2026-12', mmr: 1208, rank: 56, tier: 'gold', wins: 1, losses: 0 } };
  if (p === '/api/deck') {
    decks.sel = r.body.selectSlot;
    return { decks, deck: decks.list[decks.sel].cards };
  }
  if (p === '/api/social/challenge/lookup') return { player: r.body.query === '#abcd' ? rival : null };
  if (p === '/api/social/challenge') {
    sent.push(r.body);
    return { id: 'test' + sent.length };
  }
  if (p === '/api/social/challenge/respond') {
    responses.push(r.body);
    incoming = [];
    return { ok: true };
  }
  if (p === '/api/social/challenge/poll') return { status: 'pending' };
  if (p === '/api/social/challenge/cancel') cancelled.push(r.body.id);
  if (p === '/api/rewards/tutorial') return { offered: true, keys: [] };
  if (p === '/api/collection/season') return { xp: 160, taken: [0] };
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
    dailies: [],
  };
});
const q = (s) => page.locator(s),
  click = (s) => q(s).click(),
  shot = async (name) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: out + '/' + name + '.jpg', quality: 85 });
    console.log(name);
  };
const resize = (width, height) => page.setViewportSize({ width, height });
page.setDefaultTimeout(12000);
try {
  await resize(1280, 800);
  await page.goto(origin, { timeout: 90000 });
  await page.frameLocator('#mode-client').locator('[data-route=lore]').click({ timeout: 90000 });
  await page
    .frameLocator('#mode-client')
    .locator('body[data-page=lore]:not([data-split])')
    .waitFor({ timeout: 90000 });
  await q('body.integrated #ranked').waitFor({ timeout: 90000 });
  await shot('home');
  await click('.home-news [data-slide]:nth-child(2)');
  await click('#homeNews');
  await click('#closeQuests');
  await click('.home-news [data-slide]:first-child');
  await click('#homeNews');
  await click('#closePass');
  for (const mode of ['ranked', 'online']) {
    const count = queues.length;
    await click('#' + mode);
    await q('#matchPrep').waitFor();
    if (mode === 'ranked') {
      await q('.gauge').waitFor();
      assert.match(await q('.target').innerText(), /あと 42 MMR/);
      assert.equal(await q('.gauge').getAttribute('aria-valuenow'), '1208');
    }
    assert.equal(await q('.deckFaces .card').count(), 9);
    assert.equal(await q('[data-pick][aria-pressed=true]').getAttribute('data-pick'), String(decks.sel));
    for (const [width, height] of [
      [1280, 800],
      [844, 390],
      [320, 568],
      [390, 844],
    ]) {
      await resize(width, height);
      await shot(mode + width);
      for (const selector of ['#matchPrep [data-start]', '.deckFaces .card:last-child', '.playmode']) {
        const rect = await q(selector).boundingBox();
        assert(
          rect &&
            rect.y >= 0 &&
            rect.x >= 0 &&
            rect.x + rect.width <= width + 1 &&
            rect.y + rect.height <= height + 1,
          selector + JSON.stringify(rect),
        );
      }
    }
    if (mode === 'ranked') {
      await click('.deckFaces .card:first-child');
      await q('#zoomOverlay').waitFor();
      await page.keyboard.press('Escape');
      await q('#zoomOverlay').waitFor({ state: 'detached' });
      await q('#matchPrep').waitFor();
      for (const i of [8, 1]) {
        await click('[data-pick="' + i + '"]');
        await q('[data-pick="' + i + '"][aria-pressed=true]').waitFor();
        assert.equal(decks.sel, i);
      }
    } else {
      assert.equal(await q('.deckTitle strong').innerText(), '精霊の森');
      for (const tab of ['friends', 'id']) {
        await click('[data-party=' + tab + ']');
        if (tab === 'id') {
          await q('#playerId').fill('#abcd');
          await q('#playerId').press('Enter');
        } else await q('[data-rival]:disabled').waitFor();
        await q('[data-rival]:enabled').waitFor();
        await shot(tab);
        await click('[data-rival]:enabled');
        await click('[data-send]');
        await click('[data-withdraw]');
      }
      await page.waitForTimeout(300);
      assert.deepEqual(sent, [{ user_id: rival.id }, { user_id: rival.id, query: '#abcd' }]);
      assert.deepEqual(cancelled, ['test1', 'test2']);
      incoming = [{ fromId: rival.id, from: rival.display, id: 'test3', at: Date.now() }];
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await q('#wchNo').waitFor();
      await shot('incoming');
      await click('#wchNo');
      await q('#wchNo').waitFor({ state: 'detached' });
      assert.deepEqual(responses, [{ id: 'test3', accept: false }]);
    }
    assert.equal(queues.length, count);
    await click('#matchPrep [data-start]');
    await q('#cancel').waitFor();
    for (let n = 0; n < 300 && queues.length === count; n++) await page.waitForTimeout(150);
    assert.equal(queues.length, count + 1);
    assert.equal(queues.at(-1).includes('mode=ranked'), mode === 'ranked');
    await click('#cancel');
    await q('#ranked').waitFor();
    await resize(1280, 800);
  }
  assert.deepEqual(errors, []);
  console.log('PASS', origin, queues);
} catch (e) {
  console.error(errors);
  await shot('failure');
  throw e;
} finally {
  await browser.close();
}
