// No account or persistent writes. Keep the actual deployed video and HOME renderer.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5485';
const dir = process.env.LORE_TEST_OUT || '/tmp/lore-attune';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const [width, height] of [[1920,1080],[390,844]]) {
    const page = await browser.newPage({ viewport: {width,height}, locale: 'ja-JP', reducedMotion:'no-preference' });
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await apiFixture(page, ({url}) => {
      const path = new URL(url).pathname;
      if (path === '/api/auth/me') return {user:{id:'opening-qa',display:'シーカー',credits:1200,exp:470,avatar:'SEEKER_BLUE'}};
      if (path === '/api/rewards/tutorial') return {offered:true,keys:[]};
      if (path === '/api/rewards/single') return {tutorial:true,normalMatches:2,botClears:[],ariesCleared:false,read:[]};
      if (path === '/api/expedition/save') return null;
      return {ok:true,country:'JP',items:[],entries:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{},rows:[]};
    });
    await page.addInitScript(() => {
      localStorage.setItem('lore-music-level','0');
      localStorage.setItem('lore_lang','ja');
    });
    await page.goto(origin, {waitUntil:'domcontentloaded'});
    await page.waitForSelector('#startup.awaiting');
    await page.waitForTimeout(750);
    const state = await page.evaluate(()=>{
      const root=document.querySelector('#startup');
      const [draw,open]=root.querySelectorAll('video');
      return [root.dataset.frame, root.querySelector('progress').value,draw.ended,open.paused,
        document.querySelector('#nocturne-stage').inert,root.querySelector('.invitation').textContent];
    });
    assert.deepEqual(state,['177',100,true,true,true,'クリックでスタート']);
    await page.screenshot({path:dir+'/'+width+'-ready.jpg'});
    await page.evaluate(()=>{
      const root=document.querySelector('#startup'), movie=root.querySelectorAll('video')[1];
      const result=window.transition={start:0,end:0,invalid:false,media:movie.currentSrc};
      const observer=new MutationObserver(()=>{
        if (!root.isConnected) {
          result.end=performance.now();
          observer.disconnect();
        } else if(root.classList.contains('white-hold')){
          result.start=performance.now();
          result.invalid=!!root.querySelector('canvas')||!movie.paused||
            getComputedStyle(root.querySelector('.attune')).backgroundColor!=='rgb(255, 255, 255)'||
            getComputedStyle(movie).visibility!=='hidden'||root.dataset.frame!=='543';
        }
      });
      observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    });
    await page.mouse.click(width/2,height/2);
    await page.waitForSelector('#startup.white-hold');
    await page.waitForTimeout(300);
    await page.screenshot({path:dir+'/'+width+'-white.png'});
    await page.waitForSelector('#startup',{state:'detached'});
    const result=await page.evaluate(()=>{
      const hud=document.querySelector('#nocturne-home').contentDocument;
      return { ...window.transition, ms: window.transition.end-window.transition.start,
        inert:document.querySelector('#nocturne-stage').inert,
        home:!!hud.querySelector('.home-sky canvas')&&!!hud.querySelector('.mode-list'),
        remaining:document.querySelectorAll('.inscribing,.attune,.rift-pane,[data-asucraft]').length };
    });
    await page.screenshot({path:dir+'/'+width+'-home.jpg'});
    console.log(width, JSON.stringify(result),errors);
    assert.ok(result.ms>=950 && result.ms<1300);
    assert.ok(!result.invalid && result.home && !result.inert && result.remaining===0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
