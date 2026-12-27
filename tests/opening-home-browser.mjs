// Exercise the deployed client with a synthetic session. Never write to a live account.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:42587';
const out = process.env.LORE_TEST_OUT || '/tmp/lore-opening-test';
await mkdir(out, {recursive:true});
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for (const mode of ['full','portrait','fallback','skip','reduced']) {
    const page = await browser.newPage({
      locale:'ja-JP',viewport: mode === 'portrait' ? {width:390,height:844} : {width:1280,height:720},
      reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference',
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await apiFixture(page, ({url}) => {
      const path = new URL(url).pathname;
      if (path === '/api/auth/me')
        return {user:{id:'opening-qa',display:'シーカー',credits:1200,exp:470,avatar:'SEEKER_BLUE'}};
      if (path === '/api/rewards/tutorial') return {offered:true,keys:[]};
      if (path === '/api/rewards/single') return {tutorial:true,normalMatches:2,botClears:[],ariesCleared:false,read:[]};
      if (path === '/api/expedition/save') return null;
      return {ok:true,country:'JP',items:[],entries:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{}};
    });
    await page.addInitScript(mode => {
      if (window !== window.top) return;
      localStorage.setItem('lore_sfx','0');
      if (mode === 'fallback') {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return type === 'webgl2' ? null : original.call(this,type,...args);
        };
      }
      const stats = window.opening = {focus:false,clouds:false,enter:0,early:false,ready:false};
      const poll = () => {
        const startup = document.querySelector('#startup');
        const dial = startup?.querySelector('.loading-dial');
        const hero = document.querySelector('#nocturne-home')?.contentDocument?.querySelector('.home-sky canvas:last-child');
        if (document.querySelector('[data-asucraft]')?.style.filter && dial?.style.filter) stats.focus = true;
        if (document.querySelector('canvas[data-opening]')) stats.clouds = true;
        if (startup?.style.opacity) {
          stats.enter++;
          if (!hero?.width || startup.querySelector('progress').value !== 100 ||
              !document.querySelector('#nocturne-stage')?.inert) stats.early = true;
        }
        if (!stats.ready) requestAnimationFrame(poll);
      };
      document.addEventListener('lore:screen-ready',()=>{stats.ready=true;});
      requestAnimationFrame(poll);
    },mode);
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    if (['skip','fallback'].includes(mode)) await page.keyboard.press('Escape');
    if (mode === 'skip') {
      await page.waitForFunction(()=>opening.enter>1);
      await page.keyboard.press('Escape');
    }
    if (['full','portrait'].includes(mode)) {
      await page.waitForFunction(()=>opening.enter>0);
      for (let i=0; i<8; i++) {
        await page.screenshot({path:out+'/'+mode+'-b'+i+'.jpg',quality:91});
        await page.waitForTimeout(53);
      }
    }
    await page.waitForFunction(()=>opening.ready);
    await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor({timeout:6000});
    const stats = await page.evaluate(()=>window.opening);
    console.log(mode,stats,errors);
    assert.equal(stats.early,false);
    assert.equal(stats.enter>0,mode!=='reduced');
    if (mode === 'full' || mode === 'portrait') assert.ok(stats.focus && stats.clouds);
    if (mode === 'reduced' || mode === 'fallback') assert.equal(stats.clouds,false);
    assert.equal(await page.locator('#startup,.screen-loader,canvas[data-opening],#app[inert],#mode-client[inert]').count(),0);
    const home = page.frameLocator('#nocturne-home');
    assert.equal(await home.locator('.mode').count(),5);
    assert.equal(await home.locator('.mode[style*="opacity"]').count(),0);
    await home.locator('.mode').nth(1).focus();
    assert.equal(await home.locator('.mode').nth(1).getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser.close(); }
