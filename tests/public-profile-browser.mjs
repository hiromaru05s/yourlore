import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
import {profileSamples} from './fixtures/publicProfile.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5173';
const out=process.env.LORE_TEST_OUT;
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome'});
try{
  for(const lang of ['ja','en','ko']){
    const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(12000);
    await page.addInitScript(lang=>localStorage.setItem('lore_lang',lang),lang);
    let slow=false,fail=false,empty=false;
    await apiFixture(page,async({url})=>{
      const endpoint=url.replace('/api/','/');
      const data=profileSamples(endpoint);
      if(data?.profile){
        if(slow&&data.profile.id==='sample1')await new Promise(resolve=>setTimeout(resolve,700));
        if(fail){fail=false;return {};}
        if(empty){empty=false;data.profile.ranked.games=0;}
      }
      return data;
    });
    const first=s=>page.locator(s).first();
    const click=s=>first(s).click();
    const text=s=>first(s).textContent();
    const home=page.frameLocator('#nocturne-home');
    const capture=async name=>{
      await page.waitForTimeout(160);
      const sizes=await page.locator('.profile-content').evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
      assert(sizes[1]<=sizes[0]+1,lang+name+sizes);
      assert(await first('.peer-bar').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&[...e.querySelectorAll('button:not([hidden])')].every(b=>b.scrollWidth<=b.clientWidth+1)),lang+name+' toolbar');
      if(out)await page.screenshot({path:`${out}/${lang}-${name}.png`});
    };
    const player=async name=>page.locator('.peer-name>strong').filter({hasText:name}).waitFor();
    const next='[data-step="1"]',prev='[data-step="-1"]';
    await page.goto(origin+'/?from=home&lang='+lang,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#nocturne-stage:not([hidden]):not([inert])');
    await home.locator('[data-a=rank]').click();
    await first('.ladder-person').press('Enter');
    await player('月しずく');
    assert.equal(await page.locator('.peer-cards button').count(),9);
    assert.equal(await page.locator('.peer-new').count(),2);
    assert.equal(await page.locator('.peer-picks button').count(),5);
    assert.equal(await text('.peer-total strong'),'62%');
    await capture('ranking');
    await click('[data-compare]');
    await first('.peer-table').waitFor();
    assert.equal(await text('.peer-table tbody tr:last-child td:last-child'),'57%');
    assert.match(await text('.peer-versus b'),/5.*3.*1/);
    await capture('comparison');
    await click('[data-compare]');
    await click('.peer-diff summary');
    assert.equal(await page.locator('.peer-diff button').count(),4);
    await capture('changes');
    await click('.peer-new');
    await first('#zoomOverlay').waitFor();
    assert(await first('#zoomOverlay').evaluate(e=>e.contains(document.elementFromPoint(innerWidth/2,innerHeight/2))));
    await page.keyboard.press('Escape');
    await first('#zoomOverlay').waitFor({state:'detached'});
    assert(await first('.peer-new').evaluate(e=>e===document.activeElement));
    await click('[data-peer-deck="1"]');
    assert.equal(await page.locator('.peer-new').count(),0);
    assert(await first('[data-peer-deck="2"]').isDisabled());
    const top=()=>first('.peer-bar').evaluate(e=>e.getBoundingClientRect().top);
    const baseline=await top();
    await click(next);await player('Luna');await capture('private');
    assert.equal(await page.locator('.peer-score,.peer-rank,.peer-panels').count(),0);
    assert(Math.abs(await top()-baseline)<1,'Player navigation must not move');
    assert(await first('[data-compare]').isHidden());
    await click(next);await player('ハル');
    await first('.peer-same').waitFor();
    await click(next);await player('アステル');
    assert.equal(await page.locator('.peer-games button').count(),1);
    await page.setViewportSize({width:320,height:640});
    await capture('long-name');
    await click(next);await player('白夜');await capture('missing');
    assert.equal(await page.locator('.peer-games').count(),0);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.peer-overlay',{state:'detached'});
    assert(await first('.ladder-person').evaluate(e=>e===document.activeElement));
    await page.setViewportSize({width:1440,height:900});
    slow=true;
    await click('.ladder-person');await player('月しずく');
    await click(next);await click(next);await player('ハル');
    await page.waitForTimeout(850);
    assert.equal(await text('.peer-name>strong'),'ハル');
    slow=false;
    fail=true;await click(prev);await click('[data-retry]');await player('Luna');
    empty=true;await click(prev);await first('.ranked-profile>.peer-empty').waitFor();
    assert.equal(await page.locator('.peer-score,.peer-panels').count(),0);
    await click('#pfClose');
    await home.locator('[data-a=home]').click();
    await home.locator('[data-a=friends]').click();
    await click('.fr-roster .fr-name');await player('月しずく');
    await click('#pfClose');
    await click('[data-pf]');await player('月しずく');
    for(const [width,height] of [[844,390],[390,844],[320,640]]){
      await page.setViewportSize({width,height});
      await capture('friends-'+width);
      if(width>760)continue;
      await click('[data-compare]');await first('.peer-table').waitFor();await capture('comparison-'+width);
      await click('[data-compare]');
      await click('[data-peer-view=buys]');await capture('picks-'+width);
      await click('.peer-picks button');
      await first('#zoomOverlay').waitFor();
      await page.keyboard.press('Escape');
      await click(next);await player('Luna');
      await click(prev);await player('月しずく');
      assert(await first('.peer-picks').isVisible());
      await click('[data-peer-view=deck]');
      await click('.peer-diff summary');
      await capture('diff-'+width);
      await click('.peer-diff summary');
    }
    await click('#pfClose');
    await page.setViewportSize({width:1440,height:900});
    await home.locator('[data-a=home]').click();
    await home.locator('[data-contact="sample0"]').first().click();
    await home.locator('[data-op=profile]').click();
    await player('月しずく');
    await capture('home');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.peer-overlay',{state:'detached'});
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('PASS public profile',lang);
  }
}finally{await browser.close()}
