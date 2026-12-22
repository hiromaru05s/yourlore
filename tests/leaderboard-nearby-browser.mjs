import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5395';
const out = process.env.LORE_TEST_OUT || '/tmp/lore-nearby';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const season = '2026-12';
async function verify(lang) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(25000);
  const errors = [],
    reads = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((l) => localStorage.setItem('lore_lang', l), lang);
  let rank = 42,
    total = 236,
    fail = false,
    stale = false;
  function entry(n) {
    const ids = ['M1', 'M4', 'M7', 'M9', 'M11', 'M12', 'M10', 'M2', 'M8', 'M3', 'M6'];
    const names = ['月しずく', 'カナタ', 'ハル', 'Luna', '白夜'];
    return {
      season,
      userId: n === rank ? 'qa' : String(n),
      rank: n,
      display:
        n === rank
          ? 'ハル'
          : (names[n - 40] ?? (n === 1 ? 'アステル・シーカー・オブ・ビブリオン' : 'Seeker ' + n)),
      mmr: 1478 + 5 * (42 - n),
      wins: 32 + (n % 23),
      losses: 13 + (n % 15),
      tier: n <= 25 ? 'gm' : n <= 27 ? 'master' : n < 58 ? 'diamond' : 'gold',
      purchases: {
        sampleGames: 12,
        cards: [0, 1, 2, 3, 4].map((i) => ({ id: ids[(i + 3 * n) % ids.length], rate: 0.7 - 0.1 * i })),
      },
    };
  }
  await apiFixture(page, ({ url }) => {
    const { pathname: p, searchParams: q } = new URL(url);
    if (p === '/api/auth/me')
      return { user: { id: 'qa', display: 'ハル', credits: 3240, exp: 1680, avatar: 'SEEKER_HOODED' } };
    if (p === '/api/expedition/save') return null;
    if (p === '/api/rank/me') {
      if (fail) throw Error('fixture offline');
      return { rating: rank ? entry(rank) : { season, rank: null } };
    }
    if (p === '/api/rank/leaderboard') {
      const offset = Number(q.get('offset')),
        limit = Number(q.get('limit') || 100);
      reads.push([offset, limit]);
      if (stale) {
        stale = false;
        rank++;
      }
      return {
        season,
        total,
        entries: Array.from({ length: Math.min(limit, total - offset) }, (_, i) => entry(offset + i + 1)),
      };
    }
    if (p === '/api/social/profile') return { profile: { ...entry(41), private: true } };
    return {
      ok: true,
      country: 'JP',
      items: [],
      friends: [],
      incoming: [],
      outgoing: [],
      challenges: [],
      keys: [],
      bot: {},
      dailies: [],
    };
  });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.frameLocator('#mode-client').locator('[data-route=lore]').click();
  await page.waitForSelector('body.integrated #ranked');
  await page.frameLocator('#mode-client').locator('body[data-page=lore]:not([data-split])').waitFor();
  const nav = () => page.locator('[data-nav=leaderboard]').click();
  const toggle = () => page.locator('#ladder-toggle').click();
  const rows = page.locator('.ladder-rows article');
  const ready = () => page.waitForSelector('#lbList:not([aria-busy]) article');
  const check = async (count) => {
    await ready();
    assert.equal(await rows.count(), count);
    assert.equal(await page.locator('.ladder-you .ladder-person').textContent(), 'ハル');
    assert.equal(parseInt(await page.locator('.ladder-you .ladder-pos').textContent()), rank);
  };
  await nav();
  await check(5);
  assert.deepEqual(reads, [[39, 5]]);
  for (const [width, height] of [
    [1360, 820],
    [1070, 700],
    [768, 1024],
    [844, 390],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.locator('.lounge-content').evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      lang + width,
    );
    assert(await page.locator('.ladder-you .ladder-crest svg').isVisible());
    assert.equal(await page.locator('.ladder-you .purchase-card-icon img').count(), 5);
    await page.screenshot({ path: out + '/' + lang + width + '.png' });
  }
  await toggle();
  await ready();
  assert.equal(await rows.count(), 100);
  assert.deepEqual(reads.at(-1), [0, 100]);
  await page.screenshot({ path: out + '/' + lang + '-all.png' });
  await page.locator('.ladder-pager').first().locator('button').last().click();
  await ready();
  assert.deepEqual(reads.at(-1), [100, 100]);
  assert.equal(parseInt(await rows.first().locator('.ladder-pos').textContent()), 101);
  rank = 142;
  await toggle();
  await check(5);
  assert.deepEqual(reads.at(-1), [139, 5]);
  assert(await page.locator('.ladder-you .ladder-pos').evaluate((el) => el.offsetHeight < 32));
  await page.screenshot({ path: out + '/' + lang + '-142.png' });
  await page.locator('.ladder-person').first().press('Enter');
  await page.waitForSelector('.ranked-profile-modal .ranked-profile > p');
  await page.keyboard.press('Escape');
  await page.locator('.ladder-actions [data-variant=icon]').click();
  await page.waitForSelector('.ladder-guide[open]');
  assert.equal(await page.locator('.ladder-guide').evaluate((el) => el.scrollTop), 0);
  await page.screenshot({ path: out + '/' + lang + '-guide.png' });
  await page.keyboard.press('Escape');
  async function reopen(n) {
    rank = n;
    await toggle();
    await ready();
    await toggle();
  }
  await reopen(1);
  await check(3);
  assert.deepEqual(reads.at(-1), [0, 3]);
  await reopen(total);
  await check(3);
  await reopen(null);
  await page.waitForSelector('.lb-empty');
  assert.equal(await rows.count(), 0);
  fail = true;
  await reopen(42);
  await page.waitForSelector('#lbList [role=alert]');
  fail = false;
  stale = true;
  await page.locator('#lbList button').click();
  await check(5);
  assert.equal(rank, 43);
  // Short lists should start at the same top margin in both views.
  await page.setViewportSize({ width: 1360, height: 820 });
  total = 3;
  await reopen(1);
  for (const view of ['nearby', 'all']) {
    if (view === 'all') await toggle();
    await check(3);
    const gap = await page.locator('.ladder-' + view).evaluate((sheet) =>
      sheet.getBoundingClientRect().top - sheet.parentElement.getBoundingClientRect().top,
    );
    assert(gap >= 0 && gap <= 13, view + ' top gap: ' + gap);
    await page.screenshot({ path: out + '/' + lang + '-short-' + view + '.png' });
  }
  assert.deepEqual(errors, []);
  console.log(lang, 'passed', reads.length, 'ladder requests');
  await page.close();
}
try {
  for (const lang of ['ja', 'en', 'ko']) await verify(lang);
} finally {
  await browser.close();
}
