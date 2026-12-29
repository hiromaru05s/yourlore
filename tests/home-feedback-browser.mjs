import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5274';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
await page.addInitScript(() => {
  if (self !== top) return;
  localStorage.setItem('lore_lang', 'ja');
  window.cues = [];
  performance.setResourceTimingBufferSize(4096);
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    // The opening and HOME music now share this audio context with short UI cues.
    if (this.buffer.duration < 1) window.cues.push([Math.round(this.buffer.duration * 1000), this.context.state]);
    return start.apply(this, args);
  };
});
await apiFixture(page, ({ url }) => {
  switch (new URL(url).pathname) {
    case '/api/auth/me':
      return { user: { id: 'audio-test', display: 'シーカー', credits: 1200, exp: 470, avatar: 'SEEKER_BLUE' } };
    case '/api/expedition/save': return null;
    case '/api/social/friends':
      return { friends: [{ id: 'offline', display: 'Test', online: false }], incoming: [], outgoing: [], challenges: [] };
    case '/api/rank/me':
      return { rating: { season: '2026-12', mmr: 1200, tier: 'silver', rank: 5, wins: 2, losses: 1 } };
    default:
      return { ok: true, country: 'JP', items: [], entries: [], friends: [], incoming: [], outgoing: [], challenges: [], keys: [], bot: {} };
  }
});
const hover = 94, confirm = 118, blocked = 166;
async function expectSounds(...durations) {
  // Include the engine's full 90 ms cold decode window to catch duplicate clicks.
  await page.waitForTimeout(160);
  const actual = await page.evaluate(() => window.cues.splice(0));
  assert.deepEqual(actual, durations.map(ms => [ms, 'running']));
}
async function checkFiles() {
  for (const cue of ['hover', 'confirm', 'blocked']) {
    const path = '/sfx/home-v1/' + cue + '.wav';
    await page.waitForFunction(p => performance.getEntriesByName(location.origin + p).length, path);
    const response = await page.request.get(origin + path);
    assert.ok(response.ok());
    assert((await response.body()).equals(await readFile('client/public' + path)), path);
  }
}
try {
  await page.goto(origin + '/');
  await page.locator('.rift-start').tap();
  await page.locator('#startup').waitFor({state: 'detached'});
  const home = page.frameLocator('#nocturne-home');
  const modes = home.locator('.mode-list .mode');
  await modes.first().waitFor();
  // Story and League keep their own emblems without a padlock next to the title.
  const upcoming = home.locator('.mode-list .mode[data-locked][aria-description="準備中"]');
  assert.equal(await upcoming.count(), 2);
  assert.equal(await upcoming.locator(':scope > svg:not(.glyph, .leaf-face)').count(), 0);
  await checkFiles();
  // The instruction is part of the sky, so no button cue should fire.
  await expectSounds();
  // First child gesture after accepting the startup prompt.
  await modes.nth(2).tap();
  await expectSounds(blocked);
  assert.equal(await page.locator('.locked-notice').textContent(), 'ストーリーは準備中です');
  const stars = page.locator('.locked-notice > span > i[aria-hidden=true]');
  assert.equal(await stars.count(), 2);
  assert(await stars.first().isVisible() && await stars.last().isVisible());
  await page.waitForTimeout(420);
  await modes.nth(3).tap();
  await page.locator('.locked-notice > span').waitFor();
  await expectSounds(blocked);
  assert.equal(await page.locator('dialog[open],.ss-gallery').count(), 0);
  await page.waitForTimeout(950);
  assert.deepEqual(await page.locator('.locked-notice > span').allTextContents(), ['リーグ戦は準備中です']);
  await page.locator('.locked-notice > span').waitFor({state:'detached',timeout:650});
  for (let i = 0; i < 5; i++) {
    await modes.nth(i).hover();
    await expectSounds(hover);
  }
  await modes.last().hover({ position: { x: 50, y: 12 } });
  await expectSounds();
  await home.locator('.home-sound-toggle').click();
  await modes.nth(1).hover();
  await expectSounds();
  await home.locator('.home-sound-toggle').click();
  await modes.nth(2).focus();
  await page.keyboard.press('ArrowDown');
  await expectSounds(hover);
  await page.keyboard.press('Enter');
  await page.locator('.locked-notice > span').waitFor();
  await expectSounds(blocked);
  await home.locator('.crest-person').first().click();
  await expectSounds(confirm);
  const disabled = home.locator('[data-op=challenge]');
  assert(await disabled.isDisabled());
  const box = await disabled.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expectSounds(blocked);
  await home.locator('.dismiss-friend').click();
  await expectSounds(confirm);
  await modes.first().hover();
  await expectSounds(hover);
  await modes.first().click();
  await page.locator('#matchPrep').waitFor();
  await expectSounds(confirm);
  console.log('HOME: single cues for touch, mouse, keyboard, locked Story and League, disabled challenge and match prep. Mute OK.');

  await page.goto(origin + (origin.startsWith('https:') ? '/design-system' : '/design-system.html') + '#motion');
  await page.locator('#home-samples button').first().waitFor();
  await checkFiles();
  assert.equal(await page.locator('#sounds').isChecked(), false);
  const samples = page.locator('#home-samples button');
  assert.equal(await samples.count(), 3);
  for (const [i, duration] of [hover, confirm, blocked].entries()) {
    await samples.nth(i).click();
    await expectSounds(duration);
  }
  for (const [i, duration] of [confirm, blocked, blocked].entries()) {
    const item = page.locator('#home-try button').nth(i);
    await item.hover();
    await expectSounds(hover);
    await item.click();
    await expectSounds(duration);
    if (i > 0) assert.equal(await page.locator('.locked-notice').textContent(),
      i === 1 ? 'ストーリーは準備中です' : 'リーグ戦は準備中です');
  }
  if (process.env.LORE_TEST_OUT) await page.screenshot({ path: process.env.LORE_TEST_OUT + '/home-audio.png' });
  assert.deepEqual(errors, []);
  console.log('Catalog: H / 11 / X2 and interactive examples OK. WAV bytes verified on both pages.');
} finally {
  await browser.close();
}
