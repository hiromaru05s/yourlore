/** Use the shipped login → picker path, with a synthetic account and no server writes. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5388';
const out=process.env.LORE_TEST_OUT||'/tmp/lore-silver-ink';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const [name,width,height] of [['desktop',1280,720],['portrait',390,844],['reduced',844,390]]){
  const reduced=name==='reduced';
  const page=await browser.newPage({viewport:{width,height},locale:'ja-JP',reducedMotion:reduced?'reduce':'no-preference',
    ...(name==='desktop'?{recordVideo:{dir:out+'/video',size:{width,height}}}:{})});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await apiFixture(page,r=>{
    const p=new URL(r.url).pathname;
    if(p==='/api/auth/me')return {user:{id:'entry-1207',display:'シーカー',credits:1200,exp:470,avatar:'SEEKER_BLUE'}};
    if(p==='/api/expedition/save')return null;
    if(p==='/api/social/friends')return {friends:[],incoming:[],outgoing:[],challenges:[]};
    if(p==='/api/rewards/tutorial')return {offered:true,keys:[]};
    if(p==='/api/rank/me')return {rating:{season:'2026-10',mmr:1580,rank:5,tier:'gm',wins:1,losses:0}};
    return {ok:true,country:'JP',stage:'complete',items:[],entries:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{},dailies:[]};
  });
  await page.addInitScript(()=>{
    window.flow=[];
    const sample=()=>{
      const ink=document.querySelector('.home-entrance-stage');
      const stage=ink?.dataset.variant||(document.querySelector('.game-loading')?'chart':document.querySelector('#mode-client:not([hidden])')?'picker':document.querySelector('.lounge-home')?'native':'boot');
      if(stage!==window.flow.at(-1)?.stage)window.flow.push({stage,ms:Math.round(performance.now())});
      if(stage!=='picker')requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('#mode-client');
  const home=page.frameLocator('#nocturne-home');
  if(!reduced){
    await page.waitForFunction(()=>document.querySelector('.screen-loader')?.style.clipPath.includes('evenodd'),undefined,{timeout:20000});
    assert(await page.locator('#mode-client').evaluate(el=>el.inert));
    assert.equal(await page.locator('.screen-loader progress').evaluate(el=>el.value),100);
    await page.waitForTimeout(238);
    await page.screenshot({path:out+'/'+name+'-ink.jpg',quality:94});
  }
  await frame.locator('.ticket.lore').waitFor({state:'visible'});
  await page.waitForSelector('.screen-loader',{state:'detached'});
  await page.waitForTimeout(150);
  const flow=await page.evaluate(()=>window.flow);
  console.log(name,flow,errors);
  assert(!flow.some(({stage})=>stage==='native'||stage==='azure-fan'));
  assert.equal(flow.some(({stage})=>stage==='silver-ink'),!reduced);
  assert.equal(flow.at(-1).stage,'picker');
  assert.equal(await page.locator('.home-entrance-stage,.home-entrance-card').count(),0);
  assert.equal(await page.locator('#mode-client').evaluate(el=>el.inert),false);
  assert.equal(await page.locator('#app').evaluate(el=>el.inert),true);
  assert(await page.locator('.home-shortcuts').isHidden());
  await page.screenshot({path:out+'/'+name+'-picker.jpg',quality:94});
  const enter=async route=>{
    const lore=route==='lore';
    const target=frame.locator(lore?'#selection':'#content');
    await frame.locator('.ticket.'+route).click();
    if(!reduced){
      await frame.locator('body[data-split="'+route+'"] .dual-entry').waitFor({timeout:3000});
      assert(await frame.locator('#lobby').evaluate(el=>el.inert));
      await target.evaluate(el=>new Promise((resolve,reject)=>{
        const start=performance.now();
        function check(){
          if(el.style.clipPath.startsWith('polygon'))return resolve();
          if(performance.now()-start>4000)return reject(Error('missing live aperture'));
          requestAnimationFrame(check);
        }
        check();
      }));
      await page.waitForTimeout(175);
      await page.screenshot({path:out+'/'+name+'-'+route+'-split.jpg',quality:94});
    }else assert.equal(await frame.locator('.dual-entry').count(),0);
    await frame.locator('body[data-page="'+route+'"]:not([data-split])').waitFor({state:"attached",timeout:5000});
    assert.equal(await frame.locator('.dual-entry,#lobby[inert],#content[inert]').count(),0);
    assert.equal(await target.evaluate(el=>el.style.clipPath),'');
    assert.equal(await page.locator('#mode-client[data-split]').count(),0);
    if(lore){
      await home.locator('[data-a="play:0"]').waitFor();
      assert(await page.locator('#ranked').isHidden());
      assert(await page.locator('.home-shortcuts').isHidden());
      assert.equal(await page.locator('#app').evaluate(el=>el.inert),false);
    }else{
      await frame.frameLocator('#slot iframe').locator('.chronicle .home-actions').waitFor();
      assert(await page.locator('.home-shortcuts').isHidden());
    }
    await page.screenshot({path:out+'/'+name+'-'+route+'.jpg',quality:94});
    if(lore)await home.locator('[data-a=picker]').click();
    else await frame.locator('#leave').click();
    await frame.locator('.ticket.'+route).waitFor();
    assert(await frame.locator('.ticket.'+route).evaluate(el=>el===document.activeElement));
    assert.equal(await frame.locator('#slot iframe').count(),0);
  };
  await enter('lore');
  await enter('rebirth');
  if(!reduced){
    await frame.locator('.ticket.lore').click();
    await frame.locator('.dual-entry').waitFor({timeout:3000});
    await page.keyboard.press('Escape');
    await frame.locator('.dual-entry').waitFor({state:'detached',timeout:650});
    await home.locator('[data-a=picker]').click();
    await frame.locator('.ticket.lore').waitFor();
  }
  console.log(name,'both mode entries and return OK',errors);
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
