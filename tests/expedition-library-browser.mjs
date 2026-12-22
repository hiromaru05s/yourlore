// Exercise the built expedition. Only the account save endpoint is replaced, including on production.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fresh } from '../client/dist/expedition/src/engine.mjs';
import { CARDS, RELICS } from '../client/dist/expedition/src/catalog.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const target = new URL('/expedition/?archive=library-regression', process.env.LORE_URL || 'http://127.0.0.1:5294');
const out = process.env.CAPTURE;
if (out) await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [width, height] of [
    [1280, 800],
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: width <= 844,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(15000);
    const errors = [],
      assets = new Set();
    const save = fresh(),
      p = save.profile;
    if (width !== 320) {
      p.cards = [
        ...new Set([
          ...p.cards,
          'keeper',
          'ELITE',
          ...CARDS.filter((_, i) => width === 1440 || i % 2 === 0).map((c) => c.id),
        ]),
      ];
      p.relics = RELICS.slice(0, width === 1440 ? RELICS.length : 12).map((r) => r.id);
      p.recentCards = ['keeper', 'ELITE'];
      p.recentRelics = ['compass'];
      p.lastOrigin = 'elf';
      p.unlocks = ['elf-save2'];
    }
    let reads = 0;
    await page.route('**/api/expedition/save', (route) => {
      if (route.request().method() === 'GET') reads++;
      else errors.push('unexpected save write');
      return route.fulfill({ json: save });
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      assets.add(new URL(r.url()).pathname);
      if (r.status() >= 400) errors.push(r.url());
    });
    const $ = (s) => page.locator(s);
    const hit = (k) => $('[data-do="' + k + '"]').click();
    async function capture(name) {
      await page.evaluate(() => document.fonts.ready);
      const problems = await $('main.lore-design').evaluate((root) =>
        [...root.querySelectorAll('header,.ledger-head,.refine,.book-grid,.tools,.rack,.actions,.pager,.stage')]
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.className)
      );
      assert.deepEqual(problems, []);
      if (out) await page.screenshot({ path: out + '/' + name + '-' + width + '.jpg', quality: 88 });
    }
    await page.goto(target.href);
    await $('[data-act=traveler]').click();
    await $('.ledger').waitFor();
    assert.equal(await $('main.lore-design footer,#data').count(), 0);
    assert.equal(await $('.overall progress').getAttribute('value'), String(p.cards.length + p.relics.length));
    assert.equal(await $('.overall progress').getAttribute('max'), String(CARDS.length + RELICS.length));
    assert.equal(await $('.entry.known').count(), p.cards.length);
    assert.equal(await $('.entry.sealed').count(), CARDS.length - p.cards.length);
    assert.equal(await $('.sealed img,.sealed [title],.sealed .print').count(), 0);
    await $('.known .print img').first().waitFor({ state: 'attached' });
    await capture('book');
    if (width !== 1440) {
      await $('.entry.sealed').first().click();
      await $('.inspect[open] .concealed').waitFor();
      assert.equal(await $('.inspect img,.inspect article,.inspect [data-book=pin]').count(), 0);
      await page.keyboard.press('Escape');
      await $('#reveal').selectOption('no');
      assert.equal(await $('.entry.known').count(), 0);
    }
    await $('#reveal').selectOption('yes');
    const search = page.getByRole('searchbox');
    await search.fill('ダスト・スカウト');
    assert.equal(await $('.entry.known').count(), 1);
    await search.fill('');
    await $('.known').first().click();
    await $('[data-book=pin]').click();
    await $('.known').nth(1).click();
    assert.equal(await $('.inspect .sheet').count(), 2);
    await $('[data-book=pin]').click();
    await hit('relics');
    assert.equal(await $('.entry.known').count(), p.relics.length);
    assert.equal(await $('.entry.sealed').count(), RELICS.length - p.relics.length);
    await hit('vault');
    if (width === 320) await $('.empty').waitFor();
    else {
      await $('#state').selectOption('new');
      assert.equal(await $('.tile').count(), 1);
      assert.equal(await $('.copy h2').textContent(), '五彩の羅針盤');
    }
    await hit('log');
    assert.match(await $('.history').innerText(), /人間.*異色の連携/);
    assert.match(await $('.history').innerText(), /カード 1 枚/);
    assert.doesNotMatch(await $('.history').innerText(), /森の息吹/);
    await hit('exit');
    await $('[data-act=collection]').click();
    await $('.shelves').waitFor();
    if (width !== 320) {
      assert.equal(await $('.copy h2').textContent(), '世界樹の守り人');
      assert.doesNotMatch(await $('.copy').innerText(), /初期デッキ.*エルフ/);
      await hit('next');
      await hit('prev');
    }
    await capture('vault');
    await hit('pin');
    assert.equal(await $('.copy article').count(), 2);
    await hit('zoom');
    await $('#zoom[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await $('dialog[open]').first().waitFor({ state: 'detached' });
    assert.equal(reads, 1);
    for (const file of [
      'book.css',
      'book.mjs',
      'library.css',
      'library.mjs',
      'pack-silver.mjs',
      'pack-silver.css',
    ])
      assert(assets.has('/expedition/src/' + file), file);
    assert.deepEqual(errors, []);
    console.log(target.origin, width, height, 'passed', p.cards.length, p.relics.length);
    await page.close();
  }
} finally {
  await browser.close();
}
