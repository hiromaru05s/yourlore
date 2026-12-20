// Intercept every save so that rare rooms can be exercised without a campaign.
import assert from 'node:assert/strict';
import {fresh,apply} from '../client/dist/expedition/src/engine.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/expedition/?archive=stops-test',process.env.LORE_URL||'http://127.0.0.1:5294');
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const out=process.env.CAPTURE;
const types=['forge','rest','heal','rune','town','treasure','observe','casino','alliance','empty','long','full'];
try {
  const page=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:process.env.NORMAL?'no-preference':'reduce'});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  let state,writes;
  await page.route('**/api/expedition/save',async route=>{
    const request=route.request();
    if(request.method()==='GET')return route.fulfill({json:state});
    const body=request.postDataJSON();
    assert.equal(body.previousRevision,state.revision);
    state=body.save;writes++;
    await route.fulfill({json:{revision:state.revision}});
  });
  const click=async selector=>{
    await page.locator(selector).first().click();
    await page.waitForFunction(()=>!window.expeditionStatus.busy);
  };
  for(const name of types){
    const type=({alliance:'town',empty:'treasure',long:'forge',full:'heal'})[name]||name;
    const init=apply(fresh(),'START',{seed:'stop-test'});
    const node=init.run.map[1][0];
    node.type=type;init.run.hp=name==='full'?init.run.maxHp:13;
    state=apply(init,'MOVE',{id:node.id});writes=0;
    const r=state.run;
    if(type==='town')r.event.town=name==='alliance'?name:'festival';
    if(name==='empty')r.event.options=[];
    if(name==='long')r.deck.push(...r.deck.map(c=>({...c,uid:c.uid+'b'})));
    await page.goto(url.href);
    await click('[data-act=resume]');
    await page.locator('main[data-stop="'+type+'"]').waitFor();
    if(out){
      await page.evaluate(()=>document.fonts.ready);
      for(const [width,height] of [[1440,810],[390,844],[844,390],[320,640]]){
        await page.setViewportSize({width,height});
        await page.waitForTimeout(width===1440&&process.env.NORMAL?710:100);
        await page.screenshot({path:out+'/'+name+width+'.jpg',quality:88});
        const extra=await page.locator('.stop-body').evaluate(el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
        assert(extra.every(n=>n<=1),name+' overflow at '+width+' by '+extra);
      }
      await page.setViewportSize({width:1440,height:810});
    }
    if(type==='forge'){
      if(name==='long')await click('[data-step="1"]');
      await click('[data-act=forge-card]:first-child');
      assert(await page.locator('[data-kind=power]').isDisabled());
      await click('[data-act=forge-card]:nth-child(4)');
      await click('[data-kind=power]');
      assert.equal(state.run.deck[3].up,1);
    }else if(name==='full'){
      assert(await page.locator('.stop-body .commit').isDisabled());
      await click('[data-choice=skip]');
      assert.equal(state.run.gold,r.gold);
    }else if(type==='town'){
      await click(name==='alliance'?'[data-choice=ally]':'[data-choice=trade]');
      assert.equal(state.run.gold,name==='alliance'?85:80);
    }else{
      if(r.event.options?.length)await click('[data-act=pick-stop]:nth-child(2)');
      await click('.stop-body .commit');
      if(type==='rest')assert.equal(state.run.hp,28);
      if(type==='heal')assert.equal(state.run.hp,35);
      if(type==='observe')assert.equal(state.run.deck.at(-1).id,r.event.options[1]);
      if(type==='treasure'&&name!=='empty')assert(state.run.relics.includes(r.event.options[1]));
      if(type==='casino')assert.match(state.run.notice,/出目/);
      if(type==='rune')assert(state.run.runeXP>=2);
    }
    assert.equal(writes,1);
    assert.equal(state.run.phase,'map');
    await page.locator('main.road').waitFor();
    console.log('passed',name);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
