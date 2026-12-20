// Run after npm run build, against a preview of client/dist. All saves are
// intercepted in a disposable context, including when checking a release.
import assert from 'node:assert/strict';
import {apply,fresh} from '../client/dist/expedition/src/engine.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const url=new URL('/expedition/?archive=entry-test',process.env.LORE_URL||'http://127.0.0.1:5481');
try{
  for(const mode of ['battle','elite','boss','reduced','conflict']){
    const reduced=mode==='reduced';
    const viewport=mode==='elite'?{width:390,height:844}:reduced?{width:844,height:390}:{width:1280,height:800};
    const page=await browser.newPage({viewport,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let save=apply(fresh(),'START',{seed:'human-0'});
    save.run.items=[{id:'bomb',uid:'one'},{id:'bomb',uid:'two'}];
    if(mode==='boss')save.run.row=save.run.map.length-2;
    const row=save.run.map[save.run.row+1];
    if(mode==='elite')Object.assign(row[0],{type:'elite',enemy:'elite'});
    const kind=reduced||mode==='conflict'?'battle':mode;
    const node=row.find(n=>n.type===kind);
    let writes=0;
    await page.route('**/api/expedition/save',async route=>{
      const req=route.request();
      if(req.method()==='GET')return route.fulfill({json:save});
      writes++;
      if(writes===1&&(mode==='conflict'||mode==='elite')){
        // The board may paint during the write, but must remain covered and inert.
        await page.frameLocator('.expedition-duel').locator('#duel[data-encounter]').waitFor({state:'attached',timeout:10000});
        await new Promise(resolve=>setTimeout(resolve,300));
        assert.equal(await page.locator('.expedition-duel[inert]:not(.silver-reveal)').count(),1);
        assert.equal(await page.locator('.silver-cut').count(),1);
        assert.equal(await page.evaluate(()=>window.reveals),0);
      }
      if(mode==='conflict')return route.fulfill({status:409,json:{}});
      const body=req.postDataJSON();
      assert.equal(body.previousRevision,save.revision);
      save=body.save;
      await route.fulfill({json:{revision:save.revision}});
    });
    await page.addInitScript(()=>{
      window.seenOpening=false;
      window.cuts=0;
      window.reveals=0;
      new MutationObserver(records=>{
        for(const r of records){
          if(r.target.matches?.('iframe.silver-reveal[inert]')&&r.target.style.clipPath.startsWith('polygon(')){
            window.reveals++;
          }
          for(const n of r.addedNodes)if(n.matches?.('.silver-cut'))window.cuts++;
        }
      }).observe(document,{childList:true,subtree:true,attributeFilter:['class']});
      const selector='.duel-loader,.game-loading,.cointoss-ov,.opening-wait,.duel-preparing';
      new MutationObserver(records=>{
        for(const r of records)for(const n of r.addedNodes)
          if(n.matches?.(selector)||n.querySelector?.(selector))window.seenOpening=true;
      }).observe(document,{childList:true,subtree:true});
    });
    const click=async act=>{
      await page.locator('[data-act="'+act+'"]').first().click();
      await page.waitForFunction(()=>!window.expeditionStatus.busy);
    };
    const frame=page.frameLocator('.expedition-duel');
    const checkMotion=async (cuts,reveals=cuts)=>{
      assert.deepEqual(await page.evaluate(()=>[window.cuts,window.reveals]),[cuts,reveals]);
      assert.equal(await page.locator('.silver-cut,.silver-foil,.silver-reveal,.silver-slash').count(),0);
    };
    const ready=async (kind,count=1)=>{
      await frame.locator('body[data-ready=true]').waitFor();
      const info=await frame.locator('#duel').evaluate(root=>({
        encounter:root.dataset.encounter,loader:window.seenOpening,hand:root.querySelectorAll('#hand .card').length
      }));
      assert.deepEqual(info,{encounter:kind,loader:false,hand:5});
      assert.equal(await frame.locator('#pile-oppDeck').isVisible(),kind!=='battle');
      assert.equal(await page.locator('iframe.expedition-duel:not([inert])').evaluate(el=>el.style.clipPath),'');
      await checkMotion(reduced?0:count);
    };
    await page.goto(url.href);
    await click('resume');
    const button=page.locator('button[data-node="'+node.id+'"]');
    if(mode==='battle')await frame.locator('#duel[data-scene-ready=true]').waitFor({state:'attached'});
    const t=Date.now();
    await button.click();
    if(mode==='conflict'){
      await page.locator('.sync-error').waitFor();
      await checkMotion(1,0);
      assert.equal(await page.locator('iframe.expedition-duel').count(),0);
    }else{
      await ready(kind);
      console.log(mode,Date.now()-t,'ms to visible hand');
      assert.equal(writes,1);
      await frame.locator('#camp').click();
      await click('resume');
      await ready(kind);
      assert.equal(writes,1);
      if(mode==='battle'){
        for(let i=0;i<2;i++)await frame.locator('#pack button').first().click();
        await click('reward-skip');
        await page.locator('button.type-battle').first().click();
        await ready('battle',2);
        assert.equal(writes,5);
        await frame.locator('#endBtn').click();
        await frame.locator('#chapter').filter({hasText:'第2ラウンド'}).waitFor({state:'attached'});
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close();}
