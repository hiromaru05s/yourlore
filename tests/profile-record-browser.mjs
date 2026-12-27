import assert from 'node:assert/strict';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5798';
const browser=await chromium.launch({channel:'chrome'});
const user={id:'qa',display:'ハル',credits:3200,exp:1680,avatar:'SEEKER_HOODED'};
const rating={season:'2026-12',mmr:1478,peak_mmr:1500,tier:'diamond',rank:42};
const buys=['DRAGON_EGG','ANCIENT_CIV','FOCUS','FORESIGHT','MANA_CYCLE','INCUBATOR_S','STARTER_CHEST'];
const games=Array.from({length:60},(_,i)=>({
  matchId:String(i),endedAt:Date.now()-60000-i*1800000,at:Date.now()-60000-i*1800000,turns:12,mode:'ranked',opp:i===19?'<シーカー> & 19':['カナタ','Luna','白夜','ノエル','星詠み','雨音','Orion'][i%7],
  result:i<4||i>=20?'win':'loss',
  rating:i<4?{season:'2026-12',before:1478-(i+1)*10,after:1478-i*10}:{season:'2026-11',before:1200,after:i>=20?1215:1185},
  purchases:Array.from({length:4},(_,j)=>({id:buys[(i+2*j)%buys.length],count:j?1:2})),
  deck:['STARTER_MANA','INCUBATOR_S','INCUBATOR_S','ANCIENT_CIV','STARTER_CHEST','FOCUS','STARTER_TRASH','FORESIGHT','MANA_CYCLE'],
}));
const leaders=ids=>({samples:60,cards:ids.map((id,i)=>({id,games:42-i*5,wins:24-i*3}))});
const profile={...user,...rating,created_at:1,self:true,badge:null,
  medals:{equipped:null,entries:[
    {id:'login:30',target:30,value:30,earnedAt:1},
    {id:'login:100',target:100,value:30,earnedAt:null},
  ]},
  analysis:{purchases:leaders(['DRAGON_EGG','ANCIENT_CIV','FOCUS','FORESIGHT','MANA_CYCLE']),starters:leaders(['INCUBATOR_S','STARTER_CHEST','STARTER_TRASH','FORESIGHT','MANA_CYCLE'])},
  h2h:[{oppId:"rival",oppName:"Luna",games:10,wins:6,losses:3}],
  byMode:{online:{w:0,l:0,draws:1},ranked:{w:44,l:16,draws:0}},
  recent:[...games.slice(0,40),{at:Date.now(),turns:7,mode:'online',result:'draw',opp:'Luna',purchases:[]}]};

