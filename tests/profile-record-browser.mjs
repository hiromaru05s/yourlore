import assert from 'node:assert/strict';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5798';
const browser=await chromium.launch({channel:'chrome'});
const user={id:'qa',display:'ハル',credits:3200,exp:1680,avatar:'SEEKER_HOODED'};
const rating={season:'2026-12',mmr:1478,peak_mmr:1500,tier:'diamond',rank:42};
const games=Array.from({length:21},(_,i)=>({
  at:Date.now()-60000-i*1800000,turns:12,mode:'ranked',opp:'<シーカー> & '+i,
  result:i<4?'win':'loss',
  rating:{season:i<4?'2026-12':'2026-11',before:1478-(i+1)*10,after:1478-i*10},
  purchases:[{id:'DRAGON_EGG',count:2}],
  deck:['STARTER_MANA','INCUBATOR_S','INCUBATOR_S','ANCIENT_CIV','STARTER_CHEST','FOCUS','STARTER_TRASH','FORESIGHT','MANA_CYCLE'],
}));
const profile={...user,...rating,created_at:1,self:true,badge:null,
  medals:{equipped:null,entries:[
    {id:'login:30',target:30,value:30,earnedAt:1},
    {id:'login:100',target:100,value:30,earnedAt:null},
  ]},
  byMode:{online:{w:0,l:0,draws:1},ranked:{w:4,l:17,draws:0}},
  recent:[...games,{at:Date.now(),turns:7,mode:'online',result:'draw',opp:'Luna',purchases:[]}]};

try {
  for(const lang of ['ja','en','ko']){
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(l=>localStorage.setItem('lore_lang',l),lang);
    let historyReads=0;
    await apiFixture(page,({url})=>{
      switch(new URL(url).pathname){
        case '/api/auth/me': return {user};
        case '/api/expedition/save': return null;
        case '/api/rank/me': return {rating};
        case '/api/social/profile': return {profile};
        case '/api/rank/history':
          historyReads++;
          return {seasons:[{...rating,rank:17,season:'2026-11',wins:24,losses:12}]};
        default:return {ok:true,country:'JP',items:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{},dailies:[]};
      }
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    const shell=page.frameLocator('#mode-client');
    await shell.locator('[data-route=lore]').click();
    await page.waitForSelector('body.integrated #ranked');
    await shell.locator('body[data-page=lore]:not([data-split])').waitFor();
    await shell.locator('.profile').click();
    await page.waitForSelector('.record-screen .pr-graph');
    const record=page.locator('[data-profile-record]');
    assert.equal(await record.locator('details[open]').count(),0);
    assert.equal(historyReads,0);
    assert.equal(await record.locator('.pr-graph circle').count(),5,'only the current season contributes');
    assert.equal(await record.locator('.pr-game:visible').count(),5);
    assert.match(await record.locator('.pr-who b').first().textContent(),/<シーカー> & 0/);
    assert.equal(await record.locator('.pr-ring').innerText(),'20%');
    await record.locator('[data-game="19"]').click();
    await record.locator('[data-row="19"] .pr-deck').waitFor();
    assert.equal(await record.locator('.pr-deck button').count(),9);
    await record.locator('[data-count="10"]').click();
    assert.equal(await record.locator('.pr-ring').innerText(),'40%');
    await record.locator('.pr-seasons summary').click();
    await record.locator('.pr-old').waitFor();
    assert.match(await record.locator('.pr-old strong').innerText(),/17/);
    assert.equal(historyReads,1);
    await record.locator('[data-mode="online"]').click();
    assert.equal(await record.locator('.pr-game.draw').count(),1);
    assert.equal(await record.locator('.pr-change').innerText().then(s=>s.includes('MMR')),false);
    await record.locator('[data-mode="ranked"]').click();
    await record.locator('.pr-seasons summary').click();
    const panel=page.locator('#pbody');
    const header=page.locator('.pf-tab, .profile-page-close');
    const positions=()=>header.evaluateAll(buttons=>buttons.map(button=>{
      const {x,y,width,height}=button.getBoundingClientRect();
      return [x,y,width,height];
    }));
    for(const [width,height] of [[1440,900],[390,844],[320,640],[844,390]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      const initial=await positions();
      assert.equal(initial.length,6);
      for(const tab of ['owned','progress','h2h','settings','overview']){
        const label=lang+' '+width+' '+tab;
        const button=page.locator('.pf-tab[data-tab='+tab+']');
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true',label);
        assert.deepEqual(await positions(),initial,label);
        assert.equal(await panel.evaluate(e=>e.scrollTop),0,label);
        if(tab==='owned'||tab==='progress') assert.equal(await panel.locator('.medal-entry').count(),1,label);
        if(tab==='settings'){
          await panel.hover();
          await page.mouse.wheel(0,600);
          await page.waitForFunction(()=>document.querySelector('#pbody').scrollTop>0);
          await page.locator('#logout').scrollIntoViewIfNeeded();
          assert.deepEqual(await positions(),initial,label+' after scrolling');
        }
        assert(await page.locator('.lounge-content').evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1),label);
        assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label);
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS profile record',lang);
  }
} finally {await browser.close();}
