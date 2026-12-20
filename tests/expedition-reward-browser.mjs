// Use client/dist for the fixtures. Intercept every save, including on production.
import assert from 'node:assert/strict';
import {apply,fresh} from '../client/dist/expedition/src/engine.mjs';
import {autoAction} from '../client/dist/expedition/src/combat.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const url=new URL('/expedition/?archive=reward-check',process.env.LORE_URL||'http://127.0.0.1:5484');
function encounter(kind){
  let save=apply(fresh(),'START',{seed:'human-13'});
  if(kind==='boss')save.run.row=save.run.map.length-2;
  const row=save.run.map[save.run.row+1];
  const node=kind==='boss'?row[0]:row.find(n=>n.type==='battle');
  if(kind==='elite')Object.assign(node,{type:kind,enemy:kind});
  save=apply(save,'MOVE',{id:node.id});
  if(kind==='defeat'){
    save.run.hp=save.run.battle.game.players[0].hp=1;
    return save;
  }
  for(let i=0;i<80&&save.run.phase==='battle';i++){
    const g=save.run.battle.game,a=autoAction(save.run);
    if(g.players[1].hp<=8&&a.type!=='enemy'&&!g.pending){
      save.run.items=[{id:'bomb',uid:'last'}];
      return save;
    }
    save=apply(save,'DUEL',a);
  }
  throw Error('No finishing strike for '+kind);
}
try{
  for(const mode of ['battle','elite','boss','reduced','resize','conflict','defeat']){
    const reduced=mode==='reduced',kind=['elite','boss','defeat'].includes(mode)?mode:'battle';
    const viewport=mode==='elite'?{width:390,height:844}:{width:1280,height:800};
    const dir=process.env.REWARD_VIDEO;
    const page=await browser.newPage({viewport,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block',
      recordVideo:dir?{dir,size:viewport}:undefined});
    page.setDefaultTimeout(15000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.text().includes('銀扇'))errors.push(m.text())});
    let save=encounter(kind),writes=0;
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
      window.deals=[];
      new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes){
          if(node.matches?.('.fan-trails')){
            window.deals.push({
              locked:!!document.querySelector('#app[inert] .reward')&&!!document.querySelector('iframe.expedition-duel[inert]'),
              prints:document.querySelectorAll('.reward-cards .fan-foil').length
            });
          }
        }
      }).observe(document,{childList:true,subtree:true});
    });
    const resume=async()=>{
      await page.goto(url.href);
      await page.locator('[data-act=resume]').first().click();
      await page.waitForFunction(()=>!window.expeditionStatus.busy);
    };
    await resume();
    const frame=page.frameLocator('.expedition-duel');
    await frame.locator('body[data-ready=true]').waitFor();
    if(dir)await page.waitForTimeout(750);
    await frame.locator(mode==='defeat'?'#endBtn':'#pack button').first().click();
    if(mode==='conflict'||mode==='defeat'){
      await page.locator(mode==='defeat'?'.result':'.sync-error').waitFor();
      if(mode==='defeat')assert.equal(save.run.reason,'death');
      assert.equal(await page.locator('.reward').count(),0);
      assert.deepEqual(await page.evaluate(()=>window.deals),[]);
    }else{
      if(mode==='resize'){
        await page.locator('.fan-trails').waitFor({state:'attached'});
        await page.setViewportSize({width:1000,height:670});
      }
      await page.locator('#app:not([inert]) .reward').waitFor();
      assert.equal(save.run.reward.kind,kind);
      assert.equal(writes,1);
      assert.deepEqual(errors,[]);
      assert.deepEqual(await page.evaluate(()=>window.deals),reduced?[]:[{locked:true,prints:3}]);
      assert.equal(await page.locator('.fan-trails,.fan-glints,.fan-foil,.silver-fan,.expedition-duel:not([inert])').count(),0);
      assert.equal(await page.locator('.gate-banner').count(),kind==='boss'?1:0);
      const cards=page.locator('[data-act=reward]');
      assert.deepEqual(await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.uid)),save.run.reward.cards);
      if(dir)await page.waitForTimeout(800);
      if(mode==='battle'){
        await resume();
        await page.locator('.reward').waitFor();
        assert.deepEqual(await page.evaluate(()=>window.deals),[]);
      }
      const gold=save.run.gold,pick=save.run.reward.cards[1];
      if(mode==='elite')await page.locator('[data-act=reward-skip]').click();
      else await cards.nth(1).click();
      await page.waitForFunction(()=>!window.expeditionStatus.busy);
      assert.equal(writes,2);
      if(mode==='elite')assert.equal(save.run.gold,gold+10);
      else assert.equal(save.run.deck.at(-1).id,pick);
      assert.equal(save.run.phase,'map');
    }
    assert.deepEqual(errors,[]);
    await page.close();
    if(dir)await page.video().saveAs(dir+'/'+mode+'.webm');
    console.log('PASS',mode);
  }
}finally{await browser.close()}