try {
  for(const lang of ['ja','en','ko']){
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(l=>localStorage.setItem('lore_lang',l),lang);
    let historyReads=0, pages=0;
    await apiFixture(page,({url})=>{
      switch(new URL(url).pathname){
        case '/api/rewards/tutorial': return {offered:true,keys:[]};
        case '/api/social/history':
          const q=new URL(url).searchParams;
          if(q.has('opponentId'))return {recent:games.filter(g=>g.opp==='Luna'),hasMore:false};
          if(q.has('purchase')||q.has('starter')||q.has('opponent')||q.has('result')){
            const found=games.filter(g=>(!q.has('opponent')||g.opp.includes(q.get('opponent')))&&
              (!q.has('result')||q.get('result')===g.result)&&
              (!q.has('purchase')||g.purchases.some(c=>c.id===q.get('purchase')))&&
              (!q.has('starter')||g.deck.includes(q.get('starter'))));
            const idx=q.has('before')?found.findIndex(g=>g.matchId===q.get('before'))+1:0;
            return {recent:found.slice(idx,idx+20),hasMore:found.length>idx+20};
          }
          assert.equal(q.get('before'),'39');
          assert.equal(new URL(url).searchParams.get('mode'),'ranked');
          pages++;
          return {recent:games.slice(40)};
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
    await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor();
    await page.frameLocator('#nocturne-home').locator('[data-a=profile]').click();
    await page.waitForSelector('.record-screen .pr-feed');
    const record=page.locator('[data-profile-record]');
    const panel=page.locator('#pbody');
    const shot=async name=>{
      if(!process.env.LORE_TEST_OUT)return;
      await page.waitForTimeout(300);
      await page.screenshot({path:process.env.LORE_TEST_OUT+'/'+lang+'-'+name+'.png'});
    };
    await page.waitForFunction(()=>document.querySelector('.pr-leaders img')?.naturalWidth>0);
    await shot('desktop');
    const glass=await page.locator('.record-screen .tut').evaluate(e=>{
      const style=getComputedStyle(e);
      return [style.backgroundColor,style.backdropFilter,getComputedStyle(document.body).getPropertyValue('--moon-glass-opacity')];
    });
    assert.equal(glass[0],'rgba(5, 21, 41, 0.45)');
    assert.match(glass[1],/blur\(5px\)/);
    assert.equal(Number(glass[2]),.30);
    assert.equal(await record.locator('.pr-turns').first().innerText(),'12');
    assert(await record.locator('.pr-switch button, .pr-modes button').evaluateAll(buttons=>
      buttons.every(b=>parseFloat(getComputedStyle(b).borderRadius)>=b.offsetHeight/2)));
    assert.equal(await record.locator('.pr-leaders strong').first().innerText(),'57%');
    assert.match(await record.locator('.pr-form').innerText(),/72%/);
    if(process.env.LORE_TEST_OUT)console.log('profile assets',await page.evaluate(()=>({
      background:getComputedStyle(document.querySelector('.lounge-profile')).backgroundImage,
      character:document.querySelector('.pr-seeker').currentSrc,
      card:document.querySelector('.pr-leaders img').currentSrc,
      digits:performance.getEntriesByType('resource').find(e=>e.name.includes('exo2-digits'))?.name
    })));
    assert.equal(await record.locator('.pr-curve[open],.pr-seasons[open]').count(),0);
    assert.equal(await record.locator('.pr-leaders [data-find]').count(),10);
    assert.equal(await record.locator('[data-mode=all]').getAttribute('aria-pressed'),'true');
    assert.equal(historyReads,0);
    assert.equal(await record.locator('.pr-graph circle').count(),5);
    assert.equal(await record.locator('.pr-game').count(),20);
    assert.match(await record.locator('.pr-who b').last().textContent(),/<シーカー> & 19/);
    assert.equal(await record.locator('.pr-ring').innerText(),'20%');
    await record.locator('[data-game="2"]').click();
    await record.locator('[data-row="2"] .pr-deck').waitFor();
    assert.equal(await record.locator('.pr-deck button').count(),9);
    await shot('detail');
    const detailScroll=await panel.evaluate(e=>e.scrollTop);
    await page.locator('[data-tab=h2h]').click();
    assert.equal(await page.locator('.self-profile .tut').evaluate(e=>Number(getComputedStyle(e).getPropertyValue('--moon-glass-opacity'))),.30);
    assert.equal(await panel.locator('.h2h-rate').innerText(),'60%');
    await panel.locator('[data-rival]').click();
    await record.locator('.pr-game').first().waitFor();
    assert.deepEqual([...new Set(await record.locator('.pr-who b').allTextContents())],['Luna']);
    await record.locator('[data-clear]').click();
    await page.locator('[data-tab=h2h]').click();
    await page.locator('[data-tab=overview]').click();
    await record.locator('[data-row="2"] .pr-deck').waitFor();
    assert(Math.abs(await panel.evaluate(e=>e.scrollTop)-detailScroll)<2);
    await record.locator('[data-search]').click();
    await record.locator('.pr-search input').fill('Luna');
    await record.locator('.pr-search select').selectOption('loss');
    await record.locator('.pr-search button').click();
    await record.locator('.pr-game.loss').first().waitFor();
    assert.equal(await record.locator('.pr-game').count(),2);
    await record.locator('[data-clear]').click();
    await record.locator('[data-row="2"] .pr-deck').waitFor();
    await record.locator('[data-kind=starter]').click();
    await record.locator('[data-find=INCUBATOR_S]').click();
    await record.locator('.pr-game').first().waitFor();
    assert.equal(await record.locator('[data-mode=ranked]').getAttribute('aria-pressed'),'true');
    await shot('card');
    await record.locator('[data-clear]').click();
    await record.locator('[data-mode="ranked"]').click();
    for(const [n,pct] of [[40,'60%'],[60,'73%']]){
      await panel.evaluate(e=>e.scrollTop=e.scrollHeight);
      await record.locator('[data-row="'+(n-1)+'"]').waitFor({state:'attached'});
      assert.equal(await record.locator('.pr-ring').innerText(),pct);
    }
    assert.equal(pages,1);
    await record.locator('[data-latest]').click();
    assert.equal(await record.locator('.pr-game').count(),20);
    assert.equal(await record.locator('.pr-ring').innerText(),'20%');
    await record.locator('[data-search]').click();
    await record.locator('.pr-search input').fill('zzzz-missing');
    await record.locator('.pr-search button').click();
    await record.locator('.pr-feedback:not(:empty)').waitFor();
    assert.equal(await record.locator('.pr-game').count(),0);
    await record.locator('[data-clear]').click();
    await record.locator('[data-mode="online"]').click();
    assert.equal(await record.locator('.pr-game.draw').count(),1);
    assert.equal(await record.locator('.pr-change').innerText().then(s=>s.includes('MMR')),false);
    await record.locator('.pr-seasons summary').click();
    await record.locator('.pr-old').waitFor();
    assert.match(await record.locator('.pr-old strong').innerText(),/17/);
    assert.equal(historyReads,1);
    await record.locator('.pr-curve summary').click();
    await record.locator('.pr-graph').waitFor();
    await record.locator('[data-mode="all"]').click();
    await record.locator('.pr-curve summary').click();
    await panel.evaluate(e=>e.scrollTop=0);
    const header=page.locator('.pf-tab');
    const positions=()=>header.evaluateAll(buttons=>buttons.map(button=>{
      const {x,y,width,height}=button.getBoundingClientRect();
      return [x+button.parentElement.scrollLeft,y,width,height];
    }));
    for(const [width,height] of [[1440,900],[390,844],[320,640],[844,390]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      await page.locator('.pf-tab[data-tab=owned]').click();
      await page.locator('.pf-tab[data-tab=overview]').click();
      await shot(width);
      assert.equal(await record.locator('.pr-analysis').evaluate(el=>el.open),width>760);
      if(width===390){
        await record.locator('.pr-analysis summary').click();
        await record.locator('.pr-leaders:visible').waitFor();
        await record.locator('.pr-analysis summary').click();
      }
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
        if(tab==='settings'&&await panel.evaluate(e=>e.scrollHeight>e.clientHeight)){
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
