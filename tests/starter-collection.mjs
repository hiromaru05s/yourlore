import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import fs from 'node:fs/promises';
const dir=await fs.mkdtemp('/tmp/lore-starter-test-');
const originalNow=Date.now;const frozenNow=Date.now();Date.now=()=>frozenNow;
try{
 await build({stdin:{contents:`export {default as worker} from './server/src/index';export * from './client/src/shared/collection';export * from './client/src/shared/dailyStarterShop';export * from './client/src/shared/cardEffects';export {GACHA_COSMETICS,AVAILABLE_GACHA_COSMETICS} from './client/src/shared/cosmetics';export {deckStoreForUser} from './client/src/shared/cards';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:dir+'/module.mjs'});
 const {worker,dailyStarterShop,starterCollection,COLLECTIBLE_STARTERS,deckStoreForUser,PLANNED_GACHA_RATES,DUPLICATE_REFUNDS,gachaCategory,CARD_EFFECTS,GACHA_COSMETICS,AVAILABLE_GACHA_COSMETICS}=await import(dir+'/module.mjs');
 const db=new DatabaseSync(':memory:');db.exec(await fs.readFile('server/schema.sql','utf8'));
 for(const id of ['a','b']){db.prepare('INSERT INTO users(id,email,password,display,created_at,credits) VALUES(?,?,?,?,?,?)').run(id,id+'@test.invalid','fixture',id,Date.now(),10000);db.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES(?,?,?,?)').run(id,id,Date.now(),Date.now()+172800000);}
 let failLedger=false,queued;
 const exec=(sql,args)=>{if(failLedger&&sql.startsWith('INSERT INTO collection_transactions'))throw Error('injected failure');const q=db.prepare(sql);if(/^\s*SELECT/i.test(sql))return {results:q.all(...args)};return {meta:{changes:Number(q.run(...args).changes)}};};
 const env={APP_ORIGIN:'*',DB:{prepare(sql){let args=[];return {bind(...a){args=a;return this;},first:async()=>exec(sql,args).results?.[0]??null,all:async()=>exec(sql,args),run:async()=>exec(sql,args),execute:()=>exec(sql,args)};},async batch(stmts){db.exec('BEGIN');try{const res=stmts.map(s=>s.execute());db.exec('COMMIT');return res;}catch(e){db.exec('ROLLBACK');throw e;}}},MATCHMAKER:{idFromName:x=>x,get:()=>({fetch:req=>{queued=new URL(req.url);return new Response('queued');}})}};
 const call=(path,body,who='a')=>worker.fetch(new Request('https://test.yourlore.xyz/api'+path,{method:body?'POST':'GET',headers:{Cookie:`lore_session=${who}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);
 const buy=(id,requestId=crypto.randomUUID(),who='a')=>call('/collection/buy',{id,requestId,shopDay:dailyStarterShop(Date.now()).day},who);
 const draw=(count=1,requestId=crypto.randomUUID())=>call('/collection/draw',{count,requestId});
 const state=async()=>await (await call('/collection')).json();
 const fresh=await state();assert.equal(fresh.starterCards.STARTER_TRASH,8);assert.equal(fresh.starterCards.STARTER_MANA,1);assert.equal(fresh.starterCards.STARTER_CHEST,2);assert.equal(Object.values(fresh.starterCards).reduce((a,b)=>a+b,0),11);
 assert(!COLLECTIBLE_STARTERS.includes('STARTER_TRASH'));assert(!COLLECTIBLE_STARTERS.includes('STARTER_MANA'));assert(COLLECTIBLE_STARTERS.includes('STARTER_CHEST'));
 assert.equal(Object.values(PLANNED_GACHA_RATES).reduce((a,b)=>a+b,0),100);assert.deepEqual(DUPLICATE_REFUNDS,{starter:0,cosmetic:100,effect:500});
 assert.equal(fresh.dailyShop.cards.length,5);assert.equal(new Set(fresh.dailyShop.cards).size,5);
 const bDaily=(await (await call('/collection',undefined,'b')).json()).dailyShop;assert.notDeepEqual(fresh.dailyShop.cards,bDaily.cards);
 const boundary=Date.parse('2026-10-26T15:00:00Z');
 assert.equal(dailyStarterShop(boundary-1).day,'2026-10-26');assert.equal(dailyStarterShop(boundary).day,'2026-10-27');
 assert.notDeepEqual(dailyStarterShop(boundary-1).cards,dailyStarterShop(boundary).cards);
 assert.equal(dailyStarterShop(boundary-1).resetsAt,boundary);
 const first=fresh.dailyShop.cards.find(x=>x!=='STARTER_CHEST'),key=crypto.randomUUID();
 const unavailable=COLLECTIBLE_STARTERS.find(x=>!fresh.dailyShop.cards.includes(x));
 assert.equal((await buy(unavailable)).status,400);
 assert.equal((await call('/collection/buy',{id:first,count:1,shopDay:'1999-01-01',requestId:crypto.randomUUID()})).status,400);
 assert.equal((await call('/collection/buy',{id:first,count:1,requestId:crypto.randomUUID()})).status,400);
 const responses=await Promise.all([buy(first,key),buy(first,key),buy(first,key)]);assert(responses.every(r=>r.status===200));assert.equal((await state()).credits,9900);assert.equal((await state()).starterCards[first],1);assert.equal(db.prepare('SELECT COUNT(*) AS n FROM collection_transactions').get().n,1);
 const replay=await (await buy(first,key)).json();assert.equal(replay.receipt.requestId,key);assert.equal(replay.credits,9900);assert.equal((await draw(1,key)).status,409);
 for(const id of ['STARTER_TRASH','STARTER_MANA','M1','__proto__'])assert.equal((await buy(id)).status,400);
 db.prepare("UPDATE users SET credits=100 WHERE id='a'").run();
 const second=fresh.dailyShop.cards.find(x=>x!==first&&x!=='STARTER_CHEST');
 const exactKey=crypto.randomUUID();const exact=await Promise.all([buy(second,exactKey),buy(second,exactKey)]);assert(exact.every(r=>r.status===200));assert.equal((await state()).credits,0);assert.equal((await state()).starterCards[second],1);
 db.prepare("UPDATE users SET credits=9900 WHERE id='a'").run();
 const before=await state();failLedger=true;await assert.rejects(buy(first),/injected/);failLedger=false;assert.deepEqual(await state(),before);
 const last=await Promise.all(Array.from({length:6},()=>buy(first)));assert.equal(last.filter(r=>r.status===200).length,1);assert.equal((await state()).starterCards[first],2);
 assert.equal((await state()).dailyShop.remaining[first],0);assert.equal((await buy(first)).status,400);
 // A lost response replay after KST midnight returns its original receipt; it
 // neither spends again nor consumes the new day's stock.
 const realNow=Date.now;Date.now=()=>fresh.dailyShop.resetsAt+1;
 const replayNext=await (await call('/collection/buy',{id:first,count:1,requestId:key,shopDay:fresh.dailyShop.day})).json();
 assert.equal(replayNext.receipt.requestId,key);assert.equal(replayNext.credits,9800);assert.notEqual(replayNext.dailyShop.day,fresh.dailyShop.day);
 assert(Object.values(replayNext.dailyShop.remaining).every(n=>n===2));
 assert.equal((await call('/collection/buy',{id:first,count:1,requestId:crypto.randomUUID(),shopDay:fresh.dailyShop.day})).status,400);
 Date.now=realNow;
 const all=starterCollection(Object.fromEntries(COLLECTIBLE_STARTERS.map(id=>[id,8])));db.prepare('UPDATE users SET starter_cards=?,credits=2000 WHERE id=?').run(JSON.stringify(all),'a');
 const random=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{a[0]=0;return a;};
 const ten=await (await draw(10)).json();crypto.getRandomValues=random;assert.equal(ten.receipt.rewards.length,10);assert.equal(ten.receipt.cost,1000);assert.equal(ten.receipt.refund,0);assert.equal(ten.credits,1000);assert(ten.receipt.rewards.every((r,i)=>r.refund===0&&r.owned===9+i));
 // Force all ten hits onto a card with 7 copies: keep all copies, including excess.
 all[first]=7;db.prepare('UPDATE users SET starter_cards=?,credits=2000 WHERE id=?').run(JSON.stringify(all),'a');
 const original=crypto.getRandomValues.bind(crypto);crypto.getRandomValues=a=>{a[0]=COLLECTIBLE_STARTERS.indexOf(first);return a;};
 let cap;try{cap=await (await draw(10)).json();}finally{crypto.getRandomValues=original;}
 assert.equal(cap.receipt.refund,0);assert.equal(cap.receipt.rewards[0].refund,0);assert.equal(cap.starterCards[first],17);assert.equal(cap.credits,1000);assert.equal((await state()).starterCards[first],17);
 // Exhaust every category integer; effect choice has its own unbiased draw.
 const categories={starter:0,cosmetic:0,effect:0};for(let i=0;i<10000;i++)categories[gachaCategory(i)]++;
 assert.deepEqual(categories,{starter:9250,cosmetic:700,effect:50});
 assert.equal(gachaCategory(9249),'starter');assert.equal(gachaCategory(9250),'cosmetic');assert.equal(gachaCategory(9949),'cosmetic');assert.equal(gachaCategory(9950),'effect');
 const forced=async(values,count=1,key=crypto.randomUUID())=>{let i=0;crypto.getRandomValues=a=>{a[0]=values[i++%values.length];return a;};try{return await (await draw(count,key)).json();}finally{crypto.getRandomValues=original;}};
 db.prepare("UPDATE users SET credits=5000 WHERE id='a'").run();
 const catalog=[...GACHA_COSMETICS],available=[...AVAILABLE_GACHA_COSMETICS];AVAILABLE_GACHA_COSMETICS.length=0;
 const emptyBefore=await state(),empty=await forced([9250]);assert.equal(empty.receipt.rewards[0].kind,'empty');assert.equal(empty.receipt.refund,0);assert.equal(empty.credits,emptyBefore.credits-100);assert.deepEqual(empty.starterCards,emptyBefore.starterCards);assert.deepEqual(empty.effects,[]);
 AVAILABLE_GACHA_COSMETICS.push(...available);assert(available.length>0);assert(available.every(c=>c.kind!=='sleeve'));assert(catalog.some(c=>c.id==='sleeve:gacha-mimic-coffer'));assert(catalog.some(c=>c.id==='furniture:gacha-mimic-coffer'));assert(catalog.some(c=>c.id==='sleeve:gacha-elfweave'));assert(catalog.some(c=>c.id==='furniture:gacha-elfweave'));assert(catalog.some(c=>c.id==='sleeve:gacha-amethyst-cleft'));assert(catalog.some(c=>c.id==='furniture:gacha-amethyst-cleft'));
 for(let i=0;i<available.length;i++){
  const item=available[i],hit=await forced([9250,i]);assert.equal(hit.receipt.rewards[0].id,item.id);assert.equal(hit.receipt.rewards[0].kind,'cosmetic');assert.equal(hit.receipt.refund,0);assert(hit.cosmetics.includes(item.id));
  assert(!hit.cosmetics.some(id=>id.startsWith('sleeve:')),'available draws never grant disabled sleeves');
  const duplicate=await forced([9250,i]);assert.equal(duplicate.receipt.refund,100);
  for(const route of ['/social/buy-cosmetic','/social/buy-sleeve'])assert.equal((await call(route,{id:item.id,price:0},'b')).status,400);
 }
 // Quiet luxury items are separately owned; a sleeve never grants its furniture.
 for(const item of catalog.filter(c=>c.id.startsWith('sleeve:quiet-'))){
  const pair=item.id.replace('sleeve:','furniture:');
  db.prepare("UPDATE users SET sleeves=? WHERE id='b'").run(JSON.stringify([item.id]));
  const deck=deckStoreForUser();deck.list[0].sleeve=item.id;
  assert.equal((await call('/deck',{decks:deck},'b')).status,200);
  deck.list[0].furniture=pair;assert.equal((await call('/deck',{decks:deck},'b')).status,400);
  db.prepare("UPDATE users SET sleeves=? WHERE id='b'").run(JSON.stringify([item.id,pair]));
  assert.equal((await call('/deck',{decks:deck},'b')).status,200);
  const saved=(await (await call('/auth/me',undefined,'b')).json()).user.decks.list[0];
  assert.equal(saved.sleeve,'default');assert.equal(saved.furniture,pair);
 }
 db.prepare("UPDATE users SET sleeves='[]',decks=NULL WHERE id='b'").run();
 // Selected 02 is independently awarded, persisted and ownership gated.
 const amethystDeck=deckStoreForUser();amethystDeck.list[0].sleeve='sleeve:gacha-amethyst-cleft';amethystDeck.list[0].furniture='furniture:gacha-amethyst-cleft';
 assert.equal((await call('/deck',{decks:amethystDeck},'b')).status,400);
 assert.equal((await call('/deck',{decks:amethystDeck})).status,200);
 const savedAmethyst=await (await call('/auth/me')).json();assert.equal(savedAmethyst.user.decks.list[0].sleeve,'default');assert.equal(savedAmethyst.user.decks.list[0].furniture,amethystDeck.list[0].furniture);
 // Legacy Elfweave sleeve ownership is retained but never unlocks furniture or equipment.
 const elfDeck=deckStoreForUser();elfDeck.list[0].sleeve='sleeve:gacha-elfweave';elfDeck.list[0].furniture='default';
 assert.equal((await call('/deck',{decks:elfDeck},'b')).status,200,'disabled sleeve input falls back even without ownership');
 db.prepare("UPDATE users SET sleeves=? WHERE id='b'").run(JSON.stringify(['sleeve:gacha-elfweave']));
 assert.equal((await call('/deck',{decks:elfDeck},'b')).status,200);
 elfDeck.list[0].furniture='furniture:gacha-elfweave';assert.equal((await call('/deck',{decks:elfDeck},'b')).status,400);
 assert.equal((await call('/deck',{decks:elfDeck})).status,200);
 const savedElf=await (await call('/auth/me')).json();assert.equal(savedElf.user.decks.list[0].sleeve,'default');assert.equal(savedElf.user.decks.list[0].furniture,elfDeck.list[0].furniture);
 db.prepare("UPDATE users SET sleeves='[]',decks=NULL WHERE id='b'").run();
 // Goldfault rewards remain independent, ownership-gated equipment slots.
 const goldDeck=deckStoreForUser();goldDeck.list[0].sleeve='sleeve:gacha-goldfault';goldDeck.list[0].furniture='furniture:gacha-goldfault';
 assert.equal((await call('/deck',{decks:goldDeck},'b')).status,400);
 assert.equal((await call('/deck',{decks:goldDeck})).status,200);
 const savedGold=await (await call('/auth/me')).json();assert.equal(savedGold.user.decks.list[0].sleeve,'default');assert.equal(savedGold.user.decks.list[0].furniture,goldDeck.list[0].furniture);
 // Coffer rewards remain independent, ownership-gated equipment slots.
 const cofferDeck=deckStoreForUser();cofferDeck.list[0].sleeve='sleeve:gacha-mimic-coffer';cofferDeck.list[0].furniture='furniture:gacha-mimic-coffer';
 assert.equal((await call('/deck',{decks:cofferDeck},'b')).status,400);
 assert.equal((await call('/deck',{decks:cofferDeck})).status,200);
 const savedCoffer=await (await call('/auth/me')).json();assert.equal(savedCoffer.user.decks.list[0].sleeve,'default');assert.equal(savedCoffer.user.decks.list[0].furniture,cofferDeck.list[0].furniture);
 const appearance=await (await call('/social/profile')).json();assert(appearance.profile.sleeves.every(id=>!id.startsWith('effect:')));assert.equal(appearance.profile.sleeves.filter(id=>catalog.some(c=>c.id===id&&c.kind==='sleeve')).length,0);assert.equal(appearance.profile.furnitures.filter(id=>catalog.some(c=>c.id===id&&c.kind==='furniture')).length,catalog.filter(c=>c.kind==='furniture').length);
 for(let i=0;i<CARD_EFFECTS.length;i++){
  const id=CARD_EFFECTS[i].id,key=crypto.randomUUID();const result=await forced([9950,i],1,key);assert.deepEqual(result.receipt.rewards,[{kind:'effect',id,refund:0,owned:1}]);assert(result.effects.includes(id));
  const replay=await (await draw(1,key)).json();assert.equal(replay.credits,result.credits);assert.deepEqual(replay.receipt,result.receipt);
 }
 const duplicate=await forced([9999,0]);assert.equal(duplicate.receipt.refund,500);assert.equal(duplicate.effects.length,3);
 const effectDeck=deckStoreForUser();effectDeck.list[1].effect=CARD_EFFECTS[0].id;
 assert.equal((await call('/deck',{decks:effectDeck},'b')).status,400);
 assert.equal((await call('/social/buy-cosmetic',{id:CARD_EFFECTS[0].id},'b')).status,400);
 assert.equal((await call('/deck',{decks:effectDeck})).status,200);
 const legacy=JSON.parse(JSON.stringify(effectDeck));for(const slot of legacy.list)delete slot.effect;
 const preserved=await (await call('/deck',{decks:legacy})).json();assert.equal(preserved.decks.list[1].effect,CARD_EFFECTS[0].id);
 effectDeck.sel=1;assert.equal((await call('/deck',{decks:effectDeck})).status,200);
 const equipped=(await (await call('/auth/me')).json()).user;assert.equal(equipped.effect,CARD_EFFECTS[0].id);
 await worker.fetch(new Request('https://test.yourlore.xyz/ws/queue?effect=effect:prism-veil',{headers:{Cookie:'lore_session=a'}}),env);assert.equal(queued.searchParams.get('effect'),CARD_EFFECTS[0].id);
 // Transaction failure rolls back effect inventory as well as spend.
 db.prepare("UPDATE users SET sleeves='[]' WHERE id='a'").run();const rollback=await state();failLedger=true;await assert.rejects(forced([9950,0]),/injected/);failLedger=false;assert.deepEqual(await state(),rollback);
 const multi=await forced([9950,0],10);assert.equal(multi.receipt.refund,4500);assert.equal(multi.effects.length,1);
 db.prepare("UPDATE users SET credits=99 WHERE id='a'").run();const low=await state();assert.equal((await draw()).status,400);assert.deepEqual(await state(),low);
 for(const count of [0,2,11,-1,'10',1.5])assert.equal((await draw(count)).status,400);
 assert.equal((await call('/collection/buy',{id:first,requestId:'bad'})).status,400);
 assert.equal((await call('/collection',undefined,'none')).status,401);
 const [bFirst,bSecond]=bDaily.cards.filter(id=>id!=='STARTER_CHEST');
 // Ownership blocks forged saves; old presets are clamped before queue entry.
 const store=deckStoreForUser();store.list[0].cards[0]=bFirst;
 assert.equal((await call('/deck',{decks:store},'b')).status,400);
 db.prepare('UPDATE users SET decks=? WHERE id=?').run(JSON.stringify(store),'b');
 const user=(await (await call('/auth/me',undefined,'b')).json()).user;assert.equal(user.starterCards[bFirst],0);assert(!user.deck.includes(bFirst));
 await worker.fetch(new Request('https://test.yourlore.xyz/ws/queue?deck='+bFirst,{headers:{Cookie:'lore_session=b'}}),env);assert(!queued.searchParams.get('deck').includes(bFirst));
 await buy(bFirst,crypto.randomUUID(),'b');assert.equal((await call('/deck',{decks:store},'b')).status,200);
 store.list[0].cards[1]=bFirst;assert.equal((await call('/deck',{decks:store},'b')).status,400);
 // Bulk purchases remain atomic, idempotent and capped at two per KST day.
 db.prepare("DELETE FROM collection_transactions WHERE user_id='b'").run();
 db.prepare("UPDATE users SET starter_cards='{}',credits=2000 WHERE id='b'").run();
 const bulkKey=crypto.randomUUID(),bulk=()=>call('/collection/buy',{id:bFirst,count:2,shopDay:fresh.dailyShop.day,requestId:bulkKey},'b');
 const bulkResults=await Promise.all([bulk(),bulk(),bulk()]);assert(bulkResults.every(r=>r.status===200));
 const bulkReceipt=await bulkResults[0].json();assert.equal(bulkReceipt.credits,1800);assert.equal(bulkReceipt.starterCards[bFirst],2);assert.equal(bulkReceipt.receipt.cost,200);assert.equal(bulkReceipt.receipt.rewards.length,2);
 assert.equal((await call('/collection/buy',{id:bFirst,count:1,shopDay:fresh.dailyShop.day,requestId:bulkKey},'b')).status,409);
 const bulkBefore=await (await call('/collection',undefined,'b')).json();
 for(const count of [0,-1,9,1.5,'2',null,3,1])assert.equal((await call('/collection/buy',{id:bFirst,count,shopDay:fresh.dailyShop.day,requestId:crypto.randomUUID()},'b')).status,400);
 assert.deepEqual(await (await call('/collection',undefined,'b')).json(),bulkBefore);
 db.prepare("UPDATE users SET credits=199 WHERE id='b'").run();assert.equal((await call('/collection/buy',{id:bSecond,count:2,shopDay:fresh.dailyShop.day,requestId:crypto.randomUUID()},'b')).status,400);
 db.prepare("UPDATE users SET credits=2000 WHERE id='b'").run();failLedger=true;await assert.rejects(call('/collection/buy',{id:bSecond,count:2,shopDay:fresh.dailyShop.day,requestId:crypto.randomUUID()},'b'),/injected/);failLedger=false;
 const bulkLast=await Promise.all([2,2].map(count=>call('/collection/buy',{id:bSecond,count,shopDay:fresh.dailyShop.day,requestId:crypto.randomUUID()},'b')));assert.deepEqual(bulkLast.map(r=>r.status).sort(),[200,400]);
 assert.equal((await (await call('/collection',undefined,'b')).json()).starterCards[bSecond],2);
 const hist=await (await call('/collection/history')).json();assert.deepEqual(hist.receipts.map(r=>r.requestId),db.prepare("SELECT request_id FROM collection_transactions WHERE user_id='a' ORDER BY created_at DESC,request_id DESC LIMIT 50").all().map(r=>r.request_id));assert(hist.receipts.every(r=>r.rewards.length===1||r.rewards.length===10));
 db.close();console.log('PASS starter collection: defaults, full catalog, atomic purchase, rollback, concurrent/idempotent spend, caps, 10-draw refunds, insufficient funds, validation, ownership, queue, history');
}finally{Date.now=originalNow;await fs.rm(dir,{recursive:true,force:true});}
