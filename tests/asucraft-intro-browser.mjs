/** Verify the black opening, studio fades and separate Rift reveal on a built site, using a fresh logged-out browser. */
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin=process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:42587';
const local=new URL(origin).hostname==='127.0.0.1';
const out=process.env.LORE_TEST_OUT || '/tmp/asucraft-test';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try {
  // Exercise each intro in the foreground so throttling cannot skip its reveal.
  for(const mode of ['full','tap','reduced','mute']){
    const page=await browser.newPage({locale:'ja-JP',hasTouch:true,
      viewport:mode==='full'?{width:1280,height:720}:{width:390,height:844},
      reducedMotion:mode==='reduced'?'reduce':'no-preference'});
    const errors=[],audio=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{const path=new URL(req.url()).pathname;if(path.startsWith('/sfx/asucraft-'))audio.push(path)});
    if(mode==='mute')await page.addInitScript(()=>localStorage.setItem('lore_sfx','0'));
    if(local)await page.route('**/api/**',r=>r.fulfill({json:{user:null,country:'JP'}}));
    await page.addInitScript(()=>{
      window.stages=[];
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        if(document.querySelector('[data-asucraft]')){
          window.introCue=this;
          window.cueOffset=args[1];
          window.outputDelay=(this.context.baseLatency||0)+(this.context.outputLatency||0);
          this.addEventListener('ended',()=>{window.cueEnded=true},{once:true});
        }
        return start.apply(this,args);
      };
      const poll=()=>{
        const intro=document.querySelector('[data-asucraft="wink"]');
        if (!intro && !window.stages.length && document.readyState==='loading') {
          requestAnimationFrame(poll);
          return;
        }
        let stage='done';
        if(intro){
          const css=getComputedStyle(intro), logo=getComputedStyle(intro.querySelector('svg'));
          const alpha=Number(logo.opacity), black=Number(css.opacity);
          const held=window.stages.some(x=>x.stage==='hold');
          if(css.backgroundColor!=='rgb(0, 0, 0)' || logo.transform!=='none' ||
            (alpha>0 && black<1)) window.invalidBlend=true;
          if(black<1) {
            stage='rift';
            const root=document.getElementById('startup');
            if(root && getComputedStyle(root).visibility==='hidden') window.invalidBlend=true;
          } else if(alpha===1) stage='hold';
          else if(alpha>0) stage=held?'out':'in';
          else stage=held?'gap':'black';
        }
        if(stage!==window.stages.at(-1)?.stage)window.stages.push({stage,ms:Math.round(performance.now())});
        if(intro)requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    });
    await page.goto(origin,{waitUntil:'commit'});
    const cover=page.locator('[data-asucraft="wink"]');
    if(mode==='reduced'){
      await page.waitForLoadState('domcontentloaded');
      assert.equal(await cover.count(),0);
    } else {
      await cover.waitFor({timeout:6500});
      if(mode==='tap'){
        await page.touchscreen.tap(110,212);
        await cover.waitFor({state:'detached',timeout:1200});
      } else {
        const logo=cover.locator('svg[aria-label="Asucraft"]');
        const bounds=await logo.boundingBox();
        const {width,height}=page.viewportSize();
        assert(bounds.width>width*.4 && bounds.width<width && bounds.height<height);
        assert(Math.abs(bounds.x+bounds.width/2-width/2)<1);
        assert(Math.abs(bounds.y+bounds.height/2-height/2)<1);
        await page.waitForFunction(()=>window.stages.some(x=>x.stage==='hold'));
        await page.screenshot({path:out+'/'+mode+'-logo.png'});
        await cover.waitFor({state:'detached',timeout:4500});
        assert.equal(await page.evaluate(()=>!!window.invalidBlend),false,'Studio and Rift must not overlap');
      }
    }
    await page.locator('#startup').waitFor({state:'detached',timeout:18000});
    await page.locator('#email').waitFor({state:'visible',timeout:18000});
    await page.locator('.screen-loader').waitFor({state:'detached',timeout:18000});
    assert.equal(await cover.count(),0);
    const stages=await page.evaluate(()=>window.stages);
    assert.deepEqual(audio,[],'The startup cue must not need a separate download');
    const cue=await page.evaluate(()=>{
      const el=window.introCue;
      return el && {duration:el.buffer.duration,ended:!!window.cueEnded,state:el.context.state,
        offset:window.cueOffset,latency:window.outputDelay};
    });
    if(mode==='full'){
      assert(cue);
      assert(Math.abs(cue.duration-2.45)<.05);
      assert(cue.offset>=cue.latency-.005);
      assert(cue.ended);
    }
    if(mode==='reduced'||mode==='mute')assert(!cue);
    if(cue)assert.equal(cue.state,'closed');
    if(mode==='full'||mode==='mute')assert.deepEqual(stages.map(x=>x.stage),['black','in','hold','out','gap','rift','done']);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({mode,stages,audio:audio.length,cue,errors}));
    await page.close();
  }
} finally { await browser.close(); }
