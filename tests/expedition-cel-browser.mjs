// Run with client/expedition/scripts/local-preview.mjs in another terminal.
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=new URL('/expedition/?archive=local-guest-user',process.env.LORE_URL||'http://127.0.0.1:5294');
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname));
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for(const reduced of [true,false]){
    const viewport=reduced?{width:320,height:640}:{width:1440,height:810};
    const page=await browser.newPage({viewport,reducedMotion:reduced?'reduce':'no-preference'});
    page.setDefaultTimeout(7000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{if(r.status()>=400||r.url().includes('/api/'))errors.push(r.url());});
    const ready=()=>page.waitForFunction(()=>window.expeditionStatus&&!window.expeditionStatus.busy);
    const control=act=>page.locator('[data-act="'+act+'"]').first();
    const click=async act=>{
      await (act.startsWith('.')?page.locator(act).first():control(act)).click();
      await ready();
    };
    async function scene(n){
      const root=page.locator('main[data-scene="'+n+'"]');
      await root.waitFor();
      assert.equal(await root.locator('.cel-bg canvas').count(),1);
      // Background art extends beyond the crop. Only the controls must fit.
      await root.evaluate(async el=>{
        await document.fonts.ready;
        await Promise.all(el.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect.getTiming().iterations)).map(a=>a.finished.catch(()=>{})));
      });
      assert.deepEqual(await root.locator('button').evaluateAll(buttons=>buttons.filter(button=>{
        const r=button.getBoundingClientRect();
        return r.left<0||r.right>innerWidth+.5||r.top<0||r.bottom>innerHeight+.5;
      }).map(b=>b.dataset.act)),[]);
      assert.equal(await root.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.effect.getTiming().iterations===Infinity)),!reduced);
      const file=['','hall-daylight','road','stall-daylight','lake-daylight'][n];
      await page.waitForFunction(file=>getComputedStyle(document.querySelector('.cel-bg')).backgroundImage.includes('/art/expedition/'+file+'.webp'),file);
      if(n===3)await page.waitForFunction(()=>{
        const canvas=document.querySelector('.cel-bg canvas');
        return canvas.getContext('2d').getImageData(1190,160,320,267).data.some(channel=>channel);
      });
      // Sample the figure itself, independent of the animated menu and foreground.
      if(n!==4){
        const changed=await root.locator('canvas').evaluate(async (el,n)=>{
          const c=el.getContext('2d');
          const region=[null,[1210,530,320,330],[1140,90,375,288],[1190,160,320,267]][n];
          const read=()=>c.getImageData(...region).data;
          const a=read();
          if(!a.some(channel=>channel))throw Error('Missing character');
          await new Promise(resolve=>setTimeout(resolve,420));
          const b=read();
          return a.some((value,i)=>Math.abs(b[i]-value)>20);
        },n);
        assert.equal(changed,!reduced);
      }
    }
    await page.goto(url.href);
    await ready();
    await scene(1);
    assert(await control('resume').isDisabled());
    await page.keyboard.press('Enter');
    await ready();
    await page.locator('[data-next]').click();
    await page.locator('.fixed .cardwrap').click();
    assert.equal(await page.locator('.fixed [data-key=attune]').count(),1);
    await page.locator('.load.cards [data-index="3"] .cardwrap').click();
    await page.locator('.store.cards [data-key=berserk]').click();
    assert.equal(await page.locator('.load.cards [data-index="3"] [data-key=berserk]').count(),1);
    await page.locator('[data-start]').click();
    await ready();
    await click('.type-gather[data-act=move]');
    await scene(4);
    await click('gather-add');
    await click('gather-add');
    assert.equal(await page.locator('.stones [aria-pressed=true]').count(),0);
    for(const c of ['white','green','blue'])await click('.stones [data-color='+c+']');
    assert.equal(await page.locator('.stones button:disabled').count(),2);
    await click('gather-confirm');
    await click('.type-merchant[data-act=move]');
    await scene(3);
    await click('buy');
    assert.equal(await page.locator('.goods button:disabled').count(),1);
    await page.reload();
    await ready();
    await scene(1);
    await click('resume');
    await scene(3);
    assert.equal(await page.locator('.goods button:disabled').count(),1);
    await click('reroll');
    await click('leave-shop');
    await page.locator('main.road').waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Passed all four scenes',viewport,'reduced motion',reduced);
  }
}finally{await browser.close();}
