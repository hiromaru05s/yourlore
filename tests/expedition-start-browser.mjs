// Run after npm run build, against a preview of client/dist. All saves are
// intercepted in a disposable context, including when checking a release.
import assert from 'node:assert/strict';
import {apply,fresh} from '../client/dist/expedition/src/engine.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const url=new URL('/expedition/?archive=entry-test',process.env.LORE_URL||'http://127.0.0.1:5481');
try{
  for(const mode of ['battle','elite','boss','conflict']){
    const reduced=mode==='elite';
    const viewport=reduced?{width:844,height:390}:{width:1280,height:800};
    const page=await browser.newPage({viewport,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let save=apply(fresh(),'START',{seed:'human-0'});
    save.run.items=[{id:'bomb',uid:'one'},{id:'bomb',uid:'two'}];
    const row=save.run.map[1],node=row.find(n=>n.type==='battle');
    if(mode==='elite'||mode==='boss')node.type=node.enemy=mode;
    if(mode==='elite')Object.assign(row[0],{type:'battle',enemy:'skirmish'});
    let writes=0;
    await page.route('**/api/expedition/save',async route=>{
      const req=route.request();
      if(req.method()==='GET')return route.fulfill({json:save});
      writes++;
      if(mode==='conflict')return route.fulfill({status:409,json:{}});
      const body=req.postDataJSON();
      assert.equal(body.previousRevision,save.revision);
      save=body.save;
      await route.fulfill({json:{revision:save.revision}});
    });
    await page.addInitScript(()=>{
      window.seenOpening=false;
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
    const ready=async kind=>{
      await frame.locator('body[data-ready=true]').waitFor();
      const info=await frame.locator('#duel').evaluate(root=>({
        encounter:root.dataset.encounter,loader:window.seenOpening,hand:root.querySelectorAll('#hand .card').length
      }));
      assert.deepEqual(info,{encounter:kind,loader:false,hand:5});
      assert.equal(await frame.locator('#pile-oppDeck').isVisible(),kind!=='battle');
      assert.equal(await page.locator('iframe.expedition-duel:not([inert])').count(),1);
    };
    await page.goto(url.href);
    await click('resume');
    const button=page.locator('button[data-node="'+node.id+'"]');
    if(mode==='battle')await frame.locator('#duel[data-scene-ready=true]').waitFor({state:'attached'});
    const t=Date.now();
    await button.click();
    if(mode==='conflict'){
      await page.locator('.sync-error').waitFor();
      assert.equal(await page.locator('iframe.expedition-duel').count(),0);
    }else{
      await ready(mode);
      console.log(mode,Date.now()-t,'ms to visible hand');
      assert.equal(writes,1);
      await frame.locator('#camp').click();
      await click('resume');
      await ready(mode);
      assert.equal(writes,1);
      if(mode==='battle'){
        for(let i=0;i<2;i++)await frame.locator('#pack button').first().click();
        await click('reward-skip');
        await page.locator('button.type-battle').first().click();
        await ready('battle');
        assert.equal(writes,5);
        await frame.locator('#endBtn').click();
        await frame.locator('#chapter').filter({hasText:'第2ラウンド'}).waitFor({state:'attached'});
      }
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}finally{await browser.close();}
