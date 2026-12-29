import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { apiFixture } from './helpers/api-fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5583';
const requireClick = process.env.LORE_MUSIC_CLICK === '1';
const out = process.env.LORE_TEST_OUTPUT || '/tmp/lore-home-music';
const browser = await chromium.launch({ channel:'chrome', headless:true, args:requireClick ? [] : ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport:{width:1280,height:720}, serviceWorkers:'block' });
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror', e=>errors.push(e.stack ?? e.message));
  await apiFixture(page, request=>{
    const p=new URL(request.url).pathname;
    if(p==='/api/auth/me')return {user:{id:'music-qa',display:'シーカー',avatar:'SEEKER_BLUE',wins:12,losses:5,credits:840}};
    if(p==='/api/gifts')return {items:[],unreadCount:0};
    if(p==='/api/geo')return {country:'JP'};
    if(p==='/api/rank/me')return {rating:{season:'2026-10',mmr:1144,tier:'silver'}};
    if(p==='/api/rewards/tutorial')return {offered:true,keys:[],credits:840};
    if(p==='/api/social/friends')return {friends:[],incoming:[],outgoing:[],challenges:[]};
    return {ok:true,keys:[]};
  });
  // Give the music response a reproducible slow-network delay. All media decoding
  // and playback, HOME assets and its entrance run in the actual browser/app.
  await page.route('**/music/yohaku-to-zankyo-loop.mp3', async route=>{
    await new Promise(r=>setTimeout(r,2500));
    await route.continue();
  });
  await page.addInitScript(()=>{
    window.musicQA={ready:[],tracks:[],loops:[]};
    const nativeFetch=window.fetch;
    window.fetch=function(input,...args){
      if(String(input).includes('yohaku-to-zankyo-loop'))musicQA.loadStarted=performance.now();
      return nativeFetch.call(this,input,...args);
    };
    const nativeStart=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.context instanceof AudioContext && this.loop && this.buffer?.duration>200){
        const trace={node:this,at:performance.now(),offset:args[1],ended:false};
        this.addEventListener('ended',()=>trace.ended=true);
        musicQA.loops.push(trace);
      }
      return nativeStart.apply(this,args);
    };
    document.addEventListener('lore:screen-ready',()=>musicQA.ready.push(performance.now()));
    const NativeAudio=window.Audio;
    window.Audio=class extends NativeAudio {
      constructor(...args){
        super(...args);
        const trace={url:String(args[0]),created:performance.now(),events:[],audio:this};
        musicQA.tracks.push(trace);
        for(const name of ['loadstart','canplay','playing','pause'])this.addEventListener(name,()=>trace.events.push({name,at:performance.now()}));
      }
    };
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const start=page.locator('.rift-start');
  await start.waitFor();
  if(!requireClick) await page.waitForFunction(()=>musicQA.tracks.some(t=>t.url.includes('mana-echo') && !t.audio.paused && t.audio.currentTime>0));
  assert.equal(await page.evaluate(()=>musicQA.loops.length),0);
  await start.click();
  await page.waitForFunction(()=>musicQA.ready.length && musicQA.loops[0]?.node.context.state==='running');
  const result=await page.evaluate(async()=>{
    const l=musicQA.tracks.find(t=>t.url.includes('mana-echo'));
    const {node,at}=musicQA.loops[0],{buffer}=node;
    const ac=new OfflineAudioContext(2,8192,buffer.sampleRate);
    const s=ac.createBufferSource();
    s.buffer=buffer;s.loop=node.loop;s.connect(ac.destination);
    s.start(0,(buffer.length-4096)/buffer.sampleRate);
    const rendered=await ac.startRendering();
    const x=rendered.getChannelData(0);
    const continuous=x.every((v,i)=>Math.abs(v-buffer.getChannelData(0)[(i+buffer.length-4096)%buffer.length])<.0001);
    const rms=Math.sqrt(x.reduce((sum,v)=>sum+v*v,0)/x.length);
    return {loadingAt:l.events.find(e=>e.name==='playing')?.at,loadingReleased:l.audio.paused&&!l.audio.hasAttribute('src'),
      ready:musicQA.ready[0],loadStarted:musicQA.loadStarted,gapMs:at-musicQA.ready[0],duration:buffer.duration,
      continuous,rms,active:musicQA.tracks.filter(t=>!t.audio.paused).length+musicQA.loops.filter(t=>!t.ended).length};
  });
  console.log(JSON.stringify(result));
  assert(result.loadingAt<result.ready && result.loadingReleased);
  assert(result.loadStarted<result.ready,'preload during HOME preparation');
  assert(result.gapMs>=590 && result.gapMs<1800);
  assert(Math.abs(result.duration-211.14)<.002 && result.continuous && result.rms>.003);
  assert.equal(result.active,1);
  const hud=page.frameLocator('#nocturne-home');
  const toggle=hud.locator('.home-sound-toggle');
  await toggle.click();
  await page.waitForFunction(()=>musicQA.loops.every(t=>t.ended));
  await toggle.click();
  await page.waitForFunction(()=>musicQA.loops[1]?.offset>0);
  await hud.locator('[data-a=cards]').first().click();
  await page.locator('.folio-door').first().waitFor();
  await hud.locator('[data-a=home]').first().click();
  await page.waitForSelector('.folio-door',{state:'detached'});
  assert(await page.evaluate(()=>musicQA.loops.length===2&&!musicQA.loops[1].ended),'menu navigation keeps the same voice');
  assert.deepEqual(errors,[]);
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(out+'/browser.json',JSON.stringify({origin,requireClick,networkDelayMs:2500,...result,errors,boundary:'API fixture; actual HOME, entrance and decoded loop; browser autoplay mode recorded by requireClick'},null,2)+'\n');
  await page.screenshot({path:out+'/home.png'});
  console.log(JSON.stringify(result));
}finally{await browser.close();}
