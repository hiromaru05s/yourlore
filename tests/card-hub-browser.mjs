import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin=process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:57834';
const out=process.env.LORE_TEST_OUTPUT || '/tmp/lore-card-hub';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1580,height:830},serviceWorkers:'block'});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.routeWebSocket(/.*/,()=>{});
await page.addInitScript(()=>{
  localStorage.setItem('lore_lang','ja');
  localStorage.setItem('client-sound','no');
});
const user={
  id:'hub-0001',display:'シーカー',tutorialOffered:true,credits:12000,exp:470,wins:8,losses:1,
  decks:{sel:1,list:[{}, {cards:['BLOOD_BIRTH'],representative:'BLOOD_BIRTH'}]},
};
await apiFixture(page,request=>{
  const path=new URL(request.url).pathname;
  if(path==='/api/auth/me')return {user};
  if(path==='/api/geo')return {country:'JP'};
  if(path==='/api/expedition/save')return null;
  if(path==='/api/rank/me')return {rating:{rank:5,tier:'gm',mmr:1580}};
  if(path==='/api/gifts')return {items:[],unreadCount:0};
  if(path==='/api/social/friends')return {friends:[],incoming:[],outgoing:[],challenges:[]};
  return {};
});
const enter=async()=>{
  await page.locator('[data-nav=cards]').click();
  await page.locator('.card-hub-tile .card-hub-star').first().waitFor();
  await page.locator('.screen-loader').waitFor({state:'detached'});
  await page.waitForFunction(()=>[...document.querySelectorAll('.card-hub-tile')].every(t=>!t.style.opacity));
  await page.locator('.card-hub-tile').evaluateAll(async tiles=>{
    await Promise.all(tiles.map(t=>t.querySelector('img').decode()));
    await document.fonts.ready;
  });
};
async function checkWheel(selector) {
  await page.locator('#mode-client[data-clipped]:not([data-split])').waitFor();
  await page.locator('.screen-loader').waitFor({state:'detached'});
  await page.waitForFunction(sel=>{
    const el=document.querySelector(sel);
    return el && el.clientHeight>0 && el.scrollHeight>el.clientHeight;
  },selector);
  const panel=page.locator(selector);
  await panel.hover();
  await page.mouse.wheel(0,400);
  await page.waitForFunction(sel=>document.querySelector(sel).scrollTop>0,selector);
  await page.mouse.wheel(0,-800);
  await page.waitForFunction(sel=>document.querySelector(sel).scrollTop===0,selector);
}
try {
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.frameLocator('#mode-client').locator('[data-route=lore]').click({timeout:60000});
  await page.locator('body.integrated #ranked').waitFor();
  await enter();
  const tiles=page.locator('.card-hub-tile');
  assert.equal(await tiles.count(),2);
  const images=await tiles.locator('img').evaluateAll(imgs=>imgs.map(img=>new URL(img.currentSrc).pathname));
  console.log(origin,images);
  assert.deepEqual(images,['/art/cards/ELF_HAVEN.webp','/art/cards/BLOOD_BIRTH.webp']);
  for(const [width,height] of [[1580,830],[1360,900],[768,1024],[844,390],[568,320],[390,844],[320,568]]){
    await page.setViewportSize({width,height});
    await page.mouse.move(0,0);
    await page.screenshot({path:out+'/hub-'+width+'.png'});
    const shadow=await page.locator('.card-hub').evaluate(hub=>getComputedStyle(hub).filter);
    assert.match(shadow,/drop-shadow\(/,'Card hub contour shadow at '+width);
    const valid=await tiles.evaluateAll(nodes=>nodes.every(t=>{
      const box=selector=>t.querySelector(selector).getBoundingClientRect();
      const text=box('strong'),arrow=box('.card-hub-arrow'),star=box('.card-hub-star');
      return text.right<arrow.left && text.bottom<star.top && star.width>0 &&
        getComputedStyle(t).clipPath.startsWith('polygon(') && t.getBoundingClientRect().right<=innerWidth;
    }));
    assert(valid,'Card hub layout at '+width);
    console.log('PASS',width);
  }
  await tiles.first().click();
  await page.locator('#search').waitFor();
  await page.setViewportSize({width:1280,height:720});
  await checkWheel('#grid');
  await enter();
  await tiles.last().focus();
  await page.keyboard.press('Enter');
  await page.locator('.deck-banner').first().waitFor();
  await page.locator('.deck-banner').first().click();
  await checkWheel('#deckPool');
  assert.deepEqual(errors,[]);
  console.log('PASS card list and deck navigation');
} catch(error) {
  console.error(errors,await page.locator('body').innerText().then(t=>t.slice(-360)));
  await page.screenshot({path:out+'/failure.png'});
  throw error;
} finally {await browser.close()}
