// Run against a local Vite server. All account operations use local fixtures.
import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5173';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ locale: 'ja-JP', viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('lore_lang', 'ja'));
  let signedIn = false;
  const user = {
    id: 'local-guest-user',
    display: 'SEEKER',
    avatar: 'SEEKER_BLUE',
    credits: 0,
    wins: 0,
    losses: 0,
  };
  await apiFixture(page, (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/auth/login') signedIn = true;
    if (path === '/api/auth/login' || path === '/api/auth/me') return { user: signedIn ? user : null };
    if (path === '/api/expedition/save') return null;
    return {
      ok: true,
      friends: [],
      incoming: [],
      outgoing: [],
      challenges: [],
      keys: [],
      rows: [],
      items: [],
      unreadCount: 0,
      pendingCount: 0,
      pendingAmount: 0,
    };
  });
  await page.goto(origin + '/?devLogin=0', { waitUntil: 'domcontentloaded' });
  await page.locator('.screen-loader').waitFor({ state: 'detached' });
  const canvas = page.locator('.login-sky .home-sky canvas:first-child');
  await canvas.waitFor({ state: 'visible' });
  const gl = await canvas.evaluateHandle((c) => c.getContext('webgl2'));
  assert(await gl.evaluate((ctx) => !!ctx && !ctx.isContextLost()));
  const dots = page.locator('.login-sky .home-sky canvas:last-child');
  const frame = () => dots.evaluate((c) => c.toDataURL());
  const start = await frame();
  await page.waitForTimeout(850);
  assert(start !== (await frame()), 'live stars should move');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  const paused = await frame();
  await page.waitForTimeout(500);
  assert(paused === (await frame()), 'reduced motion stops rendering');
  await page.click('[data-m=register]');
  assert.equal(await page.locator('#password').getAttribute('autocomplete'), 'new-password');
  await page.click('[data-m=login]');
  await page.click('#helpLink');
  await page.click('#helpReset');
  await page.click('#backLink');
  assert.equal(await page.locator('.login-sky canvas').count(), 3);
  assert(await canvas.evaluate((c, g) => c.getContext('webgl2') === g, gl));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.fill('#email', 'test@example.invalid');
  await page.fill('#password', 'fixture-only');
  await page.click('#submit');
  await page.locator('#login-stage').waitFor({ state: 'detached' });
  assert(await gl.evaluate((ctx) => ctx.isContextLost()), 'login must release its GPU context');
  await page.locator('#nocturne-home').waitFor({ state: 'attached' });
  const home = page.frameLocator('#nocturne-home');
  await home.locator('.home-sky canvas:first-child').waitFor({ state: 'attached' });
  await page.waitForTimeout(3500);
  await page.mouse.click(640, 570);
  await page.locator('.screen-loader').waitFor({ state: 'detached' });
  await home.locator('[data-a=settings]').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS login sky, reduced motion, form navigation, fixture login, WebGL cleanup and HOME');
} finally {
  await browser.close();
}
