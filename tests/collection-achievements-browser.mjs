// Start a fresh LORE_ARCHIVE_QA=1 tests/home-collection-preview.mjs after building.
// Uses real Worker routes with an isolated SQLite account. Never mutate a live account.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const out = process.env.LORE_TEST_OUT || '/tmp/lore-archive-qa';
const origin = 'http://127.0.0.1:' + Number(process.env.LORE_TEST_PORT || 5754);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
page.setDefaultTimeout(20000);
const errors = [],
  assets = new Set();
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 400) errors.push([r.status(), path]);
  if (r.ok()) assets.add(path);
});
const shot = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/' + name + '.jpg', quality: 90 });
};
const $ = (selector) => page.locator('.starterArchive ' + selector);
const click = (selector) => $(selector).first().click();
const mode = (view) => click('button[data-view=' + view + ']');
const category = (c) => click('[data-category=' + c + '][aria-pressed]');
const enter = async () => {
  await page.frameLocator('#nocturne-home').locator('[data-a="play:4"]').click();
  await $('.archiveCards article').first().waitFor();
};
const balance = async (n) => assert.equal(Number((await $('.archiveBalance').innerText()).replace(/\D/g, '')), n);
const result = async (n, amount) => {
  await $('dialog[open] p')
    .filter({ hasText: '+' + amount })
    .waitFor();
  await balance(n);
  await click('[data-dismiss]');
};
try {
  await page.addInitScript(() => {
    if (!localStorage.getItem('lore_lang')) localStorage.setItem('lore_lang', 'ja');
  });
  await page.goto(origin);
  await enter();
  await shot('inventory');
  assert.equal(await $('.archiveNav button').count(), 10);
  assert.equal(await $('.archiveCards article').count(), 65);
  await $('.archiveFilter select').selectOption('6');
  assert.equal(await $('.archiveCards article').count(), 1);
  await $('.archiveFilter input').fill('不一致');
  assert.equal(await $('.archiveCards article').count(), 0);
  await $('.archiveFilter input').fill('宝箱');
  await click('[data-protect]');
  await $('[data-protect][aria-pressed=true]').waitFor();
  assert(await $('[data-scrap]').isDisabled());
  await click('[data-protect]');
  await $('[data-protect][aria-pressed=false]').waitFor();
  await click('[data-scrap]');
  await shot('confirm');
  await page.keyboard.press('Escape');
  await balance(1200);
  await click('[data-action=bulk]');
  await click('[data-commit]');
  await result(1525, 325);
  assert(await $('[data-action=bulk]').isDisabled());
  await click('[data-scrap]');
  await click('[data-commit]');
  await result(1550, 25);
  assert.match(await $('.archiveCount').innerText(), /所持\s*7/);
  await mode('goals');
  await shot('goals');
  await click('[data-claim="starter.sets.1"]');
  await result(1650, 100);
  await click('[data-claim=all]');
  await result(2050, 400);
  await page.reload();
  await enter();
  await balance(2050);
  await mode('goals');
  assert(await $('[data-claim=all]').isDisabled());
  assert.equal(await $('.archiveGoal[data-state=claimed]').count(), 1);
  const counts = {
    starter: 17,
    rare: 17,
    character: 5,
    frame: 2,
    sleeve: 0,
    graveyard: 0,
    field: 0,
    stand: 0,
    emote: 3,
    background: 3,
  };
  for (const [id, n] of Object.entries(counts)) {
    await category(id);
    assert.equal(await $('.archiveGoal').count(), n);
    if (!n) assert.match(await $('.archiveEmpty').innerText(), /未定/);
  }
  await mode('items');
  for (const id of Object.keys(counts)) {
    await category(id);
    await $('.archiveCards article').first().waitFor();
    if (id === 'background') assert.deepEqual(await $('.archiveItem b').allTextContents(), ['白', '黒']);
    await shot(id);
  }
  assert(assets.has('/art/lounge/v1/library.webp'));
  assert(assets.has('/art/cards-sm/STARTER_CHEST.webp'));
  assert(assets.has('/cosmetics/deck-settings/gacha-rose.webp'));
  for (const [width, height, lang] of [
    [390, 844, 'ja'],
    [320, 568, 'en'],
    [852, 393, 'ko'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((lang) => localStorage.setItem('lore_lang', lang), lang);
    await page.reload();
    await enter();
    await shot('items-' + width);
    await mode('goals');
    await $('.archiveNav select').selectOption('rare');
    assert.equal(await $('.archiveGoal').count(), 17);
    await shot('goals-' + width);
    assert(await $('.archiveCards').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS archive HOME route, 10 categories, 47 goals, locked/single/bulk dismantling, 500 blue, reload and mobile JA/EN/KO',
  );
} catch (e) {
  await shot('error');
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
