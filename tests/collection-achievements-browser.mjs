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
const hud = page.frameLocator('#nocturne-home');
const home = () => page.locator('.archive-bar [data-exit]').click();
const achievements = async () => {
  await home();
  await hud.locator('.sigils [data-a=achievements]').click();
  await hud.locator('.gift-inbox.achievements [data-details]').click();
  await $('.archiveTop [data-view=goals]').click();
  await $('.archiveGoal').first().waitFor();
  assert.deepEqual(await $('.archiveTop button').evaluateAll((els) => els.map((b) => b.dataset.view)), [
    'goals',
    'items',
  ]);
};
const category = (c) => click('[data-category=' + c + '][aria-pressed]');
const enter = async () => {
  const button = hud.locator('[data-a="play:4"]');
  const label = await button.getAttribute('aria-label');
  assert(['バッグ', 'Bag', '가방'].includes(label));
  assert.equal(await button.locator('small').innerText(), 'BAG');
  const glyph = await button.locator(':scope > .glyph path').getAttribute('d');
  await button.click();
  await $('.archiveCards[data-view=bag] article').first().waitFor();
  assert.equal(await page.locator('.archive-bar strong').innerText(), label);
  assert.equal(await $('.archiveTop button').count(), 0);
  assert.equal(await $('button[data-view]').count(), 0);
  assert.notEqual(glyph, await hud.locator('[data-a=cards] path').getAttribute('d'));
  await $('.archiveCards article').first().waitFor();
};
const balance = async (n) => assert.equal(Number((await $('.archiveBalance').textContent()).replace(/\D/g, '')), n);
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
  await hud.locator('.sigils [data-a=achievements] i b').waitFor();
  await enter();
  await shot('inventory');
  assert.deepEqual(await hud.locator('.sigils button').evaluateAll((rows) => rows.map((e) => e.dataset.a)), [
    'quests',
    'pass',
    'achievements',
    'mail',
  ]);
  assert.equal(await $('.archiveNav i').count(), 0);
  await $('[data-kind=honor]').first().waitFor();
  assert.equal(await $('[data-kind=honor]').count(), 4);
  assert.equal(await $('[data-kind=starter]').count(), 3);
  assert.equal(await $('[data-kind=rare]').count(), 1);
  assert.equal(await $('[data-kind=effect]').count(), 4);
  assert.equal(await $('[data-claim],[data-scrap],[data-offer]').count(), 0);
  assert(
    await $('.archiveCards article').evaluateAll((rows) =>
      rows.every((row) => row.offsetHeight >= 140 && row.scrollHeight <= row.clientHeight + 1),
    ),
  );
  await shot('bag');
  await click('[data-bag=honors]');
  await $('.archiveStats input').fill('銀光');
  assert.equal(await $('.archiveCards article:visible').count(), 1);
  assert.match(await $('.archiveCards article:visible').innerText(), /装着中/);
  const groups = [
    'starter',
    'rare',
    'character',
    'avatarFrame',
    'background',
    'sleeve',
    'effect',
    'field',
    'stand',
    'graveyard',
    'emote',
  ];
  const owned = {};
  const payload = await (await page.request.get(origin + '/api/collection')).json();
  assert.deepEqual(await $('.archiveNav button').evaluateAll((bs) => bs.map((b) => b.dataset.bag)), [
    'all',
    ...groups,
    'honors',
  ]);
  for (const id of groups) {
    await click('[data-bag=' + id + ']');
    const tiles = $('.archiveCards > article');
    const ids = await tiles.evaluateAll((els) => els.map((el) => el.dataset.item));
    const expected =
      id === 'starter'
        ? ['STARTER_MANA', 'STARTER_TRASH', 'STARTER_CHEST']
        : id === 'rare'
          ? ['STARTER_CHEST']
          : payload.archive.items[id];
    assert.deepEqual(ids, expected, id);
    owned[id] = ids;
    assert.equal(await $('.archiveCards [data-empty=true]').count(), 0);
    assert.equal(await $('.archiveCards > article:not([data-kind=' + id + '])').count(), 0);
    if (id === 'avatarFrame') {
      assert.equal(await $('.archiveStats h2').textContent(), 'フレーム');
      assert.equal(await $('.archiveOctagon').count(), 1);
    }
    if (id === 'effect') {
      assert.equal(await $('.archiveStats h2').textContent(), 'エフェクト');
      assert.equal(await $('.deck-frame-preview').count(), 4);
    }
    await shot('bag-' + id);
  }
  await achievements();
  await click('[data-view=items]');
  assert.equal(await $('.archiveNav button').count(), groups.length);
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
  await achievements();
  await shot('goals');
  await click('[data-claim="starter.sets.1"]');
  await result(1650, 100);
  await click('[data-claim=all]');
  await result(2050, 400);
  await page.reload();
  await enter();
  await balance(2050);
  await achievements();
  assert(await $('[data-claim=all]').isDisabled());
  assert.equal(await $('.archiveGoal[data-state=claimed]').count(), 1);
  const counts = {
    starter: 17,
    rare: 17,
    character: 5,
    effect: 2,
    emote: 3,
    background: 3,
  };
  for (const [id, n] of Object.entries(counts)) {
    await category(id);
    assert.equal(await $('.archiveGoal').count(), n);
  }
  await click('[data-view=items]');
  for (const id of groups) {
    await category(id);
    await $('.archiveCards article').first().waitFor();
    if (id !== 'starter' && id !== 'rare') {
      const found = await $('.archiveItem[data-empty=false]').evaluateAll((els) => els.map((el) => el.dataset.item));
      assert.deepEqual(found.sort(), [...owned[id]].sort(), id);
      const images = $('.archiveItem img');
      await images.evaluateAll((imgs) =>
        Promise.all(
          imgs.map((img) => {
            img.loading = 'eager';
            return img.decode();
          }),
        ),
      );
    }
    if (id === 'effect') assert.equal(await $('.archiveItem[data-empty=true]').count(), 5);
    await shot(id);
  }
  assert(assets.has('/art/lounge/v1/library.webp'));
  assert(assets.has('/art/cards-sm/STARTER_CHEST.webp'));
  assert(assets.has('/cosmetics/deck-parts/stand-gacha-rose.webp'));
  assert(assets.has('/cosmetics/deck-parts/grave-gacha-rose.webp'));
  await category('avatarFrame');
  await click('[data-view=goals]');
  assert.equal(await $('.archiveGoal').count(), 17);
  for (const [width, height, lang] of [
    [390, 844, 'ja'],
    [320, 568, 'en'],
    [852, 393, 'ko'],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate((lang) => localStorage.setItem('lore_lang', lang), lang);
    await page.reload();
    await hud.locator('.sigils').waitFor();
    assert(
      await hud.locator('.sigils button').evaluateAll(
        (buttons) =>
          buttons.length === 4 &&
          buttons.every((b, i) => {
            const { x, y, width, height } = b.getBoundingClientRect();
            const label = b.querySelector('span').getBoundingClientRect();
            const prev = buttons[i - 1]?.querySelector('span').getBoundingClientRect();
            return (
              (!prev || prev.right < label.left) && b.contains(document.elementFromPoint(x + width / 2, y + height / 2))
            );
          }),
      ),
    );
    await enter();
    await $('.archiveNav select').selectOption('effect');
    await shot('effects-' + width);
    assert.equal(await $('.deck-frame-preview').count(), 4);
    await $('.archiveNav select').selectOption('honors');
    await $('[data-kind=honor]').first().waitFor();
    await shot('bag-' + width);
    assert(await $('.archiveCards').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await achievements();
    await $('.archiveNav select').selectOption('rare');
    assert.equal(await $('.archiveGoal').count(), 17);
    await shot('goals-' + width);
    await click('[data-view=items]');
    await $('.archiveNav select').selectOption('avatarFrame');
    await shot('items-' + width);
    assert(await $('.archiveCards').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS HOME shortcuts, bag, honors, search, 11 categories, 47 goals, locked/single/bulk dismantling, 500 blue, reload and mobile JA/EN/KO',
  );
} catch (e) {
  await shot('error');
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
