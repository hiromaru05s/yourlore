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
let friendCount = 50;
let rankRequests = 0,
  claimed = false;
await page.addInitScript(() => {
  if (!localStorage.getItem('lore_lang')) localStorage.setItem('lore_lang', 'ja');
});
await apiFixture(page, (r) => {
  const p = new URL(r.url).pathname;
  if (p === '/api/expedition/save') return null;
  if (p === '/api/auth/me')
    return { user: { id: 'tier-qa', display: 'シーカー', credits: claimed ? 1500 : 1200, avatar: 'SEEKER_BLUE' } };
  if (p === '/api/social/friends')
    return {
      friends: Array.from({ length: friendCount }, (_, i) => ({
        id: 'test-' + (1234 + i),
        display: ['cheesecake', '星'.repeat(24), 'W'.repeat(24)][i] ?? 'テスト' + i,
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
        { userId: 'third', display: '月しずく', rank: 3, mmr: 1610, tier: 'gm', wins: 3, losses: 0 },
        { userId: 'fourth', display: '白夜', rank: 4, mmr: 1590, tier: 'gm', wins: 2, losses: 0 },
        { userId: 'tier-qa', display: 'シーカー', rank: 5, mmr: 1580, tier: 'gm', wins: 1, losses: 0 },
      ],
    };
  if (p === '/api/rewards/tutorial') return { offered: true, keys: [] };
  if (p === '/api/social/profile')
    return {
      profile: {
        id: 'tier-qa',
        display: 'シーカー',
        self: true,
        credits: claimed ? 1500 : 1200,
        created_at: Date.now(),
        wins: 1,
        losses: 0,
        mmr: 1580,
        tier: 'gm',
        rank: 5,
        season: '2026-10',
        recent: [],
      },
    };
  if (p === '/api/rewards/single')
    return { tutorial: true, normalMatches: 2, botClears: [], ariesCleared: false, read: [] };
  if (p === '/api/collection') {
    const dailyShop = {
      day: '2026-12-25',
      remaining: { STARTER_CHEST: 2 },
      cards: ['STARTER_CHEST'],
      serverNow: Date.now(),
      resetsAt: Date.now() + 86400000,
    };
    return {
      archive: { goals: [{ category: 'starter', id: 'one', current: 2, target: 3, kind: 'sets', claimed: false, earned: false }] },
      dailyShop,
      motionShop: dailyShop,
      credits: claimed ? 1500 : 1200,
      starterCards: { STARTER_CHEST: 2 },
      animated: {},
      effects: [],
      cosmetics: [],
    };
  }
  if (p === '/api/collection/season') {
    const items = ['days', 'duels', 'dailies'].map((kind) => ({
      kind,
      target: 3,
      xp: 40,
      progress: 1,
      claimed: false,
    }));
    const group = { start: '2026-12-25', items, paidItems: items };
    return {
      xp: claimed ? 300 : 160,
      taken: [0],
      serverNow: Date.now(),
      resetsAt: Date.now() + 86400000,
      quests: { daily: group, weekly: group },
      grantedXP: 0,
      granted: [],
      credits: claimed ? 1500 : 1200,
      orange: 0,
      premium: false,
      activity: { days: 1, duels: 1, dailies: 0 },
    };
  }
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
  const shellFrame = page.frameLocator('#mode-client');
  // Sample throughout transitions, including startup and the first
  // paint on return. Checking only the settled destination misses flashes.
  await page.evaluate(() => {
    window.oldHomeFrames = 0;
    function sample() {
      if (
        document.body.classList.contains('integrated') &&
        document.querySelector('.homeGallery')?.checkVisibility({ visibilityProperty: true })
      ) {
        window.oldHomeFrames++;
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  const start = page.locator('.rift-start');
  await start.waitFor();
  assert.equal(await page.locator('#startup progress').evaluate(el => el.value), 100);
  assert.equal(await page.locator('#nocturne-stage').evaluate(el => el.inert), true);
  assert.equal(await page.locator('.rift-meter').count(), 1);
  assert.equal(await start.innerText(), 'クリックでスタート');
  assert.equal(await page.locator('#startup .loading-dial').isVisible(), false);
  assert.equal(await page.locator('.rift-mana').count(), 0);
  assert.equal(await start.evaluate(el => getComputedStyle(el).fontWeight), '600');
  assert.equal(await start.evaluate(el => getComputedStyle(el).color), 'rgb(255, 255, 255)');
  assert.equal(await start.evaluate(el => el.tagName), 'SPAN');
  // Read just the moving plane. Neither the cue nor a changing percentage
  // should be able to satisfy this while the client is waiting for input.
  const skyFrame = (plane = '.rift-current') => page.locator('#startup ' + plane).evaluate(el => {
    const thumb = document.createElement('canvas');
    thumb.width = 160;
    thumb.height = 90;
    thumb.getContext('2d').drawImage(el, 0, 0, 160, 90);
    return thumb.toDataURL();
  });
  const beforeStart = await skyFrame();
  const rays = await skyFrame('.rift-rays');
  await page.waitForTimeout(360);
  assert.notEqual(await skyFrame(), beforeStart, 'The ready sky must stay alive');
  assert.notEqual(await skyFrame('.rift-rays'), rays, 'Shafts must evolve even at 100%');
  await start.click();
  await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor();
  assert.equal(await shellFrame.locator('#selection, [data-route=rebirth], #design').count(), 0);
  assert.equal(await page.locator('.home-entrance-stage,.screen-loader').count(), 0);
  const home = page.frameLocator('iframe[title="LORE HOME"]');
  await home.locator('.sigils').waitFor();
  assert.equal(await home.locator('.hints, kbd, .vision-focus, #observation').count(), 0);
  for (const action of ['mail', 'system', 'settings']) {
    const glyph = home.locator(`[data-a="${action}"] svg:not(.sigil-light)`);
    assert.equal(await glyph.getAttribute('viewBox'), '0 0 48 48');
    assert.equal(await glyph.getAttribute('fill'), 'currentColor');
    assert.equal(await glyph.getAttribute('aria-hidden'), 'true');
    assert.equal(await glyph.locator('path:not(.orbit-light path)').count(), { mail: 3, system: 2, settings: 1 }[action]);
  }
  await home.locator('#world').evaluate(async (world) => {
    const labels = [
      '.mode > span', '.rune-link span', '.foot span',
      '.player-label strong', '.company-title',
    ];
    for (const selector of [...labels, '.mode small']) {
      const el = world.querySelector(selector);
      const style = getComputedStyle(el);
      const subtitle = selector === '.mode small';
      const family = subtitle ? 'LoreDigits, Arial' : 'LoreDigits, Hiragino Sans';
      const weight = subtitle ? '700' : selector === '.mode > span' ? '900' :
        selector === '.foot span' ? '800' : '600';
      if (!style.fontFamily.replaceAll('"', '').startsWith(family) || style.fontWeight !== weight)
        throw new Error(`Unexpected HOME font on ${selector}: ${style.fontFamily} ${style.fontWeight}`);
      if (subtitle && Math.abs(parseFloat(style.letterSpacing) / parseFloat(style.fontSize) - 0.155) > 0.001)
        throw new Error('Unexpected HOME subtitle tracking');
      const faces = await document.fonts.load(`${weight} 16px "Noto Sans JP Variable"`, el.textContent);
      if (!faces.length) throw new Error(`Missing Noto Sans JP fallback for ${selector}`);
    }
  });
  const banner = home.locator('.feature2');
  const bill = banner.locator('.bill');
  assert.equal(await banner.innerText(), '');
  assert.equal(await banner.locator('button').count(), 3);
  assert.equal(await banner.locator('[data-a=pause], svg').count(), 0);
  for (const [index, action] of [[1, 'quests'], [0, 'pass']]) {
    const dot = banner.locator(`[data-a="news:${index}"]`);
    await dot.click();
    assert.equal(await dot.getAttribute('aria-pressed'), 'true');
    assert.equal(await bill.getAttribute('data-a'), action);
    assert.equal(await bill.getAttribute('aria-label'), await dot.getAttribute('aria-label'));
    assert(await dot.evaluate(el => getComputedStyle(el, '::before').borderRadius === '50%'));
  }
  // Resizing would otherwise move the mode list under the pointer left on a dot.
  await page.mouse.move(0, 0);
  const initialSize = page.viewportSize();
  const homeSizes = [];
  for (const [width, height, desktop] of [
    [1912, 954, true], [1440, 900, true], [390, 844, false],
  ]) {
    await page.setViewportSize({width, height});
    await home.locator('#world').evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const scales = {
      '.is-me': .74, '.home-sound': .88, '.right': .82, '.sigils': .81,
      '.company': .8, '.mode-list': .9, '.feature2': 1,
    };
    await home.locator('#world').evaluate((world, expected) => {
      for (const [selector, ratio] of Object.entries(expected)) {
        const el = world.querySelector(selector);
        if (!el.offsetWidth || Math.abs(el.getBoundingClientRect().width / el.offsetWidth - ratio) > .01)
          throw new Error('Unexpected HOME size on ' + selector);
      }
    }, desktop ? scales : { '.is-me': 1, '.mode-list': 1 });
    const modes = home.locator('.mode-list .mode-label');
    assert.equal(await modes.count(), 5);
    const values = await modes.evaluateAll(nodes => nodes.map(node => {
      const style = getComputedStyle(node);
      return {
        title: parseFloat(style.fontSize),
        line: parseFloat(style.lineHeight),
        base: parseFloat(getComputedStyle(node.parentElement).fontSize),
        subtitle: node.querySelector('small').getBoundingClientRect().height,
        width: node.getBoundingClientRect().width,
        space: node.parentElement.getBoundingClientRect().right - node.getBoundingClientRect().right,
        row: node.parentElement.getBoundingClientRect().height,
      };
    }));
    homeSizes.push({ width, height, cardTitle: ({1912: 29.24, 1440: 23.57, 390: 18.97})[width], row: values[0].row });
    for (const [i, value] of values.entries()) {
      assert(Math.abs(value.title - value.base * (i === 0 ? 1.84 : desktop ? 1.86 : 1.9)) < .02, JSON.stringify({width, i, value}));
      assert(Math.abs(value.line - value.title * 1.17) < .02, 'Title line box');
      assert(value.width > 0 && value.space >= 0, 'Title remains on the plate');
      assert.equal(value.subtitle > 0, i === 0, 'Only the selected mode has a subtitle');
      if (desktop) assert(Math.abs(value.row - height * .44 * .91 / 5) < .1, 'HOME mode row height');
    }
  }
  await page.setViewportSize(initialSize);
  const badge = home.locator('header .is-me');
  const volume = home.locator('.home-sound-range');
  const mute = home.locator('.home-sound-toggle');
  assert.equal(await badge.innerText(), 'シーカー');
  assert.equal(await badge.getAttribute('aria-description'), 'シーカー');
  assert.equal(await badge.locator('.player-exp,.player-level').count(), 0);
  await volume.fill('36');
  await volume.press('ArrowRight');
  assert.equal(await volume.inputValue(), '37');
  assert.equal(await page.evaluate(() => localStorage.getItem('lore_sfx')), '0.37');
  await mute.click();
  assert.equal(await volume.inputValue(), '0');
  assert.equal(await mute.getAttribute('aria-pressed'), 'true');
  await mute.click();
  assert.equal(await volume.inputValue(), '37');
  assert.equal(await mute.getAttribute('aria-pressed'), 'false');
  const initialHome = await page.locator('#nocturne-home').evaluateHandle((el) => el.contentDocument);
  await home.locator('[data-a="play:0"]').hover();
  assert.equal(await home.locator('.tier-peek').count(), 0);
  await home.locator('#world').evaluate(async (world) => {
    await document.fonts.ready;
    for (const selector of ['.shard', '.company-title b']) {
      const el = world.querySelector(selector);
      if (!getComputedStyle(el).fontFamily.startsWith('LoreDigits,'))
        throw new Error('Unexpected numeral family on ' + selector);
    }
    if (!performance.getEntriesByType('resource').some(r => r.name.endsWith('/fonts/card/exo2-digits-800-italic.woff2')))
      throw new Error('HOME did not request the shared Exo 2 subset');
  });
  await page.mouse.move(810, 400);
  await home.locator('.mode-list').evaluate(list => {
    for (const row of list.querySelectorAll('.mode')) {
      const plate = row.querySelector('.field');
      if ((getComputedStyle(plate).opacity === '1') !== (row.ariaPressed === 'true'))
        throw Error('Wrong mode plate');
      if (getComputedStyle(plate).pointerEvents !== 'none') throw Error('Decoration captures input');
      const {left, right, top, height} = row.getBoundingClientRect();
      const hit = x => document.elementFromPoint(x, top + height / 2)?.closest('.mode');
      if (hit(left + 12) !== row || hit(right - 12) !== row || hit(right + 28))
        throw Error('Unexpected HOME mode hit area for ' + row.dataset.a);
    }
  });
  await page.screenshot({ path: out + '/client.jpg' });
  const roster = home.locator('.company');
  await home.locator('.crest-person').last().waitFor();
  assert.equal(await home.locator('.crest-person').count(), 50);
  const rosterTop = await roster.evaluate((el) => el.getBoundingClientRect().top);
  assert(
    await roster.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const controls = document.querySelector('.utilities').getBoundingClientRect();
      return box.top >= controls.bottom && box.top < innerHeight * 0.2 && box.right > innerWidth * 0.9;
    }),
  );
  assert(
    await roster
      .locator('.player-label strong')
      .evaluateAll((labels) =>
        labels.every(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.getBoundingClientRect().bottom <= el.closest('button').getBoundingClientRect().bottom + 1,
        ),
      ),
  );
  await home.locator('.crest-person').last().click();
  assert(await home.locator('[data-op=challenge]').isDisabled());
  const friendPanel = home.locator('#friend-actions');
  await friendPanel.evaluate((el) => {
    const style = getComputedStyle(el);
    if (
      style.borderRadius !== style.getPropertyValue('--lore-panel-radius').trim() ||
      style.backgroundImage.includes('url(') || !style.backgroundImage.includes('linear-gradient') ||
      !style.backdropFilter.includes('blur(5px)') ||
      style.clipPath !== 'none'
    )
      throw new Error('Expected the shared translucent panel on the friend menu');
    const band = getComputedStyle(el.querySelector('.friend-primary'), '::before');
    if (band.backgroundImage === 'none' || band.borderRadius !== style.getPropertyValue('--lore-button-radius').trim())
      throw new Error('Expected one rounded track behind the three primary actions');
    const sky = getComputedStyle(el.querySelector('.contact-head'), '::before').backgroundImage;
    if (!sky.includes('friendMoon')) throw new Error('Missing moonlit friend landscape');
    const buttons = [...el.querySelectorAll('[data-op]')];
    if (buttons.length !== 5 || buttons.some((b) => b.clientHeight < 40 || b.scrollWidth > b.clientWidth + 1))
      throw new Error('Friend actions must fit their labels and touch targets');
    const rects = buttons.map((b) => b.getBoundingClientRect());
    if (
      rects.slice(0, 3).some((r) => r.top !== rects[0].top) ||
      rects.slice(3).some((r) => r.top < rects[0].bottom || r.top !== rects[3].top)
    )
      throw new Error('Expected three primary actions above the management row');
  });
  await page.keyboard.press('ArrowRight');
  const focusedMessage = friendPanel.locator('[data-op=message]:focus');
  await focusedMessage.waitFor();
  assert(await focusedMessage.evaluate((el) => getComputedStyle(el, '::after').backgroundImage.includes('gradient')));
  await page.keyboard.press('ArrowRight');
  await friendPanel.locator('[data-op=remove]:focus').waitFor();
  await home.locator('.dismiss-friend').click();
  await home.locator('.friend-stack').evaluate((el) => (el.scrollTop = 0));
  await home.locator('.home-sky canvas').last().waitFor();
  // The optional ore is the only foreground image outside the gallery.
  const accents = await home.locator('.scene img:not(.sky-library img)').evaluateAll(images =>
    images.map(image => image.closest('.rift-ore') && new URL(image.src).pathname));
  assert(accents.length <= 1 && accents.every(src => /^\/art\/home\/rift\/RIFT_(MATTER|METALIGHT)\.png$/.test(src)));
  await home.locator('.crest-person').first().waitFor();
  assert.match(await home.locator('.wallet').innerText(), /1,200/);
  await home.locator('[data-a="play:3"]').click();
  await page.locator('.locked-notice > span').waitFor();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  const mail = home.locator('.sigils [data-a=mail]');
  await mail.hover();
  assert.equal(await home.locator('.lore-feedback').count(), 0);
  const shine = mail.locator('.sigil-light');
  assert.equal(await mail.evaluate(b => getComputedStyle(b).outlineStyle), 'none');
  await shine.evaluate(el => Promise.allSettled(el.getAnimations({subtree:true}).filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)));
  assert.equal(await shine.evaluate(el => getComputedStyle(el).opacity), '1');
  const hoverLight = await shine.locator('.arc').first().boundingBox();
  const modeCenters = () => home.locator('.mode > .glyph').evaluateAll(nodes =>
    nodes.map(node => {
      const r = node.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }),
  );
  const centers = await modeCenters();
  assert.equal(centers.length, 5);
  const checkCaptions = async active => {
    const blade = home.locator('#delivery[data-kind="' + active + '"] .blade');
    assert.equal(await blade.locator('.folio-ticks[aria-hidden=true] .tick09:visible').count(), 4);
    await blade.evaluate(el => {
      if (innerWidth <= innerHeight) return;
      const sheet = document.querySelector('.gift-inbox[open]');
      const gain = innerWidth * 0.024;
      const width = innerWidth <= 1180 ? innerWidth * 0.536 : Math.min(innerWidth * 0.533, 1040);
      if (Math.abs(sheet.offsetWidth - width - gain) > 1) throw Error('Unexpected HOME 02 width');
      const clip = getComputedStyle(el).clipPath;
      const run = Math.min(innerWidth * 0.09, innerHeight * (innerHeight <= 600 ? 0.567 : 0.707) * Math.tan(Math.PI / 18));
      const top = parseFloat(clip.slice('polygon('.length));
      if (!Number.isFinite(top) || Math.abs(top - (innerWidth * 0.3215 + run)) > 1) throw Error('Unexpected HOME 02 bevel');
    });
    const state = await home.locator('.sigils .rune-link').evaluateAll(links => links.map(b => [
      b.dataset.a, b.getAttribute('aria-expanded'), getComputedStyle(b.querySelector('span')).fontWeight,
    ]));
    assert.equal(state.length, 4);
    assert.deepEqual(state.filter(([, , weight]) => weight === '900'), [[active, 'true', '900']]);
    assert(state.every(([key, , weight]) => key === active || weight === '600'));
  };
  await mail.click();
  await home.locator('.gift-inbox[open] [data-tab]').first().waitFor();
  await checkCaptions('mail');
  assert.equal(await home.locator('.gift-inbox [data-close]').count(), 0);
  assert((await modeCenters()).every(([x, y], i) =>
    Math.abs(y - centers[i][1]) < 1 && Math.abs(x - centers[i][0]) < 18), 'Compact navigation stays aligned');
  assert.equal(await home.locator('.mode-label:visible').count(), 0);
  assert.equal(await home.locator('#delivery .blade .facets').count(), 0);
  await home.locator('#delivery .blade').evaluate(el => {
    const face = getComputedStyle(el, '::before');
    if (!face.backgroundImage.includes('flash/mail.webp') || getComputedStyle(el).opacity !== '1' ||
      !getComputedStyle(el).clipPath.startsWith('polygon')) throw Error('Missing white mail sheet');
  });
  assert.equal(await home.locator('.mode > .glyph:visible').count(), 5);
  assert.equal(await mail.locator('.seal').count(), 1);
  await shine.evaluate(el => Promise.allSettled(el.getAnimations({subtree:true})
    .filter(a => a.animationName === 'sealLand').map(a => a.finished)));
  const selectedLight = await shine.locator('.arc').first().boundingBox();
  assert(hoverLight.height < selectedLight.height && hoverLight.x < selectedLight.x);
  // The angled margin is part of the sheet, even outside the content box.
  const edge = await home.locator('#delivery .blade').evaluate(el => {
    const box = document.querySelector('.gift-inbox[open]').getBoundingClientRect();
    const y = Math.round(innerHeight / 2);
    for (let x = 0; x < box.left; x += 4) if (document.elementFromPoint(x, y) === el) return {x, y};
  });
  assert(edge);
  await page.mouse.click(edge.x, edge.y);
  await page.mouse.move(20, 20);
  await page.waitForTimeout(820);
  assert.equal(await home.locator('.gift-inbox[open]').count(), 1);
  assert.equal(await home.locator('.sleeve09:visible').count(), 4);
  await page.mouse.click(20, 20);
  await home.locator('.gift-inbox').waitFor({state:'detached'});
  await mail.click();
  await home.locator('.gift-inbox[open]').waitFor();
  await home.locator('.sigils [data-a=achievements]').click();
  await home.locator('.gift-inbox.achievements .orbit-item').first().waitFor();
  await checkCaptions('achievements');
  assert.equal(await home.locator('.gift-inbox[open]').count(), 1);
  assert.equal(await home.locator('#delivery .flight:not(.depart) img').getAttribute('src'), '/art/home/flash/spica.webp');
  assert.equal(await home.locator('.gift-inbox.achievements [data-details]:visible').count(), 1);
  assert((await modeCenters()).every(([x, y], i) =>
    Math.abs(y - centers[i][1]) < 1 && Math.abs(x - centers[i][0]) < 18), 'Compact navigation stays aligned');
  assert.equal(await home.locator('.seal').count(), 1);
  await home.locator('.sigils [data-a=quests]').click();
  const questPanel = home.locator('.gift-inbox.quests');
  await questPanel.locator('[data-section="1"]').click();
  await questPanel.locator('.orbit-prize').filter({hasText: 'XP'}).first().waitFor();
  assert.equal(await questPanel.locator('[data-replace]').count(), 0);
  await questPanel.locator('[data-section="0"]').click();
  await questPanel.locator('[data-take]').first().click();
  await home.locator('.gift-inbox.quests .orbit-item.taken').waitFor();
  const guildmaster = home.locator('#delivery .flight:not(.depart) img');
  assert.equal(await guildmaster.getAttribute('src'), '/art/home/flash/guildmaster-contract.webp');
  await guildmaster.evaluate((img) => img.decode());
  const portrait = await guildmaster.evaluate((img) => {
    const actor = img.closest('.flight');
    const sheet = actor.closest('#delivery').querySelector('.field');
    return {
      inFront: Number(getComputedStyle(actor).zIndex) > Number(getComputedStyle(sheet).zIndex),
      masks: [actor, img.closest('.parallax')].map((node) => getComputedStyle(node).maskImage),
    };
  });
  assert.deepEqual(portrait, { inFront: true, masks: ['none', 'none'] });
  await checkCaptions('quests');
  assert(claimed);
  assert.match(await home.locator('.wallet').innerText(), /1,500/);
  await page.keyboard.press('Escape');
  await home.locator('.gift-inbox').waitFor({state:'detached'});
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
  await home.locator('.foot [data-a=home]').click();
  await home.locator('.foot [data-a=cards]').click();
  assert.equal(await home.locator('.mode').first().evaluate(el => getComputedStyle(el, '::before').content), 'none');
  const doors = page.locator('.folio-door');
  // The entrance rotates each button in perspective, changing its bounding box.
  await doors.first().waitFor();
  // Image decode can defer the turn until after getAnimations() first returns [].
  // The entrance releases its inline opacity on completion or cancellation.
  await page.waitForFunction(() => {
    const tiles = [...document.querySelectorAll('.folio-door')];
    return tiles.length === 2 && tiles.every(tile => !tile.style.opacity);
  });
  for (const size of [
    ...homeSizes,
    { width: 320, height: 568 },
    { width: 568, height: 320 },
  ]) {
    const { width, height } = size;
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const choices = await doors.evaluateAll(nodes => nodes.map(node => {
      const rect = node.getBoundingClientRect();
      const type = node.querySelector('.folio-type');
      const star = node.querySelector('.folio-ray').getBoundingClientRect();
      return {
        row: rect.height,
        title: parseFloat(getComputedStyle(type.querySelector('strong')).fontSize),
        subtitle: parseFloat(getComputedStyle(type.querySelector('small')).fontSize),
        fits: type.getBoundingClientRect().right < star.left && star.right < rect.right,
      };
    }));
    assert.equal(choices.length, 2);
    for (const choice of choices) {
      assert(choice.fits && choice.subtitle >= 10, 'Keep both labels clear of the trailing star');
      if (size.cardTitle) {
        assert(Math.abs(choice.title - size.cardTitle) < .1, 'Keep the card hub typography independent of the HOME redesign');
        assert(Math.abs(choice.row - size.row * 1.25) < .1, 'Card row at 125% of the HOME row ' + JSON.stringify({size,choice}));
      } else {
        assert(choice.row >= 44 && choice.row <= 66, 'Compact, tappable card choices');
      }
    }
  }
  await page.setViewportSize(initialSize);
  const checkChoice = async index => {
    await page.locator(index ? '.folio-deck' : '.folio-cards').waitFor();
    const styles = await doors.locator('.folio-legend').evaluateAll(async labels => {
      await Promise.allSettled(labels.flatMap(el => el.getAnimations({ subtree: true })).map(a => a.finished));
      return labels.map(el => {
        const band = getComputedStyle(el, '::before');
        return { image: band.backgroundImage, opacity: band.opacity, base: getComputedStyle(el).backgroundImage };
      });
    });
    assert(styles[index].image.includes('rgba(59, 151, 242, 0.16)'), 'Keep the card tab tint');
    assert.equal(styles[index].base, 'none', 'Do not stack the old fill under the band');
    assert.equal(styles[index].opacity, '1');
    assert.equal(styles[1 - index].opacity, '0', 'Only the selected row reflects');
  };
  await doors.first().hover();
  await checkChoice(0);
  await doors.last().hover();
  await checkChoice(1);
  await doors.last().press('ArrowUp');
  await checkChoice(0);
  await doors.first().press('ArrowDown');
  await checkChoice(1);
  await page.locator('.folio-lineup img').evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.screenshot({ path: out + '/client-cards.jpg' });
  await page.locator('.folio-door').last().click();
  await page.locator('.deck-banner').first().click();
  await page.waitForSelector('#deckCur');
  await page.waitForTimeout(380);
  await page.screenshot({ path: out + '/client-deck.jpg' });
  await home.locator('.foot [data-a=home]').click();
  // Exercise the real router with fixtures only. All checks precede any
  // purchase, deletion or outbound invitation.
  const dock = home.locator('.foot button');
  async function unified(selector) {
    await page.locator(selector).first().waitFor();
    await dock.first().waitFor();
    assert.equal(await dock.count(), 4);
    assert.equal(
      await page.locator('.lounge-rail:visible,.lounge-topbar:visible,#mode-client:visible').count(),
      0,
      selector,
    );
    assert.equal(await page.locator('#app').evaluate((el) => el.clientWidth === innerWidth), true, selector);
  }
  assert(await page.locator('#nocturne-home').evaluate((el, doc) => el.contentDocument === doc, initialHome));
  await initialHome.dispose();
  await home.locator('[data-a=settings]').click();
  await shellFrame.locator('#prefs[open]').waitFor();
  assert.equal(await page.locator('#nocturne-home').count(), 1);
  await shellFrame.locator('#prefs [data-close]').click();
  await home.locator('[data-a=friends]').click();
  await unified('.fr-row');
  await page.locator('[data-rm]').first().click();
  const danger = page.locator('.modal .btn-danger');
  assert(
    await danger.evaluate((el) => {
      const [r, g, b] =
        getComputedStyle(el)
          .backgroundImage.match(/rgba?\((\d+), (\d+), (\d+)/)
          ?.slice(1)
          .map(Number) ?? [];
      return r > g && r > b;
    }),
  );
  await page.locator('.modal .btn-ghost').click();
  await dock.first().click();
  await home.locator('[data-a=profile]').click();
  await unified('.pr-feed');
  await page.locator('.pf-tab[data-tab=settings]').click();
  assert.equal(await page.locator('#vol').inputValue(), '37');
  await page.locator('#vol').fill('63');
  assert.equal(await volume.inputValue(), '63');
  await page.locator('#langSel').selectOption('en');
  await page.locator('.archive-bar strong').filter({ hasText: 'Profile' }).waitFor();
  await page.locator('#langSel').selectOption('ja');
  await dock.last().click();
  await unified('.ladder-nearby');
  async function checkStanding() {
    await page.locator('#lbList:not([aria-busy]) .ladder-you').waitFor();
    const sheet = page.locator('.ladder-rows');
    await sheet.evaluate(el => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const edge = await sheet.evaluate(sheet => {
      const ink = getComputedStyle(sheet, '::before');
      if (!/^polygon\([1-9].*?, 100% 0px, 100% 100%, 0px 100%/.test(ink.clipPath) ||
          ink.backgroundImage === 'none' || getComputedStyle(sheet).clipPath !== 'none')
        throw Error('Standings need one continuous sloped left edge and a straight right edge');
      for (const row of sheet.querySelectorAll('.ladder-line')) {
        const plate = getComputedStyle(row, '::before');
        if (getComputedStyle(row).clipPath !== 'none' || !plate.clipPath.startsWith('polygon('))
          throw Error('Only the backing of the row should be cut');
        if (!row.matches('article:not(.ladder-you)')) continue;
        if (plate.left !== ink.left || parseFloat(plate.getPropertyValue('--rank-y')) !== row.offsetTop)
          throw Error('The hover wash must align with the full sheet');
      }
      const row = sheet.querySelector('article:not(.ladder-you)').getBoundingClientRect();
      const box = sheet.getBoundingClientRect();
      const y = row.top + row.height / 2;
      const run = sheet.closest('.ladder-all') ? Math.min(box.height, innerHeight / 2) : box.height;
      const cut = parseFloat(ink.clipPath.slice('polygon('.length));
      const x = box.left + parseFloat(ink.left) + cut * Math.max(0, 1 - (y - box.top) / run);
      return { x, y };
    });
    const first = sheet.locator('article:not(.ladder-you)').first();
    await page.mouse.move(edge.x + 3, edge.y);
    assert(await first.evaluate(el => el.matches(':hover') &&
      getComputedStyle(el, '::before').backgroundColor !== 'rgba(0, 0, 0, 0)'), 'Light the sloped margin');
    await page.mouse.move(edge.x - 3, edge.y);
    assert(!await first.evaluate(el => el.matches(':hover')), 'Leave the sky outside the sheet inactive');
    const button = page.locator('#ladder-toggle');
    assert(await button.evaluate(el => el.scrollWidth <= el.clientWidth && !!el.querySelector('svg')));
  }
  await checkStanding();
  await page.locator('#ladder-toggle').click();
  await page.locator('.ladder-all').waitFor();
  await checkStanding();
  await dock.nth(2).click();
  await unified('.dailyItem');
  await page.locator('[data-go="card:STARTER_CHEST"]').waitFor();
  await page.locator('[data-go="card:motion~STARTER_CHEST"]').waitFor();
  const expectLockedPass = async (button) => {
    const notice = page.locator('.locked-notice > span');
    await button.click();
    await notice.waitFor();
    assert.equal(await notice.textContent(), 'パスは準備中です');
    assert.equal(await home.locator('.gift-inbox.pass').count(), 0);
    assert.equal(await page.locator('.passOffer,.passProgress,#homeSeasonPass[data-claimable]').count(), 0);
    await notice.waitFor({ state: 'detached' });
  };
  const promotion = page.locator('button.pass[data-go=pass]');
  assert.match(await promotion.innerText(), /準備中/);
  await expectLockedPass(promotion);
  await expectLockedPass(page.locator('.tab[data-go=pass]'));
  await page.locator('.dailyItem').first().waitFor();
  await dock.first().click();
  await expectLockedPass(home.locator('.sigils [data-a=pass]'));
  await banner.locator('[data-a="news:0"]').click();
  await expectLockedPass(banner.locator('.bill[data-a=pass]'));
  await home.locator('.sigils [data-a=quests]').click();
  await home.locator('.gift-inbox.quests[open]').press('ArrowRight');
  await home.locator('.gift-inbox.achievements[open]').press('ArrowLeft');
  await home.locator('.gift-inbox.quests[open]').press('Escape');
  await home.locator('header [data-a=system]').click();
  const guide = page.locator('#guide-page');
  await guide.locator('.choices').waitFor();
  assert.equal(await guide.locator('.choice').count(), 3);
  await guide.locator('[data-go=book]').click();
  await guide.locator('[data-go=inspect]').click();
  const zoomClose = page.locator('#zoomOverlay .inspect-close');
  assert.equal(await zoomClose.locator('svg').evaluate(el => el.outerHTML),
    await guide.locator('.close svg').evaluate(el => el.outerHTML));
  await zoomClose.click();
  await guide.locator('[data-go=rules]').click();
  await guide.locator('input').fill('アチューン');
  await guide.locator('summary').first().waitFor();
  await guide.locator('.close').click();
  await guide.waitFor({state:'detached'});
  await page.locator('#nocturne-stage:not([inert])').waitFor();
  assert.equal(await page.locator('.ss-training').count(), 0);
  friendCount = 1;
  await dock.first().click();
  await home.locator('.crest-person').first().waitFor();
  // HOME paints synchronously with the last contacts, then refreshes them.
  await home.locator('.crest-person').nth(1).waitFor({ state: 'detached' });
  assert.equal(await home.locator('.crest-person').count(), 1);
  assert.equal(await roster.evaluate((el) => el.getBoundingClientRect().top), rosterTop);

  assert.equal(await home.locator('[data-a=picker]').count(), 0);
  assert.equal(await volume.inputValue(), '63');
  await home.locator('[data-a=settings]').press('Escape');
  await home.locator('[data-a="play:0"]').click();
  await unified('#matchPrep');
  await dock.first().click();
  await home.locator('.sigils').waitFor();
  // Catch transient geometry changes, duplicate selections and remounts
  // during actual clicks, including the first frame after navigation.
  for (const [width, height] of [[1366, 768], [390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await home.locator('#world').evaluate(async (world) => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      // The rail stays fixed while the four buttons trade width inside it.
      const nodes = [...world.querySelectorAll('header, .is-me, .home-sound, .coin, .utility, .foot')];
      const buttons = [...world.querySelectorAll('.foot button')];
      if (world.querySelector('.foot > .rail .tick09')) throw Error('Unexpected marks on the navigation rail');
      if (buttons.some(button => button.querySelectorAll('.dock .tick09').length !== 4))
        throw Error('Expected four marks on each selection plate');
      // Sample inside the lower bevel across the former step on the rail and all four plates.
      for (const [selector, y] of [['.rail > path:nth-child(2)', 64], ['.dock .paper09', 69], ['.dock .base09', 71]]) {
        const paths = world.querySelectorAll('.foot ' + selector);
        if (paths.length !== (selector.startsWith('.rail') ? 1 : 4)) throw Error('Missing dock geometry');
        for (const path of paths) {
          const width = path.ownerSVGElement.viewBox.baseVal.width;
          for (const x of [0.14, 0.42, 0.68, 0.8]) {
            const inside = offset => path.isPointInFill(new DOMPoint(width * x, y + offset));
            if (!inside(0) || inside(3)) throw Error('Discontinuous lower edge on ' + selector);
          }
        }
      }
      const measure = () => nodes.map(el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return [x,y,width,height];
      });
      const initial = JSON.stringify(measure());
      const state = window.dockCheck = { errors: [], frames: 0, stopped: false };
      function sample() {
        if (state.stopped) return;
        state.frames++;
        const current = JSON.stringify(measure());
        if (initial !== current) state.errors.push('Moved or replaced controls');
        const marks = buttons.filter(button => getComputedStyle(button.querySelector('.dock')).opacity === '1');
        if (marks.length !== 1 || marks[0].ariaCurrent !== 'page') state.errors.push('Unexpected dock highlight');
        for (const button of buttons) {
          if (button.matches('[aria-current],:hover,:focus-visible')) continue;
          const hint = getComputedStyle(button.querySelector('span'));
          if (hint.visibility !== 'hidden' && Number(hint.opacity) > 0)
            state.errors.push('Stale tab label above ' + button.dataset.a);
        }
        if (buttons.some(el => !el.isConnected || el.offsetHeight < 40 || el.offsetWidth < 40))
          state.errors.push('Missing or undersized tab');
        if (!state.errors.length) requestAnimationFrame(sample);
      }
      sample();
    });
    // The upper panels used to shrink and lower the entire dock until exit.
    const rail = home.locator('#world > .foot');
    assert.equal(await rail.evaluate(el => getComputedStyle(el).scale), '0.9');
    await mail.click();
    await home.locator('.gift-inbox[open]').waitFor();
    await page.keyboard.press('Escape');
    await home.locator('body:not([data-mail])').waitFor();
    for (const [key, target] of [
      ['cards', '.folio-door'], ['shop', '.dailyItem'], ['rank', '.ladder-nearby'], ['home', '.homeGallery'],
    ]) {
      await home.locator('.foot [data-a=' + key + ']').click();
      await page.locator(target).first().waitFor({ state: 'attached' });
      const selected = home.locator('.foot [data-a=' + key + '][aria-current=page]');
      await selected.waitFor();
      await selected.evaluate(async tab => {
        await Promise.all(tab.getAnimations().filter(a => a.transitionProperty === 'flex-basis').map(a => a.finished));
        const others = [...tab.parentElement.querySelectorAll('button')].filter(el => el !== tab);
        if (!others.every(el => el.offsetWidth < tab.offsetWidth)) throw Error('Tab failed to expand');
        // The label stays at native size after the rail has opened.
        const label = tab.querySelector('span');
        if (label.getAnimations().some(a => a.effect.getTiming().iterations === Infinity)) throw Error('Looping label');
        const style = getComputedStyle(label);
        if (style.backgroundClip === 'text' || style.color !== 'rgb(9, 25, 48)') throw Error('Expected navy label');
        const box = tab.getBoundingClientRect(), ink = label.getBoundingClientRect();
        const rankSize = matchMedia('(orientation: portrait)').matches ? 0.9 : 1.035;
        if (Math.abs(parseFloat(style.fontSize) / parseFloat(getComputedStyle(tab).fontSize) - rankSize) > 0.001)
          throw Error('Expected ranking font size on ' + label.textContent);
        // Compare the unscaled icon and label with the midpoint of the two sloped white edges.
        const icon = tab.querySelector('.dock-mark');
        const center = (icon.offsetLeft + label.offsetLeft + label.offsetWidth) / 2;
        const plate = tab.querySelector('.dock').getBoundingClientRect();
        const whiteCenter = plate.left + plate.width * (8.5 + 197) / (2 * 218);
        if (Math.abs(box.left + center * box.width / tab.offsetWidth - whiteCenter) > 1)
          throw Error('Off-center navigation content: ' + label.textContent);
        if (ink.right > box.right - 4 || ink.top < box.top + 4 || ink.bottom > box.bottom - 4 ||
            ink.left < box.left) throw Error('Clipped label: ' + label.textContent);
      });
      assert.equal(await page.locator('.lounge-rail:visible,.lounge-topbar:visible,.archive-dock,#mode-client:visible').count(), 0);
      const hint = home.locator('.foot button:not([aria-current])').first();
      await hint.hover();
      const bounds = await hint.evaluate(async button => {
        const label = button.querySelector('span');
        await Promise.all(label.getAnimations().map(a => a.finished));
        await new Promise(requestAnimationFrame);
        const rect = label.getBoundingClientRect();
        return [rect.top, rect.bottom, button.closest('nav').getBoundingClientRect().top];
      });
      assert(bounds[1] < bounds[2], 'Hover label must be above the rail on ' + key);
      if (key !== 'home') {
        const edge = await page.locator('#nocturne-stage').evaluate(el => parseFloat(el.style.getPropertyValue('--tip-top')));
        assert(edge <= bounds[0], 'Expose the tooltip above the iframe clip on ' + key);
      }
      await page.mouse.move(width / 2, height / 2);
      if (key === 'shop') {
        const back = await page.locator('#marketStage > header .back').boundingBox();
        const help = await page.locator('[data-go=help]').boundingBox();
        assert(back.x + back.width <= help.x, 'Market actions overlap');
        assert.equal(await page.locator('#marketStage > footer').evaluate(el => getComputedStyle(el).borderTopWidth), '0px');
        await home.locator('[data-a="money:0"]').click();
        await page.locator('#marketDialog[open]').waitFor();
        await page.keyboard.press('Escape');
        await page.locator('#marketDialog[open]').waitFor({state: 'detached'});
        assert.equal(await page.locator('.dailyItem').count(), 2);
        await page.locator('nav [data-go=starter]').click();
        await page.locator('[data-go="filter:2"]').click();
        assert.equal(await page.locator('.entries [data-go^="pick:motion~"]').count(), 1);
        await page.locator('[data-go=plus]').click();
        await page.locator('[data-go="order:motion~STARTER_CHEST:2"]').click();
        await page.locator('#marketDialog [data-go="buy:motion~STARTER_CHEST:2"]').waitFor();
        await page.locator('#marketDialog [data-go=cancel]').click();
        await page.locator('nav [data-go=gallery]').click();
        await page.locator('[data-go="series:2"]').click();
        await page.locator('[data-go="part:2"]').click();
        await page.locator('.shop-board-dialog [data-view=grave][aria-pressed=true]').waitFor();
        await page.locator('.shop-board-dialog [data-close]').click();
      }
    }
    const check = await home.locator('#world').evaluate(() => {
      window.dockCheck.stopped = true;
      return window.dockCheck;
    });
    assert.deepEqual(check.errors, [], 'Shared HUD at ' + width + 'x' + height + ': ' + check.errors);
    assert(check.frames > 4);
    console.log(width + 'x' + height, check.frames, 'stable frames');
  }
  console.log(
    'HUD, gifts, quests, decks, friends, settings, rankings, market, pass, training and direct HOME OK',
    errors,
  );
  assert.equal(await page.evaluate(() => window.oldHomeFrames), 0);
  assert.deepEqual(errors, []);
} finally {
  await page.screenshot({ path: out + '/client-end.jpg' });
  await browser.close();
}
