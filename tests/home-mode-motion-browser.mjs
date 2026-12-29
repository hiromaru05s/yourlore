import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5274';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => localStorage.setItem('lore_lang', 'ja'));
await apiFixture(page, ({ url }) => {
  switch (new URL(url).pathname) {
    case '/api/auth/me':
      return { user: { id: 'star-test', display: 'シーカー', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE' } };
    case '/api/expedition/save': return null;
    case '/api/rank/me':
      return { rating: { season: '2026-12', mmr: 1835, tier: 'diamond', rank: 5, wins: 2, losses: 1 } };
    default:
      return { ok: true, country: 'JP', items: [], entries: [], friends: [], incoming: [], outgoing: [], challenges: [], keys: [], bot: {} };
  }
});

const home = page.frameLocator('#nocturne-home');
const list = home.locator('.mode-list');
const rows = list.locator('.mode');
const check = async i => {
  assert.deepEqual(await list.locator('[aria-pressed=true]').evaluateAll(els => els.map(el => el.dataset.a)), ['play:' + i]);
  assert.equal(await home.locator('.scene .sky-library img').count(), 9);
  assert.equal(await home.locator('.scene .home-sky').count(), 1);
  assert.equal(await home.locator('#world > .sky-front').count(), 1);
};
const shot = async name => {
  if (process.env.LORE_TEST_OUT) await page.screenshot({ path: process.env.LORE_TEST_OUT + '/star-' + name + '.jpg', quality: 94 });
};
try {
  await page.goto(origin);
  await page.locator('.rift-start').tap();
  await page.locator('#startup').waitFor({state: 'detached'});
  await rows.first().waitFor();
  assert.equal(await home.locator('.tier-peek').count(), 0);
  await check(0);
  const front = home.locator('#world > .sky-front');
  assert(await front.evaluate(canvas => {
    const css = getComputedStyle(canvas);
    const dock = getComputedStyle(document.querySelector('.foot'));
    return css.pointerEvents === 'none' && Number(css.zIndex) < Number(dock.zIndex);
  }), 'Keep the selected dock above the non-interactive Rift dust');
  const current = home.locator('.foot [aria-current=page] span');
  assert(await current.evaluate(el => {
    const tab = el.closest('button');
    const rail = tab.closest('nav');
    const marks = [...tab.querySelectorAll('.tick09')];
    return rail.querySelector('.rail') && getComputedStyle(tab.querySelector('.dock')).opacity === '1' &&
      getComputedStyle(el).color === 'rgb(9, 25, 48)' && getComputedStyle(el).backgroundImage === 'none' &&
      marks.length === 4 && marks.every(mark => getComputedStyle(mark).transform === 'none' && !mark.getAnimations().length);
  }));
  const cardLabel = home.locator('.foot [data-a=cards] span');
  assert.equal(await cardLabel.evaluate(el => getComputedStyle(el).opacity), '0');
  await home.locator('.foot [data-a=cards]').hover();
  await cardLabel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
  assert.equal(await cardLabel.evaluate(el => getComputedStyle(el).opacity), '1');
  await cardLabel.evaluate(el => {
    const help = document.querySelector('.utilities [data-a=system] > span');
    const tip = getComputedStyle(el), reference = getComputedStyle(help);
    for (const property of ['fontFamily', 'fontWeight', 'fontSynthesis', 'backgroundColor', 'color', 'backgroundImage']) {
      if (tip[property] !== reference[property]) throw Error('Caption mismatch: ' + property);
    }
    if (tip.fontWeight !== '800' || tip.clipPath !== 'none' || parseFloat(tip.webkitTextStrokeWidth) !== 0 ||
        Math.abs(parseFloat(tip.letterSpacing) / parseFloat(tip.fontSize) - .03) > .001 ||
        Math.abs(el.getBoundingClientRect().height / help.getBoundingClientRect().height - 1) > .01)
      throw Error('Expected the dock caption to match the size of the help caption');
    const button = el.closest('button');
    const glow = getComputedStyle(button, '::before');
    if (glow.clipPath !== 'none' || !glow.backgroundImage.includes('radial-gradient') ||
        Math.abs(parseFloat(glow.width) - button.offsetWidth) > 1)
      throw Error('The hover light should taper across the full tab');
  });
  // Reversing direction cancels the previous three tracks and moves the white plate immediately.
  await rows.nth(1).hover();
  await rows.nth(4).hover();
  await check(4);
  assert(await rows.last().evaluate(el => el.getAnimations({subtree: true}).some(a => a.animationName === 'look09')));
  for (const i of [3, 2, 1, 0]) await rows.nth(i).hover();
  await page.waitForTimeout(500);
  await check(0);
  await list.evaluate(el => {
    const first = el.querySelector('button');
    const next = el.querySelectorAll('button')[1];
    next.focus();
    const tracks = next.getAnimations({subtree: true}).filter(a => a.constructor === Animation);
    assertMotion('.paper09', 200);
    assertMotion('.glyph', 225);
    assertMotion('small', 215, 36);
    function assertMotion(selector, duration, delay = 0) {
      if (!tracks.some(a => a.effect.target.matches(selector) &&
        a.effect.getTiming().duration === duration && a.effect.getTiming().delay === delay))
        throw Error('Missing selection feedback on ' + selector);
    }
    first.focus();
    if (tracks.some(a => a.playState !== 'idle')) throw Error('Stale selection animation');
  });
  assert.equal(await list.locator('.field').count(), 5);
  assert(await list.locator('.field .paper09').evaluateAll(paths => paths.every(path =>
    !path.isPointInFill(new DOMPoint(10, 9)) && path.isPointInFill(new DOMPoint(10, 65)) &&
    path.isPointInFill(new DOMPoint(23, 9)))), 'Expanded plates have a slanted leading edge');
  await shot('rank');
  await page.mouse.move(800, 440);
  await rows.nth(1).focus();
  await page.keyboard.press('ArrowDown');
  await check(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await rows.nth(3).tap();
  await page.locator('#leagueNotice[open]').waitFor();
  await page.keyboard.press('Escape');
  await check(3);
  await page.waitForTimeout(500);
  await shot('mobile');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await rows.last().focus();
  assert.equal(await current.evaluate(el => el.getAnimations().length), 0);
  await check(4);
  assert.equal(await list.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1366, height: 768 });
  await home.locator('.foot [data-a=cards]').click();
  const hub = page.locator('.card-hub[data-folio]');
  const doors = hub.locator('.folio-door');
  const previews = hub.locator('.folio-touch button');
  const checkChoice = async index => {
    assert.equal(await hub.getAttribute('data-preview'), String(index));
    assert.equal(await previews.nth(index).getAttribute('aria-pressed'), 'true');
    assert.equal(await doors.nth(index).locator('.folio-marker svg').isVisible(), true);
    assert.equal(await doors.nth(1 - index).locator('.folio-marker svg').isVisible(), false);
    assert.equal(await hub.locator('.folio-deck').isVisible(), index === 1);
  };
  await hub.waitFor();
  await checkChoice(0);
  assert.equal(await home.locator('.foot [aria-current=page]').getAttribute('data-a'), 'cards');
  await hub.evaluate(el => {
    const doors = el.querySelectorAll('.folio-door');
    const marker = i => doors[i].querySelector('.folio-marker').getAnimations()[0];
    if (marker(0)) throw Error('Unexpected initial turn');
    doors[1].focus();
    const turn = marker(1);
    const frames = turn.effect.getKeyframes();
    if (turn.effect.getTiming().duration !== 218 || frames[0].rotate !== '-45deg' || frames.at(-1).rotate !== '0deg')
      throw Error('Unexpected card selection motion');
    doors[1].dispatchEvent(new PointerEvent('pointerenter'));
    if (marker(1) !== turn) throw Error('Duplicate preview replayed');
    doors[0].focus();
    if (turn.playState !== 'idle' || !marker(0)) throw Error('Previous turn survived reversal');
  });
  await page.keyboard.press('ArrowDown');
  await checkChoice(1);
  await page.keyboard.press('ArrowUp');
  await checkChoice(0);
  await doors.last().hover();
  await page.waitForTimeout(420);
  await checkChoice(1);
  await shot('deck');
  await doors.first().hover();
  await checkChoice(0);
  await page.mouse.move(12, 20);
  await page.setViewportSize({ width: 390, height: 844 });
  await previews.last().tap();
  await checkChoice(1);
  await previews.first().tap();
  await page.waitForTimeout(420);
  await checkChoice(0);
  await shot('list');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await previews.last().tap();
  await checkChoice(1);
  assert.equal(await hub.locator('.folio-legend').evaluateAll(els =>
    els.flatMap(el => el.getAnimations({ subtree: true })).length), 0);
  await doors.first().tap();
  await page.locator('.cards-screen').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS HOME selection and card hub rotation, interruption, mouse, keyboard, touch and reduced motion', origin);
} finally {
  await browser.close();
}
