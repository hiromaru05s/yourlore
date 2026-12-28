// Run against the real client with isolated API, inventory and room fixtures.
// No credentials or writes to the host. LORE_TEST_ORIGIN may point to a built site.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {apiFixture} from './helpers/api-fixture.mjs';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5394';
const dir=await mkdtemp(tmpdir()+'/deck-browser-');
const out=process.env.LORE_TEST_OUT||dir;
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
 await build({stdin:{resolveDir:process.cwd(),contents:`
  export {createGame} from './client/src/shared/engine';
  export {redactFor} from './client/src/shared/protocol';
  export {sanitizeDecks} from './client/src/shared/cards';
  export {duelLook} from './client/src/shared/deckLook';`},bundle:true,format:'esm',platform:'node',outfile:dir+'/fixture.mjs'});
 const {createGame,redactFor,sanitizeDecks,duelLook}=await import(dir+'/fixture.mjs');
 const page=await browser.newPage({viewport:{width:1440,height:900},locale:'ja-JP'});
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400&&r.request().resourceType()==='image')errors.push(r.url())});
 page.setDefaultTimeout(25000);
 const mine={avatar:'NPC_NOEL',avatarFrame:'avatar:event01-04',background:'black',field:'onyx',stand:'furniture:gacha-rose',graveyard:'furniture:gacha-tidal',sleeve:'sleeve:indigo-eye',effect:'effect:crystal-facets',frame:'frame:flowing-gold'};
 const other={avatar:'NPC_VERA',avatarFrame:'silver',background:'plain',field:'ivory',stand:mine.graveyard,graveyard:mine.stand};
 let decks=sanitizeDecks({list:[{name:'星詠みの書庫'},{...other,name:'紅蓮の儀式'}]});
 const original=structuredClone(decks.list[1]);
 const user={id:'qa-a',display:'ARCHIVIST',credits:100,exp:120,avatar:'SEEKER_HOODED',wins:1,losses:0};
 await page.addInitScript(()=>localStorage.setItem('lore_lang','ja'));
 await apiFixture(page,({url,body})=>{
  switch(new URL(url).pathname){
   case '/api/expedition/save':return null;
   case '/api/auth/me':return {user:{...user,decks,deck:decks.list[decks.sel].cards}};
   case '/api/deck':
    decks=sanitizeDecks(body.decks);
    return {ok:true,decks,deck:decks.list[decks.sel].cards};
   case '/api/social/profile':return {profile:{...user,self:true,recent:[],sleeves:[mine.sleeve],avatarFrames:[mine.avatarFrame],frames:[mine.frame],effects:[mine.effect],furnitures:[mine.stand,mine.graveyard]}};
   case '/api/rewards/tutorial':return {offered:true,keys:[]};
   default:return {ok:true,country:'JP',items:[],entries:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{}};
  }
 });
 let side=0;
 await page.routeWebSocket(/.*/,socket=>socket.onMessage(raw=>{
  if(JSON.parse(raw).type!=='ready')return;
  const state=createGame({mode:'online',seed:22,starting:0,p0:{id:'qa-a',name:'ARCHIVIST'},p1:{id:'qa-b',name:'RIVAL'}}).state;
  state.turn=2;state.pending=null;
  state.deckLooks=decks.list.slice(0,2).map(duelLook);
  for(const [key,id] of Object.entries({portraitAvatars:'avatar',portraitBackgrounds:'background',sleeves:'sleeve',effects:'effect',frames:'frame'}))state[key]=decks.list.slice(0,2).map(d=>d[id]);
  socket.send(JSON.stringify({type:'init',you:side,state:redactFor(state,side),events:[]}));
 }));
 const home=page.frameLocator('iframe[title="LORE HOME"]');
 await page.goto(origin+'/');
 await page.locator('#nocturne-stage:not([hidden]):not([inert])').waitFor();
 await home.locator('.foot [data-a=cards]').click();
 await page.locator('.folio-door').last().click();
 await page.locator('.deck-banner').first().click();
 const go=k=>page.locator('#deckSettings [data-go="'+k+'"]').last().click();
 const choice=v=>page.locator('#deckSettings .option[data-id="'+v+'"]');
 await go('avatar');
 await choice('NPC_LUMI').hover();
 assert.equal(await choice('NPC_LUMI').getAttribute('aria-disabled'),'true');
 await page.keyboard.press('Escape');
 for(const [key,v] of Object.entries(mine)){
  await go(key);
  if(key==='avatarFrame'){
   assert.equal(await page.locator('#deckSettings .option').count(),25);
   assert.equal(await choice('avatar:basic-01').getAttribute('aria-disabled'),'true');
   await choice('avatar:basic-01').dispatchEvent('click');
   assert.equal(await choice('silver').getAttribute('aria-pressed'),'true');
   await choice(v).hover();
   await page.screenshot({path:out+'/frames.png'});
  }
  await choice(v).click();
 }
 await page.locator('#deckRename').click();
 await page.locator('#deckNameInput').fill('夜の書庫');
 await page.locator('#deckRenameApply').click();
 await page.locator('#deckRepresentative').click();
 await page.locator('.overlay .card').last().click();
 await page.locator('#save').click();
 await page.locator('#save:not(.dirty)').waitFor();
 for(const [key,v] of Object.entries(mine))assert.equal(decks.list[0][key],v);
 assert.equal(decks.list[0].name,'夜の書庫');assert(decks.list[0].representative);
 assert.deepEqual(decks.list[1],original);
 await page.locator('#libraryBack').click();
 await page.locator('.deck-banner').first().click();
 await page.locator('#deckRename').waitFor();
 await page.mouse.move(0,0);
 for(const [width,height] of [[1440,900],[1024,650],[390,844]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(650);
  const box=await page.locator('#deckSettings').boundingBox();
  console.log(width,box);
  assert(box.width>200 && box.height>300);
  await page.screenshot({path:out+'/deck-'+width+'.png'});
 }
 await page.setViewportSize({width:1440,height:900});
 for(side of [0,1]){
  await page.evaluate(you=>localStorage.setItem('lore_game',JSON.stringify({roomId:'test_fixture',you,ts:Date.now()})),side);
  await page.reload();
  await page.locator('#portraitMe .pt-ring[data-frame]').waitFor();
  for(const [who,sideId,prefix] of [['Me',side,'my'],['Opp',1-side,'opp']]){
   const d=decks.list[sideId],ring=page.locator('#portrait'+who+' .pt-ring');
   assert.equal(await ring.getAttribute('data-avatar'),d.avatar);
   assert.equal(await ring.getAttribute('data-frame'),d.avatarFrame);
   if(d.avatarFrame!=='silver'){
    const rim=ring.locator('.avatar-rim img');
    await rim.evaluate(img=>img.decode());
    assert.match(await rim.evaluate(img=>img.currentSrc),/event01-04.webp$/);
    assert(Math.abs((await rim.boundingBox()).width/(await ring.locator('.avatar').boundingBox()).width-184/146.016)<0.01);
   }else assert.equal(await ring.evaluate(el=>getComputedStyle(el).clipPath),"circle(50%)");
   assert.equal(await ring.getAttribute('data-background'),d.background);
   assert.equal(await page.locator('.glass-field[data-side="'+who.toLowerCase()+'"]').getAttribute('data-skin'),d.field);
   for(const [suffix,key] of [['Deck','stand'],['Disc','graveyard']]){
    const pile=page.locator('#pile-'+prefix+suffix);
    assert((await pile.evaluate(el=>getComputedStyle(el,'::before').backgroundImage)).includes(d[key].split(':')[1]));
   }
  }
  await page.waitForTimeout(2300);
  await page.screenshot({path:out+'/room-'+side+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS deck editor save, reopen, locked item, nine settings and two seat perspectives',origin);
}finally{await browser.close();await rm(dir,{force:true,recursive:true});}
