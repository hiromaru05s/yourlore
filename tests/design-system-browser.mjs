import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { icon } from '../client/expedition/client/icons.mjs';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5274';
const out = process.env.LORE_TEST_OUT || '/tmp/lore-design-system';
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({
  viewport: { width: 1360, height: 900 },
  permissions: ['clipboard-read', 'clipboard-write'],
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
});
page.setDefaultTimeout(9000);
const snap = (name) =>
  page.screenshot({ path: out + '/' + name + '.png', fullPage: true, animations: 'disabled' });
const go = async (id) => {
  await page.evaluate((id) => (location.hash = id), id);
  await page.waitForSelector('nav [aria-current][href="#' + id + '"]', { state: 'attached' });
};
async function checkHorizon(button) {
  assert.equal(await button.getAttribute('title'), null);
  await button.evaluate(async (node) => {
    const label = node.querySelector('span');
    const other = node.parentElement.querySelector('button:not([data-a="' + node.dataset.a + '"]) span');
    const style = getComputedStyle(label);
    await Promise.all(node.parentElement.getAnimations({ subtree: true }).map(a => a.finished));
    if (style.opacity !== '1' || getComputedStyle(other).opacity !== '0') throw Error('Expected one caption');
    if (style.color !== 'rgb(23, 35, 89)' || style.backgroundColor !== 'rgb(255, 255, 255)' ||
        style.pointerEvents !== 'none' || style.fontWeight !== '800' ||
        parseFloat(style.borderRadius) <= 0 || style.clipPath !== 'none' ||
        Math.abs(new DOMMatrix(style.transform).c - Math.tan(-Math.PI / 18)) > .001 ||
        getComputedStyle(node).filter !== 'none') throw Error('Unexpected horizon styling');
  });
}
try {
  await page.goto(base + '/design-system.html');
  await page.waitForSelector('.hero');
  await page.evaluate(() => document.fonts.ready);
  await snap('overview');
  assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
  assert(
    await page
      .locator('.hero')
      .evaluate((el) => getComputedStyle(el, '::after').backgroundImage.includes('CHOSEN_KNIGHT.webp')),
  );
  const ids = await page.locator('#nav nav a').evaluateAll((links) => links.map((a) => a.hash.slice(1)));
  assert.equal(ids.length, 12);
  await go('type');
  const numberStyle = (locator) => locator.first().evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.fontFamily.split(',')[0], style.fontStyle, style.fontWeight];
  });
  for (const [lang, weight] of [['ja', '800'], ['en', '600']]) {
    const sample = page.locator('.type-specimens b[lang=' + lang + ']');
    assert.deepEqual(await numberStyle(sample), ['LoreDigits', 'normal', weight]);
    assert.match(await sample.evaluate(e => getComputedStyle(e).fontFamily), /Hiragino Sans.*Noto Sans JP Variable/);
  }
  const digits = page.locator('.card-digits');
  assert.equal(await digits.innerText(), '0123456789');
  const cardType = await numberStyle(digits);
  assert.deepEqual(cardType, ['LoreDigits', 'italic', '800']);
  assert(await page.evaluate(async () => {
    const faces = await document.fonts.load('italic 800 24px LoreDigits', '0123456789');
    return faces.length > 0 && (await document.fonts.load('400 16px LoreDigits', 'XP枚장')).length === 0;
  }), 'the card face loads for digits only');
  // Inspect the rendered face too. A local font ahead of the subset can
  // leave the CSS family and weight unchanged while replacing the glyphs.
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  await page.evaluate(() => document.fonts.ready);
  const { root } = await session.send('DOM.getDocument');
  for (const selector of ['.card-digits', '.type-stage .seal-value', '.type-stage .record-number', '.type-stage .lds-wallet span']) {
    const { nodeIds } = await session.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    assert(nodeIds.length > 0, selector);
    for (const nodeId of nodeIds) {
      const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
      assert(fonts.some(f => f.postScriptName === 'Exo2-ExtraBoldItalic' && f.isCustomFont), selector);
    }
  }
  await session.detach();
  await snap('type');
  await digits.click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'var(--lore-numeric)');
  await go('palette');
  await page.locator('[data-copy="var(--lore-ink)"]').click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'var(--lore-ink)');
  assert(
    await page
      .locator('.panel:last-child span')
      .evaluateAll(
        (nodes) => nodes.length >= 6 && nodes.every((n) => Number(n.innerText.match(/([\d.]+)∶1/)[1]) >= 4.5),
      ),
  );
  await go('icons');
  const mail = page.locator('[data-glyph="mail"]');
  const letter = await mail.locator('svg').evaluate(node => node.outerHTML);
  assert.match(letter, /viewBox="0 0 48 48"/);
  assert.equal(await mail.locator('path').count(), 3);
  await mail.click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), icon('mail'));
  const example = page.locator('#horizon-demo');
  const guide = example.getByRole('button', { name: '遊び方' });
  const settings = example.getByRole('button', { name: '設定' });
  await checkHorizon(guide);
  await settings.hover();
  await checkHorizon(settings);
  await settings.click();
  await page.mouse.move(0, 0);
  assert.equal(await settings.getAttribute('aria-pressed'), 'true');
  await checkHorizon(settings);
  await settings.press('Shift+Tab');
  await checkHorizon(guide);
  await snap('horizon');
  await go('buttons');
  await page.evaluate(() => document.fonts.ready);
  assert(await page.locator('#roles button, #states button').evaluateAll(nodes =>
    nodes.length === 12 && nodes.every(node => {
      const style = getComputedStyle(node);
      return style.clipPath === 'none' && parseFloat(style.borderRadius) >= node.offsetHeight / 2;
    })));
  assert.deepEqual(await page.locator('[data-size]').evaluateAll(nodes => nodes.map(n => n.offsetHeight)), [32, 40, 48]);
  const iconActions = page.locator('#iconActions button');
  assert.deepEqual(await iconActions.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label') || n.innerText)),
    ['再読み込み', '閉じる', '変更']);
  assert.equal(await page.locator('#iconActions .lds-action-icon[aria-hidden=true]').count(), 3);
  assert(await page.locator('#iconActions .lds-icon-button').evaluateAll(nodes => nodes.length === 2 &&
    nodes.every(n => getComputedStyle(n).backgroundImage === 'none' && n.offsetWidth === 36 && n.offsetHeight === 36)));
  await snap('buttons');
  const auxiliary = page.locator('#roles [data-variant=secondary]');
  await auxiliary.hover();
  await auxiliary.evaluate(async node => {
    await Promise.all(node.getAnimations().map(animation => animation.finished));
    const style = getComputedStyle(node);
    if (!style.backgroundColor.startsWith('rgba(') || style.color !== 'rgb(249, 252, 255)')
      throw Error('Secondary action lost its contrast on hover');
  });
  await page.locator('#roles [data-variant=danger]').click();
  await page.waitForSelector('dialog[open]');
  const checkGlass = async (dialog) => {
    assert(await dialog.evaluate(node => {
      const style = getComputedStyle(node);
      const alpha = Number(style.backgroundColor.match(/, ([.0-9]+)\)$/)?.[1]);
      return alpha === .30 && style.backdropFilter.includes('blur(5px)') &&
        getComputedStyle(node, '::backdrop').backdropFilter === 'none' &&
        style.borderRadius === '19px 4px' && !style.backgroundImage.includes('url(') && style.backgroundImage.includes('linear-gradient') && style.clipPath === 'none';
    }));
  };
  await checkGlass(page.locator('dialog[open]'));
  await snap('confirm');
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog', { state: 'detached' });
  assert(await page.locator('#roles [data-variant=danger]').evaluate((n) => n === document.activeElement));
  await page.locator('#preview-dewdrop').click();
  await checkGlass(page.locator('dialog.dewdrop'));
  await snap('dewdrop');
  await page.locator('dialog.dewdrop [data-variant=primary]').click();
  await page.waitForSelector('dialog', { state: 'detached' });
  await page.locator('#switcher button').first().press('End');
  assert.equal(await page.locator('#switcher button').last().getAttribute('aria-pressed'), 'true');
  await go('forms');
  await page.locator('form [data-variant=primary]').click();
  assert.equal(await page.locator('#name').getAttribute('aria-invalid'), 'true');
  await page.fill('#name', '<sample>');
  await page.locator('form [data-variant=primary]').click();
  assert.match(await page.innerText('#notice'), /<sample>/);
  await go('feedback');
  await page.locator('#network .lds-notice button').click();
  await page.waitForSelector('#network [data-tone=success]');
  await go('lists');
  assert.equal(await page.locator('.crests .menu-rank').count(), 8);
  assert.equal(await page.locator('.crests button[data-crest=gm] small').innerText(), '1550+ MMR · TOP 25');
  assert.equal(await page.locator('#table .rank-emblem-gm').count(), 3);
  // A full crest and repeated compact crests can share the same tier.
  // Every paint reference must resolve inside its own SVG, including after copying.
  const crystals = await page.locator('.menu-rank').evaluateAll((marks) => {
    const ids = new Set();
    return marks.every((mark) => {
      const gradients = [...mark.querySelectorAll('linearGradient')];
      if (!gradients.length) return false;
      for (const gradient of gradients) {
        if (ids.has(gradient.id)) return false;
        ids.add(gradient.id);
      }
      return [...mark.querySelectorAll('[fill^="url("]')].every((facet) =>
        gradients.some((g) => facet.getAttribute('fill') === 'url(#' + g.id + ')'),
      );
    });
  });
  assert(crystals, 'each rank crystal owns its gradients');
  await page.locator('[data-crest=master]').click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /menu-rank rank-emblem-master/);
  await page.locator('#table [type=checkbox]').check();
  assert.equal(await page.locator('#table .rank-emblem-gm').count(), 2);
  await page.locator('#table [type=checkbox]').uncheck();
  await snap('rank-list');
  await page.locator('#pager button').last().click();
  await page.fill('[type=search]', 'sora');
  assert.equal(await page.locator('tbody tr').count(), 1);
  await go('cards');
  await page.waitForSelector('.face .card');
  assert.deepEqual(await numberStyle(page.locator('.face .card--silver .seal-value')), cardType);
  await snap('cards');
  await page.click('#trade [data-variant=primary]');
  await page.click('dialog [data-variant=primary]');
  await page.getByRole('button', { name: '装備', exact: true }).click();
  assert(await page.locator('#trade button').first().isDisabled());
  await go('rewards');
  assert.equal(await page.locator('.mail-tile svg').evaluate(node => node.outerHTML), letter);
  const balances = () => page.locator('#balance .lds-wallet').allInnerTexts();
  const shardFilters = await page
    .locator('#balance [data-shard]')
    .evaluateAll((nodes) => nodes.map((n) => getComputedStyle(n).filter));
  assert.deepEqual(await page.locator('#balance [data-shard]').evaluateAll(nodes =>
    nodes.map(n => n.getAttribute('src'))), ['/art/lounge/icons/shard-blue.svg', '/art/lounge/icons/shard-orange.svg']);
  assert(shardFilters.every(filter => filter.includes('drop-shadow')));
  await snap('wallet');
  await page.locator('#reward button').first().click();
  await page.waitForSelector('progress[value="100"]');
  assert.deepEqual(await balances(), ['1,350', '320']);
  await page.locator('#reward button').last().click();
  assert.deepEqual(await balances(), ['1,250', '320']);
  await go('motion');
  assert(
    await page.evaluate(() =>
      performance.getEntriesByType('resource').some((e) => e.name.includes('click-1.mp3')),
    ),
  );
  await page.click('#audio button:first-child');
  await page.click('#sounds');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForSelector('#motion:disabled');
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--lore-open').trim()),
    '0ms',
  );
  await go('layouts');
  await page.locator('#layout > .lds-tabs button').last().click();
  assert.equal(await page.locator('.frame').evaluate((e) => e.offsetWidth), 360);
  for (const lang of ['ja', 'ko', 'en']) {
    await page.selectOption('#lang', lang);
    for (const width of [1360, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      for (const id of ids) {
        await go(id);
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll('.panel,.lds-row,.hero,.bar,.frame,.swatches button,.type-stage,.type-specimens button,.type-cards'),
          ]
            .filter((e) => e.scrollWidth > e.clientWidth + 2)
            .map((e) => [e.className, e.scrollWidth - e.clientWidth]),
        );
        if (overflow.length) errors.push({ lang, width, id, overflow });
        if (lang === 'ja' && width === 390) await snap('narrow-' + id);
      }
    }
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('lore_lang')), null);
  console.log('12 sections × 3 languages × 4 viewports', JSON.stringify(errors));
  if (process.env.LORE_TEST_GAME === '1') {
    await page.setViewportSize({ width: 1280, height: 800 });
    page.setDefaultTimeout(45000);
    const now = Date.now();
    let claimed = false;
    await apiFixture(page, (r) => {
      const p = new URL(r.url).pathname;
      if (p === '/api/expedition/save') return null;
      if (p === '/api/rank/me')
        return { rating: { season: '2026-12', mmr: 1590, tier: 'gm', rank: 5, wins: 8, losses: 1 } };
      if (p === '/api/auth/me')
        return { user: { id: 'sample', display: 'Seeker', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE' } };
      if (p === '/api/gifts/claim') {
        claimed = true;
        return { credits: 1300, amount: 100 };
      }
      if (p === '/api/gifts')
        return {
          items: [
            {
              id: 'demo',
              title: 'プレゼント',
              body: 'テスト',
              amount: 100,
              createdAt: now,
              expiresAt: now + 86400000,
              readAt: now,
              claimedAt: claimed ? now : null,
            },
          ],
          now,
          pendingCount: claimed ? 0 : 1,
          pendingAmount: claimed ? 0 : 100,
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
    await page.goto(base);
    await page.locator('.rift-start').click();
    const frame = page.frameLocator('#mode-client');
    const home = page.frameLocator('#nocturne-home');
    await home.locator('.sigils').waitFor();
    assert.equal(await home.locator('[data-a=mail] svg:not(.sigil-light)').evaluate(node => node.outerHTML), letter);
    assert.deepEqual(await home.locator('.wallet .shard img').evaluateAll(nodes =>
      nodes.map(n => n.getAttribute('src'))), ['/art/lounge/icons/shard-blue.svg', '/art/lounge/icons/shard-orange.svg']);
    assert.equal((await numberStyle(home.locator('.wallet .shard')))[0], 'LoreDigits');
    assert.match(await home.locator('.wallet').innerText(), /1,200/);
    await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor();
    await home.locator('[data-a="play:2"]').hover();
    const help = home.locator('[data-a=system]');
    await help.hover();
    await checkHorizon(help);
    await snap('game');
    await page.mouse.move(0, 0);
    await help.press('ArrowRight');
    await checkHorizon(home.locator('[data-a=settings]'));
    await home.locator('[data-a=settings]').click();
    await frame.locator('#prefs[open]').waitFor();
    // Settings use the HOME folio, the HOME gear and the card detail close mark.
    const prefs = frame.locator('#prefs[open]');
    assert.equal(await prefs.getAttribute('data-design'), '3');
    assert.equal(await prefs.locator('.pref-gear path').getAttribute('d'),
      await home.locator('[data-a=settings] path:not(.orbit-light path)').first().getAttribute('d'));
    assert.equal(await prefs.locator('[data-close] .seal-D path').count(), 3);
    assert(await prefs.evaluate(el => {
      const style = getComputedStyle(el);
      return style.backgroundColor === 'rgb(77, 227, 255)' && style.clipPath.startsWith('polygon(')
        && getComputedStyle(el.querySelector('.pref-wrap')).backgroundImage.includes('mail.webp');
    }));
    await snap('settings');
    await frame.locator('#prefs [data-close]').click();
    // Exercise the standalone glass dialog. The embedded HOME surface is covered by nocturne5-live.
    await page.locator('#homeGifts').evaluate(button => button.click());
    await page.waitForSelector('[data-claim].lds-button');
    await checkGlass(page.locator('.gift-inbox'));
    assert.equal(await page.locator('#giftInboxTitle svg').evaluate(node => node.outerHTML), letter);
    await snap('inbox');
    const style = (selector) =>
      page.locator(selector).evaluate((e) => {
        const s = getComputedStyle(e);
        return [s.color, s.backgroundColor, s.backgroundImage];
      });
    assert.equal((await style('.gift-list button > small'))[0], 'rgb(225, 241, 255)');
    const families = await page.locator('.gift-inbox :is(h2, strong, p, time, button)').evaluateAll(
      (nodes) => [...new Set(nodes.map((node) => getComputedStyle(node).fontFamily))],
    );
    assert.equal(families.length, 1);
    assert.match(families[0], /^LoreDigits, .*Hiragino Sans/);
    for (const selector of ['[data-claim]', '[data-all]']) {
      assert(await page.locator(selector).evaluate((button) =>
        parseFloat(getComputedStyle(button).borderTopLeftRadius) >= button.offsetHeight / 2));
    }
    const primary = await style('[data-all]');
    assert.equal(primary[0], 'rgb(12, 56, 85)');
    assert.match(primary[2], /rgb\(201, 238, 255\)/);
    assert.equal((await style('[data-claim]'))[0], 'rgb(239, 248, 255)');
    for (const width of [390, 320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      assert(await page.locator('.gift-inbox').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
      await snap('gift-' + width);
    }
    await page.click('[data-claim]');
    await page.waitForSelector('.gift-empty');
    assert.equal(await page.locator('.gift-empty svg').evaluate(node => node.outerHTML), letter);
    await page.keyboard.press('Escape');
    assert(claimed);
    await home.locator('.wallet').getByText('1,300', { exact: true }).waitFor();
    await home.locator('[data-a="play:0"]').hover();
    assert.equal(await home.locator('.tier-peek').count(), 0);
    await snap('home');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
