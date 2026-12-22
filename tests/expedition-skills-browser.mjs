// Disposable profile intercepted in the browser, even against the deployed client.
import assert from 'node:assert/strict';
import { fresh } from '../client/dist/expedition/src/engine.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const url = new URL('/expedition/?archive=class-skill-check', process.env.LORE_URL || 'http://127.0.0.1:53744');
const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('response', (r) => {
  if (r.status() >= 400) errors.push([r.url(), r.status()]);
});
page.setDefaultTimeout(18000);
let save = fresh();
save.profile.points = 60;
save.profile.total = 60;
await page.route('**/api/expedition/save', async (route) => {
  const req = route.request();
  if (req.method() === 'GET') return route.fulfill({ json: save });
  const data = req.postDataJSON();
  assert.equal(data.previousRevision, save.revision);
  assert.equal(data.save.revision, save.revision + 1);
  save = data.save;
  await route.fulfill({ json: { revision: save.revision } });
});
const click = (s) => page.locator(s).first().click();
const frame = page.frameLocator('.expedition-duel');
async function shot(key) {
  if (!process.env.PACK_SHOTS) return;
  await page.mouse.move(2, 2);
  await page.waitForTimeout(500);
  await page.screenshot({ path: process.env.PACK_SHOTS + '/' + key + '.jpg', quality: 94 });
}
try {
  await page.goto(url.href);
  await page.locator('[data-act=prepare]').waitFor();
  assert.equal(await page.locator('.cel-links button').count(), 2);
  await click('[data-act=prepare]');
  await page.locator('#difficulty').waitFor();
  await page.waitForFunction(() => !window.expeditionStatus.busy);
  await click('[data-race="2"]');
  await shot('mage');
  await click('[data-art="skill-meteor"]');
  await click('[data-buy]');
  await page.locator('[data-art="skill-meteor"].known').waitFor();
  assert.equal(save.profile.points, 30);
  await click('[data-slots]');
  await click('[data-slot=slot7]');
  await click('[data-buy]');
  await page.locator('[data-slot=slot8]').waitFor();
  await click('[data-close]');
  assert.equal(save.profile.points, 15);
  await click('[data-race="1"]');
  assert.equal(await page.locator('.sealed').count(), 2);
  await click('[data-next]');
  assert.equal(await page.locator('.load.cards .socket').count(), 6);
  await click('[data-back]');
  await click('[data-race="2"]');
  await click('[data-next]');
  assert.equal(await page.locator('.load.cards .socket').count(), 7);
  await click('[data-start]');
  await click('[data-act=move][data-id="1:2"]');
  const skill = (id) => frame.locator('#active-skills [data-skill="skill-' + id + '"]');
  await skill('meteor').waitFor();
  await frame.locator('body[data-ready=true]').waitFor();
  await shot('combat');
  assert.equal(await frame.locator('.market-counter').getAttribute('data-furniture'), 'blender');
  const hp = save.run.battle.game.players[1].hp;
  await skill('meteor').click();
  await frame.locator('[data-cast]').click();
  await skill('meteor').filter({ hasText: '使用済み' }).waitFor();
  assert.deepEqual(
    save.run.battle.game.players.map((x) => [x.hp, x.mana]),
    [
      [27, 0],
      [hp - 8, 0],
    ],
  );
  await page.reload();
  await click('[data-act=resume]');
  await skill('meteor').filter({ hasText: '使用済み' }).waitFor();
  await frame.locator('body[data-ready=true]').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('combat-mobile');
  await frame.locator('#mobile-skills [data-skill=skill-cycle]').click();
  await frame.locator('[data-cast]').click();
  await skill('cycle').filter({ hasText: '使用済み' }).waitFor();
  assert.equal(save.run.battle.game.players[0].mana, 2);
  assert.deepEqual(errors, []);
  console.log(url.host, 'class slots, unlock, battle, reload, mobile OK');
} catch (e) {
  await shot('failure');
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
