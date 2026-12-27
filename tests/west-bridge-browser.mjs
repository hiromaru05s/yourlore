// Built site, delayed anonymous session. No writes to any remote account.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:49842';
const out = process.env.LORE_TEST_OUT || '/tmp/west-bridge';
await mkdir(out,{recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const [hour,scene,width,height,reduce] of [
    [5,'Morning',1280,720,false],[16,'Sunset',1440,810,false],[19,'Night',1280,720,false],
    [4,'Night',390,844,false],[12,'Morning',1024,576,false],[18,'Sunset',932,430,false],[15,'Morning',844,390,true],[18,'Sunset',320,568,true]
  ]) {
    const name=scene+'-'+width;
    const page=await browser.newPage({locale:'ja-JP',timezoneId:'Asia/Tokyo',viewport:{width,height},
      deviceScaleFactor:width===390?3:[1440,932].includes(width)?2:1,reducedMotion:reduce?'reduce':'no-preference'});
    const failures=[], requests=[];
    page.on('pageerror',e=>failures.push(e.message));
    page.on('request',req=>{if(req.url().includes('west-v1/'))requests.push(new URL(req.url()).pathname)});
    let release;
    const held=new Promise(resolve=>{release=resolve});
    await page.route('**/api/**',async r=>{
      if(new URL(r.request().url()).pathname==='/api/auth/me')await held;
      await r.fulfill({json:{user:null,country:'JP'}});
    });
    await page.clock.setFixedTime(new Date(Date.UTC(2026,11,28,hour-9)));
    await page.addInitScript(()=>{
      localStorage.setItem('lore_lang','ja');
      localStorage.setItem('lore_sfx','0');
      window.events=[];
      window.filtered=false;
      const poll=()=>{
        const video=document.querySelector('#startup video');
        const scene=document.querySelector('#startup .loading-lines');
        if(scene && (scene.style.filter || scene.style.scale))window.filtered=true;
        if(video?.readyState>=2 && window.events.length===0)
          window.events.push({decoded:Math.round(performance.now()),intro:!!document.querySelector('canvas[data-asucraft]')});
        if(document.querySelector('#startup'))requestAnimationFrame(poll);
      };
      document.addEventListener('DOMContentLoaded',poll);
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    const background=page.locator('#startup lore-west-bridge');
    assert.equal(await background.getAttribute('data-scene'),scene);
    const poster=await background.locator('img').evaluate(async i=>{
      await i.decode();
      return [i.naturalWidth,i.naturalHeight];
    });
    assert.deepEqual(poster,[3840,2160]);
    if(reduce)assert.equal(await background.locator('video').count(),0);
    else {
      await page.waitForFunction(()=>document.querySelector('#startup video.playing')?.currentTime>.07,null,{timeout:16000});
      if(width!==1280)await page.keyboard.press('Escape');
    }
    await page.locator('canvas[data-asucraft]').waitFor({state:'detached'});
    await page.waitForFunction(()=>document.querySelector('#startup progress')?.value>12);
    const result=await page.evaluate(()=>{
      const v=document.querySelector('#startup video');
      const bounds=[...document.querySelectorAll('#startup .west-location,#startup .loading-info,#startup .loading-dial')].map(e=>e.getBoundingClientRect());
      const onScreen=bounds.every(b=>b.left>=0&&b.right<=innerWidth+.1&&b.top>=0&&b.bottom<=innerHeight+.1);
      const overlaps=bounds.some((a,i)=>bounds.slice(i+1).some(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
      return {onScreen,overlaps,events:window.events,time:v?.currentTime,width:v?.videoWidth,
        ink:getComputedStyle(document.querySelector('.west-location'),'::before').backgroundImage,
        place:document.querySelector('.west-place').innerText};
    });
    console.log(name,JSON.stringify(result));
    await page.screenshot({path:out+'/'+name+'.png',scale:'css'});
    assert.ok(result.onScreen&&!result.overlaps);
    assert.match(result.ink,/gradient/);
    assert.equal(result.place,'ビブリオンの西橋');
    assert(requests.every(p=>p.includes(scene)||p.endsWith('/rooms.png')));
    if(!reduce){
      assert.equal(result.width,width===1024?1920:3840);
      await page.waitForFunction(t=>document.querySelector('#startup video').currentTime>t+.12,result.time);
      if(width===1280&&origin.includes('127.0.0.1'))assert(result.events[0].intro);
    }
    release();
    await page.locator('#startup').waitFor({state:'detached',timeout:20000});
    await page.locator('#email').waitFor();
    assert.equal(await page.locator('lore-west-bridge').count(),0);
    assert.equal(await page.evaluate(()=>window.filtered),false);
    assert.deepEqual(failures,[]);
    await page.close();
  }
} finally {await browser.close()}
