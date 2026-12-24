// Run against a fresh localhost tests/home-collection-preview.mjs only.
// The SQLite fixture is disposable. Browser transactions exercise the real Worker.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.LORE_TEST_OUT||'/tmp/lore-collection-a';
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
 await page.goto('http://127.0.0.1:5754/',{waitUntil:'domcontentloaded'});
 await enter();await shot('home');
 assert(assets.has('/art/cards/CHOSEN_KNIGHT.webp'));
 assert.deepEqual(await page.locator('.lounge-rail [data-nav]').allInnerTexts(),['ホーム','カード','ショップ','ランキング']);
 await click('#league');await page.waitForSelector('#leagueNotice[open]');await page.keyboard.press('Escape');
 await click('#collection');await page.waitForSelector('.archiveCards article');await shot('collection');
 const count=await page.locator('.archiveCards article').count();
 await click('[data-filter="1"]');assert.equal(await page.locator('.archiveCards article').count(),count-1);
 await click('[data-filter="3"]');assert.equal(await page.locator('.archiveCards article').count(),1);
 await click('[data-filter="4"]');assert.equal(await page.locator('button[data-offer]').count(),5);
 const offer=page.locator('button[data-offer]').first(),id=await offer.getAttribute('data-offer');
 await offer.click();await page.waitForSelector('#marketDialog[open]');await shot('offer');
 await click('[data-go^="confirm:"]');await click('[data-go^="buy:"]');await click('[data-go=archive]');
 const item=page.locator('article[data-id="'+id+'"]');
 assert.match(await item.innerText(),/所持 1/);
 await page.reload();await enter();await click('#collection');
 assert.match(await item.innerText(),/残り 7/);
 assert.match(await item.innerText(),/本日 ×1/);
 await click('[data-action=cards]');await page.waitForSelector('.cards-screen');await click('[data-nav=home]');
 for(const [key,sel] of [['solo','.lounge-single'],['ranked','#matchPrep[data-match=ranked]'],['online','#matchPrep[data-match=online]']]){
  await click('#'+key);await page.waitForSelector(sel);await click(key==='solo'?'[data-nav=home]':'#matchPrep [data-back]');
 }
 await page.frameLocator('#mode-client').locator('header .profile').click();await click('[data-tab=emotes]');
 const choices=page.locator('.emoteChoices button');
 await choices.first().waitFor();assert.equal(await choices.count(),7);assert(await choices.last().isDisabled());
 await choices.first().click();await choices.last().click();await click('[data-save]');
 await page.waitForSelector('.emoteEditor output:not(:empty)');await shot('emotes');
 assert.deepEqual(errors,[]);
 console.log('PASS HOME gallery, collection',count,'daily purchase, balance persistence, routes and emotes');
}catch(e){await shot('error');console.error(errors.slice(0,4));throw e}finally{await browser.close()}
