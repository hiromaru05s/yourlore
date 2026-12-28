import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'/Users/hiromaru05s/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const out=process.env.LORE_TEST_OUTPUT||'/tmp/lore-daily-quest-qa';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
page.on('pageerror',e=>{errors.push(e.stack??e.message);console.error(e.stack??e.message);});
const user={id:'daily-card-qa',email:'qa@example.invalid',display:'シーカー',credits:2480,wins:0,losses:0,exp:50};
let dailies=[
 {slot:0,day:'2026-10-27',revision:0,quest:{kind:'damage',reward:350,target:150},progress:90,claimed:false,rerollsLeft:3},
 {slot:1,day:'2026-10-27',revision:0,quest:{kind:'shield',reward:350,target:20},progress:5,claimed:false,rerollsLeft:3},
 {slot:2,day:'2026-10-27',revision:0,quest:{kind:'draw',reward:400,target:10},progress:10,claimed:true,rerollsLeft:3},
];
const data=()=>({credits:user.credits,resetsAt:Date.now()+86400000,daily:dailies[0],dailies,bot:{},online:35,ranked:120});
const writes=[];let failClaim=false;
await page.addInitScript(()=>{if(!localStorage.getItem('lore_lang'))localStorage.setItem('lore_lang','ja');});
await apiFixture(page,async req=>{
 const p=new URL(req.url).pathname;
 if(req.method==='POST')writes.push({path:p,body:req.body});
 if(p==='/api/expedition/save')return null;
 if(p==='/api/collection/season')return {xp:100,taken:[0]};
 if(p==='/api/onboarding')return {stage:'complete',credits:user.credits};
 if(p==='/api/auth/me')return {user};if(p==='/api/geo')return {country:'JP'};
 if(p==='/api/rank/me')return {rating:{season:'2026-10',mmr:1320,wins:20,losses:10,peak_mmr:1320,rank:8,tier:'gold'}};
 if(p==='/api/rewards/tutorial')return {keys:[],credits:user.credits,offered:true};
 if(p==='/api/collection')return {credits:user.credits,starterCards:{}};
 if(p==='/api/rewards/progression')return data();
 if(p==='/api/rewards/daily/claim'){
  if(failClaim){failClaim=false;throw Error('simulated interrupted response');}
  const q=dailies[req.body.slot];assert.equal(req.body.day,q.day);assert.equal(req.body.revision,q.revision);assert(q.progress>=q.quest.target);
  await new Promise(resolve=>setTimeout(resolve,350));const amount=q.claimed?0:q.quest.reward;q.claimed=true;user.credits+=amount;return {...data(),amount};
 }
 if(p==='/api/rewards/daily/reroll'){const q=dailies[req.body.slot];assert.equal(req.body.day,q.day);assert.equal(req.body.revision,q.revision);assert.equal(req.body.slot,1);dailies=dailies.map(x=>({...x,rerollsLeft:2}));dailies[1]={...dailies[1],revision:1,quest:{kind:'heal',target:40,reward:300},progress:0};return data();}
 return {ok:true,keys:[],friends:[],incoming:[],outgoing:[],challenges:[],gifts:[],items:[],unreadCount:0};
});
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5331';
const layouts=[];
const capture=async name=>{if(process.env.LORE_CAPTURE!=='0')await page.screenshot({path:out+'/'+name+'.png',animations:'disabled'});};
const refresh=async()=>{
 const count=await page.locator('.dq-entry').first().elementHandle();
 await page.evaluate(()=>document.dispatchEvent(new Event('lore:rewards')));
 await page.waitForFunction(node=>!node.isConnected,count);
 await count.dispose();
};
const open=async lang=>{
 if(lang)await page.evaluate(value=>localStorage.setItem('lore_lang',value),lang);
 await page.goto(origin);
 await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor({timeout:45000});
 await page.locator('#openQuests').evaluate(button => button.click()); // standalone quest cards
 await page.locator('#dailyReward[open] .dq-meter').first().waitFor();
 await page.waitForFunction(()=>document.querySelector('#dailyReward time')?.textContent.includes(':'));
};
const checkLayout=async(w,h,name)=>{
 await page.setViewportSize({width:w,height:h});
 await page.waitForTimeout(300);
 const geom=await page.locator('#dailyReward').evaluate(async panel=>{
   const rect=panel.getBoundingClientRect();
   const cards=[...panel.querySelectorAll('.dq-entry')];
   await Promise.all(cards.map(card=>card.querySelector('img').decode()));
   const boxes=cards.map(card=>card.getBoundingClientRect());
   return {width:rect.width,height:rect.height,x:rect.x,y:rect.y,
     overflow:panel.scrollWidth-panel.clientWidth,
     aligned:boxes.every(box=>innerWidth>640?box.top===boxes[0].top:box.left===boxes[0].left),
     actionsFit:cards.every((card,i)=>{
       const action=card.querySelector('.dq-task').getBoundingClientRect();
       const reward=card.querySelector('.lds-wallet').getBoundingClientRect();
       return reward.right<=action.left && action.right<=boxes[i].right+1 && action.bottom<=boxes[i].bottom+1;
     })};
 });
 assert(geom.x>0&&geom.y>0&&Math.abs(geom.x*2+geom.width-w)<2&&Math.abs(geom.y*2+geom.height-h)<2,'centered popup with HOME margins');
 assert(geom.overflow<=1&&geom.actionsFit&&geom.aligned,JSON.stringify({name,w,h,geom}));
 layouts.push({w,h,name,...geom});await capture(name+'-'+w+'x'+h);
};
try {
 await open();
 const close=page.locator('#closeQuests.lds-icon-button');
 assert.equal(await close.evaluate(b=>b.offsetWidth===42 && b.offsetHeight===42 &&
   b.querySelector('svg').getBoundingClientRect().width===42 && getComputedStyle(b).backgroundImage==='none'),true);
 assert.equal(await page.locator('[data-quest] .lds-action-icon[viewBox="7 7 22 22"]').count(),2);
 await close.click();
 assert.equal(await page.locator('#dailyReward[open]').count(),0);
 await page.locator('#openQuests').evaluate(button => button.click()); // standalone quest cards
 await page.waitForSelector('#dailyReward[open]');
 assert.equal(await page.locator('.dq-task').count(),3);
 assert.equal(await page.locator('.dq-meter').first().getAttribute('value'),'90');
 assert.deepEqual(await page.locator('#modeReward progress').evaluateAll(els=>els.map(e=>[e.value,e.max])),[[120,600],[35,200]]);
 for(const [w,h] of [[1440,900],[1280,720],[1024,600],[390,844],[320,640],[844,390]])await checkLayout(w,h,'home');
 await page.setViewportSize({width:1280,height:800});
 const confirm=page.locator('dialog.lds-dialog:not(#dailyReward)[open] .lds-row button');
 await page.locator('[data-quest="1"]').click();await confirm.first().waitFor();
 await capture('confirmation');
 await confirm.first().click();
 assert.equal(writes.filter(w=>w.path.includes('/rewards/')).length,0);
 assert(await page.locator('#dailyReward[open]').isVisible());
 await page.locator('[data-quest="1"]').click();await confirm.last().click();
 await page.waitForFunction(()=>document.querySelectorAll('.dq-title')[1]?.textContent.includes('回復'));
 assert.equal(await page.locator('.dq-meter').nth(1).getAttribute('value'),'0');
 assert.equal(await page.locator('.dq-meter').nth(0).getAttribute('value'),'90');
 assert.equal(await page.locator('.dq-summary b').last().innerText(),'2');
 assert.equal(await page.locator('.is-complete button').count(),0);
 assert.equal(writes.filter(w=>w.path.includes('/daily/reroll')).length,1);
 dailies=dailies.map(q=>({...q,rerollsLeft:0}));await refresh();
 assert.equal(await page.locator('[data-quest]:disabled').count(),2);
 dailies[0]={...dailies[0],quest:{kind:'starterWin',card:'非常に長いクエスト対象カード名',target:3,reward:300},progress:1};
 await refresh();await checkLayout(320,640,'long-name');
 // A spent replacement allowance must not disable claims.
 dailies[0]={...dailies[0],quest:{kind:'damage',target:150,reward:350},progress:90};
 dailies[1].progress=dailies[1].quest.target;
 const mixed=structuredClone(dailies);
 for(const lang of ['ja','en','ko']){
   await open(lang);
   assert.equal(await page.locator('.dq-entry.is-active [data-quest]:disabled').count(),1);
   assert.equal(await page.locator('.dq-entry.is-ready [data-claim]:enabled').count(),1);
   assert.equal(await page.locator('.dq-entry.is-complete').count(),1);
   for(const [w,h] of [[1440,900],[390,844],[320,640],[844,390],[667,375]])await checkLayout(w,h,'mixed-'+lang);
 }
 dailies=dailies.map(q=>({...q,progress:q.quest.target,claimed:false}));await refresh();
 await checkLayout(320,640,'all-ready');
 assert.equal(await page.locator('.dq-claim').count(),3);
 dailies=structuredClone(mixed);await open('ja');
 failClaim=true;await page.locator('.dq-claim').click();await page.waitForFunction(()=>document.querySelector('.dq-notice')?.textContent.includes('再度'));
 assert.equal(user.credits,2480);assert(await page.locator('.dq-claim').isEnabled());
 const before=writes.filter(w=>w.path.endsWith('/daily/claim')).length;
 await page.locator('.dq-claim').evaluate(b=>{b.click();b.click();});
 await page.waitForFunction(()=>document.querySelector('.dq-notice')?.textContent.includes('+300'));
 assert.equal(user.credits,2780);assert.equal(writes.filter(w=>w.path.endsWith('/daily/claim')).length,before+1);
 assert.equal(await page.locator('.dq-entry.is-complete').count(),2);assert.equal(await page.locator('.dq-claim').count(),0);
 await capture('claimed-mobile');await open();assert.equal(await page.locator('.dq-entry.is-complete').count(),2);assert.equal(await page.locator('.dq-claim').count(),0);
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/report.json',JSON.stringify({scope:'real HOME + mocked account/rewards API',layouts,errors,writes},null,2));
 console.log('PASS three daily quests: six HOME sizes, three languages, NO/YES, independent slots, completion, shared budget, mode progress bars');
} finally {await browser.close();}
