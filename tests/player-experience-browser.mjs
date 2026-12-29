import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5637';
const out=process.env.LORE_TEST_OUTPUT||'/tmp/lore-level-checks';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'});
page.setDefaultTimeout(60000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>localStorage.setItem('lore_lang','ja'));
// Old cached account responses must not reintroduce a level.
const user={id:'profile-qa',display:'hiromaru05s',avatar:'SEEKER_BLUE',wins:99,losses:99,credits:200,exp:470};
await apiFixture(page,r=>{
 const path=new URL(r.url).pathname;
 if(path==='/api/auth/me')return {user};
 if(path==='/api/rank/me')return {rating:{season:'2026-12',tier:'iron',mmr:1000,rank:1}};
 if(path==='/api/social/profile')return {profile:{...user,self:true,created_at:Date.now(),mmr:1000,tier:'iron',rank:1,season:'2026-12',recent:[]}};
 if(path==='/api/expedition/save')return null;
 if(path.includes('tutorial'))return {offered:true,keys:[]};
 return {ok:true,country:'JP',keys:[],credits:200,friends:[],incoming:[],outgoing:[],challenges:[],items:[],entries:[],bot:{},dailies:[]};
});
try {
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.locator('.rift-start').click();
 await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor();
 const home=page.frameLocator('#nocturne-home');
 const badge=home.locator('header .is-me');
 await badge.waitFor();
 await badge.locator('img').evaluate(img=>img.decode());
 console.log(origin,await badge.locator('img').evaluate(img=>img.currentSrc));
 for(const [width,height] of [[1920,1080],[1280,720],[390,844],[320,568],[844,390]]){
  await page.setViewportSize({width,height});
  await badge.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  assert.equal(await badge.textContent().then(s=>s.trim()),user.display);
  assert.equal(await badge.getAttribute('title'),user.display);
  assert.equal(await badge.getAttribute('aria-description'),user.display);
  assert.equal(await badge.locator('.player-exp,.player-level').count(),0);
  const box=await badge.boundingBox();
  assert(box.x>=-1&&box.x+box.width<=width+1);
  const label=await badge.locator('strong').boundingBox();
  assert(Math.abs(label.y+label.height/2-box.y-box.height/2)<2);
  await badge.screenshot({path:out+'/badge-'+width+'.png'});
  console.log(width,box);
 }
 await page.setViewportSize({width:1920,height:1080});
 await badge.click();
 await page.locator('#pfName').waitFor();
 assert.equal(await page.locator('#pfName').innerText(),user.display);
 assert.equal(await page.locator('.pf-experience,.lounge-experience').count(),0);
 assert.doesNotMatch(await page.locator('#pbody').innerText(),/Lv\.|EXP|シーカーレベル/);
 await page.locator('.record-id').screenshot({path:out+'/profile.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS player name, avatar, tooltip, profile navigation and responsive layout');
} finally { await browser.close(); }
