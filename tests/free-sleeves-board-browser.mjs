const {chromium}=await import(process.env.LORE_PLAYWRIGHT||'playwright');
import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const out=process.env.LORE_TEST_OUTPUT||'/tmp/lore-free-sleeves-checks';await fs.mkdir(out,{recursive:true});
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5473';
const b=await chromium.launch({channel:'chrome',headless:true});
try{const p=await b.newPage({viewport:{width:1920,height:1080}}),errors=[],loaded=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().includes('/frames/sleeve_'))loaded.push({url:r.url(),status:r.status()});});
await p.goto(origin+'/draw03.html?clean',{waitUntil:'domcontentloaded',timeout:120000});
await p.waitForFunction(()=>!!window.review?.ctl,null,{timeout:120000});
const checks=[];
const file=id=>id==='default'?'sleeve_default.webp':'sleeve_indigo_eye.webp';
for(const sleeves of [['default','sleeve:indigo-eye'],['sleeve:indigo-eye','default']]){
 await p.evaluate(s=>{const {ctl,g}=window.review;g.sleeves=s;ctl.show(g)},sleeves);
 const backs=await p.locator('#oppHand .card--back').evaluateAll(ns=>ns.map(n=>getComputedStyle(n).backgroundImage));
 assert.equal(backs.length,4);
 assert(backs.every(url=>url.includes(file(sleeves[1]))));
 for(const [side,id] of [['my',sleeves[0]],['opp',sleeves[1]]]){
  const url=await p.locator('#pile-'+side+'Deck .pile-card').evaluate(n=>getComputedStyle(n).backgroundImage);
  assert(url.includes(file(id)));
  await p.evaluate(async path=>{const img=new Image();img.src=path;await img.decode()},'/frames/'+file(id));
 }
 const name=sleeves[0]==='default'?'white-self-black-opponent':'black-self-white-opponent';
 await p.screenshot({path:out+'/'+name+'.png',timeout:60000});
 checks.push({sleeves,backs});
}
for(const id of ['default','sleeve:indigo-eye'])assert(loaded.some(r=>r.url.includes(file(id))&&r.status===200));
assert.deepEqual(errors,[]);await fs.writeFile(out+'/board-check.json',JSON.stringify({viewport:{width:1920,height:1080},checks,loaded,errors,boundary:'Current GameView fixture using actual registered sleeve IDs and assets; no request/image substitution.'},null,2));console.log('PASS both sleeve IDs on each player, deck/hand art loads, no page errors');
}finally{await b.close();}
