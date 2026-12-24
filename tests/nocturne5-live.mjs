import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5391';
const out = process.env.LORE_TEST_OUT || '../noir5';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true }),
  page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let rankRequests = 0,
  claimed = false;
await page.addInitScript(() => {
  if (!localStorage.getItem('lore_lang')) localStorage.setItem('lore_lang', 'ja');
});
await apiFixture(page, (r) => {
  const p = new URL(r.url).pathname;
  if (p === '/api/expedition/save') return null;
  if (p === '/api/auth/me')
    return { user: { id: 'tier-qa', display: 'シーカー', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE' } };
  if (p === '/api/social/friends')
    return {
      friends: Array.from({ length: 50 }, (_, i) => ({
        id: 'test-' + (1234 + i),
        display: i ? 'テスト' + i : 'シーカー',
        online: i < 3,
        state: i < 3 ? 'menu' : null,
      })),
      incoming: [],
      outgoing: [],
      challenges: [],
    };
  if (p === '/api/rank/me') {
    rankRequests++;
    return { rating: { season: '2026-10', mmr: 1580, rank: 5, tier: 'gm', wins: 1, losses: 0 } };
  }
  if (p === '/api/rank/leaderboard')
    return {
      season: '2026-10',
      total: 5,
      entries: [
        { userId: 'tier-qa', display: 'シーカー', rank: 5, mmr: 1580, tier: 'gm', wins: 1, losses: 0 },
      ],
    };
  if (p === '/api/rewards/tutorial') return { offered: true, keys: [] };
  if (p === '/api/collection/season') return { xp: claimed ? 300 : 160, taken: [0] };
  if (p === '/api/rewards/daily/claim') claimed = true;
  if (p === '/api/rewards/progression' || p === '/api/rewards/daily/claim')
    return {
      amount: 300,
      credits: claimed ? 1500 : 1200,
      ranked: 135,
      online: 90,
      bot: {},
      resetsAt: Date.now() + 86400000,
      dailies: ['rift', 'buyMonster', 'heal'].map((kind, i) => ({
        day: '2026-10-30',
        slot: i,
        revision: 0,
        rerollsLeft: 3,
        progress: i === 0 ? 30 : 0,
        claimed: i === 0 && claimed,
        quest: { kind, target: [30, 20, 40][i], reward: 300 },
      })),
    };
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
page.setDefaultTimeout(16000);
try {
  await page.goto(origin + '/');
  const picker = page.frameLocator('#mode-client');
  await picker.locator('[data-route=lore]').click();
  const home = page.frameLocator('iframe[title="LORE HOME"]');
  await home.locator('.sigils').waitFor();
  await home.locator('[data-a="play:0"]').hover();
  await home.locator('.tier-peek').waitFor();
  await page.screenshot({ path: out + '/client.jpg' });
  assert.equal(await home.locator('.crest-person').count(), 50);
  await home.locator('.crest-person').last().click();
  assert(await home.locator('[data-op=challenge]').isDisabled());
  await home.locator('.dismiss-friend').click();
  await home.locator('.friend-stack').evaluate((el) => (el.scrollTop = 0));
  await home.locator('.scene img.live').evaluate((img) => img.decode());
  await home.locator('.crest-person').first().waitFor();
  assert.match(await home.locator('.wallet').innerText(), /1,200/);
  await home.locator('[data-a=mail]').click();
  await page.locator('.gift-inbox [data-close]').click();
  await home.locator('[data-a=quests]').click();
  await page.locator('#dailyReward #closeQuests').click();
  await home.locator('.crest-person').first().click();
  await page.screenshot({ path: out + '/client-actions.jpg' });
  await home.locator('[data-op=message]').click();
  await home.locator('[data-minimize]').click();
  await home.locator('[data-thread]').click();
  await home.locator('[data-close-chat]').click();
  await home.locator('.crest-person').first().click();
  await home.locator('[data-op=block]').click();
  await home.locator('[data-a=hide]').click();
  await home.locator('[data-a=blocks]').click();
  await home.locator('[data-a^="restore:"]').click();
  await home.locator('.crest-person').first().click();
  await home.locator('[data-op=challenge]').click();
  await page.locator('#selectDuel[open] [data-send]').waitFor();
  assert.equal(await page.locator('#selectDuel .versus small').innerText(), '#1234');
  await page.locator('#selectDuel [data-close]').click();
  await page.locator('#matchPrep [data-start]').click();
  await page.locator('.confirm-duel[open]').waitFor();
  await page.waitForTimeout(480);
  assert(
    await page
      .locator('.confirm-duel')
      .evaluate(
        (el) =>
          Math.abs(el.getBoundingClientRect().x + el.getBoundingClientRect().width / 2 - innerWidth / 2) < 3,
      ),
  );
  await page.screenshot({ path: out + '/client-match.jpg' });
  await page.locator('.confirm-duel [value=cancel]').click();
  await page.locator('.archive-bar [data-startpage]').click();
  await home.locator('.foot [data-a=cards]').click();
  await page.locator('.folio-door').last().hover();
  await page.locator('.folio-deck').waitFor();
  await page
    .locator('.folio-door')
    .last()
    .evaluate(async (el) => {
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
    });
  await page.locator('.folio-lineup img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: out + '/client-cards.jpg' });
  await page.locator('.folio-door').last().click();
  await page.locator('.deck-banner').first().click();
  await page.waitForSelector('#deckCur');
  await page.waitForTimeout(380);
  await page.screenshot({ path: out + '/client-deck.jpg' });
  await page.locator('.archive-bar [data-startpage]').click();
  await home.locator('[data-a=picker]').click();
  await picker.locator('[data-route=lore]').waitFor();
  console.log('native HUD, gift inbox, quests, deck and picker OK', errors);
  assert.deepEqual(errors, []);
} finally {
  await page.screenshot({ path: out + '/client-end.jpg' });
  await browser.close();
}
