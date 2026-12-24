// Run against a fresh localhost tests/home-collection-preview.mjs only.
// The SQLite fixture is disposable. Browser transactions exercise the real Worker.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.LORE_TEST_OUT||'/tmp/lore-collection-b';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:810}});
const errors=[],assets=new Set();
page.setDefaultTimeout(30000);
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{
 const path=new URL(r.url()).pathname;
 if(r.status()>=400)errors.push([r.status(),path]);
 if(r.ok()&&path.startsWith('/art/'))assets.add(path);
});
const shot=async name=>{
 await page.waitForTimeout(600);
 await page.screenshot({path:out+'/'+name+'.jpg',quality:92});
};
const click=async selector=>page.locator(selector).first().click();
const enter=async()=>{
 const f=page.frameLocator('#mode-client');
 await f.locator('[data-route=lore]').click();
 await page.waitForSelector('body.integrated #ranked');
 await f.locator('body[data-page=lore]:not([data-split])').waitFor();
 await page.waitForTimeout(1000);
};
try{
 await page.addInitScript(()=>localStorage.setItem('lore_lang','ja'));
 await page.goto('http://127.0.0.1:5756/',{waitUntil:'domcontentloaded'});
 await enter();await shot('home');
 assert(assets.has('/art/cards/CHOSEN_KNIGHT.webp'));
 await click('#collection');await page.waitForSelector('.archiveCards article');await shot('collection');
 await click('[data-protect=STARTER_CHEST]');
 await page.waitForSelector('[data-protect=STARTER_CHEST][aria-pressed=true]');
 await click('[data-action=bulk]');await shot('bulk');
 assert.match(await page.locator('.scrapSheet strong').innerText(),/300/);
 await click('[data-dismiss]');await click('[data-protect=STARTER_CHEST]');
 await page.waitForSelector('[data-protect=STARTER_CHEST][aria-pressed=false]');
 await click('[data-scrap=STARTER_CHEST]');
 await page.locator('.scrapSheet input').fill('2');await shot('single');
 assert.match(await page.locator('.scrapSheet strong').innerText(),/50/);
 await click('[data-commit]');
 await page.waitForSelector('.scrapSheet:has-text("分解しました")');await click('[data-dismiss]');
 await click('[data-action=bulk]');await click('[data-commit]');
 await page.waitForSelector('.scrapSheet:has-text("分解しました")');await click('[data-dismiss]');
 await click('[data-edition="1"]');await click('[data-filter="4"]');
 assert.equal(await page.locator('button[data-offer]').count(),2);
 await click('button[data-offer]');await page.waitForSelector('#marketDialog[open] lore-print canvas');await shot('motion');
 await click('[data-go^="confirm:"]');await click('[data-go^="buy:"]');await click('[data-go=archive]');
 await page.reload();await enter();await click('#collection');await page.waitForSelector('article[data-id=STARTER_CHEST]');
 const chest=page.locator('article[data-id=STARTER_CHEST]');
 assert.match(await chest.innerText(),/所持 7/);
 await click('[data-edition="1"]');assert.match(await chest.innerText(),/所持 8/);
 await click('[data-filter="3"]');await click('[data-zoom=STARTER_CHEST]');
 await page.waitForSelector('.card lore-print canvas');
 await shot('zoom');
 const sizes=await page.locator('.card lore-print canvas').first().evaluate(c=>[c.offsetHeight,c.parentElement.parentElement.querySelector('img').offsetHeight]);
 assert(Math.abs(sizes[0]-sizes[1])<2);
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForSelector('lore-print canvas',{state:'detached'});
 await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForSelector('.card lore-print canvas');
 await page.keyboard.press('Escape');
 await page.setViewportSize({width:844,height:390});await shot('mobile');
 await click('[data-action=shop]');await click('[data-go=starter]');
 await click('[data-starter-edition=animated]');
 for(const size of [{width:844,height:390},{width:1440,height:810}]){
  await page.setViewportSize(size);await shot('daily-'+size.width);
  const tiles=page.locator('#shopStarters .starter-shop-item');
  assert.equal(await tiles.count(),2);
  for(const tile of await tiles.all())for(const selector of ['.card','[data-buy-starter]']){
   assert(await tile.locator(selector).evaluate(el=>{
    const box=el.getBoundingClientRect(),catalog=el.closest('#shopStarters').getBoundingClientRect();
    return box.height>24&&box.top>=catalog.top-1&&box.bottom<=catalog.bottom+1;
   }));
  }
 }
 await click('[data-starter-edition=normal]');
 assert.equal(await page.locator('#shopStarters .starter-shop-item').count(),5);
 assert.deepEqual(errors,[]);console.log('PASS protection, single, bulk, motion purchase, reload, zoom and reduced motion');
}catch(e){await shot('error');console.error(errors.slice(0,4));throw e}finally{await browser.close()}
