import assert from 'node:assert/strict';
import {onboardingFixture} from './fixtures/onboardingEnv.mjs';
const f=await onboardingFixture();
const {lib,db}=f;
const call=(path,body)=>f.call('/collection'+path,body,'b');
const read=async()=>await (await call('')).json();
try{
 f.addUser('b',5000);
 const {motionKey,deckStoreForUser,COLLECTIBLE_STARTERS,createGame}=lib;
 const chest='STARTER_CHEST',key=motionKey(chest);
 const id=COLLECTIBLE_STARTERS.find(x=>x!==chest);
 const seed=data=>db.prepare('UPDATE users SET starter_cards=? WHERE id=?').run(JSON.stringify(data),'b');
 seed({[chest]:10,[id]:12,motion:{[chest]:10},legacy:{v:1}});
 const start=await read();
 assert.equal(start.motionShop.cards.length,2);
 assert(!start.motionShop.cards.includes(chest));
 const pick=start.motionShop.cards[0];
 const buy={id:motionKey(pick),shopDay:start.motionShop.day,requestId:crypto.randomUUID(),count:2};
 const result=await (await call('/buy',buy)).json();
 assert.equal(result.credits,3800);assert.equal(result.animated[pick],2);
 assert.equal(result.starterCards[pick],start.starterCards[pick]);
 assert.equal(result.motionShop.remaining[pick],0);
 assert.equal((await call('/buy',{...buy,requestId:crypto.randomUUID()})).status,400);
 assert.equal((await call('/buy',buy)).status,200);
 const op=(lines,bulk=false)=>({lines,bulk,requestId:crypto.randomUUID()});
 const scrap=o=>call('/scrap',o);
 const line=(key,count,before)=>({key,count,before});
 const both=op([line(chest,2,10),line(key,2,10)],true);
 assert.equal((await call('/protect',{key,locked:true})).status,200);
 assert.equal((await scrap(both)).status,409);assert.equal((await read()).starterCards[chest],10);
 assert.equal((await call('/protect',{key,locked:false})).status,200);
 for(const l of [line('STARTER_MANA',1,1),line(id,-2,12),line(key,1.1,10),line('toString',1,1)]){
  assert.equal((await scrap(op([l]))).status,400);
 }
 assert.equal((await scrap(op([line(id,5,12)],true))).status,409);
 assert.equal((await scrap(op([line(id,1,12),line(id,1,12)],true))).status,400);
 f.fail(sql=>sql.startsWith('INSERT INTO collection_transactions'));
 await assert.rejects(scrap(both),/injected/);f.fail();
 assert.equal((await read()).credits,3800);
 const simultaneous=await Promise.all([scrap(both),scrap(both)]);
 assert.deepEqual(simultaneous.map(x=>x.status),[200,200]);
 assert.equal((await read()).credits,4150);
 assert.equal((await read()).animated[chest],8);
 assert.equal((await scrap({...both,lines:[line(id,1,12)]})).status,409);
 const single=op([line(id,11,12)]);
 const races=await Promise.all([scrap(single),scrap({...single,requestId:crypto.randomUUID()})]);
 assert.deepEqual(races.map(r=>r.status).sort(),[200,409]);
 assert.equal((await read()).credits,4425);
 assert.deepEqual(JSON.parse(db.prepare('SELECT starter_cards FROM users WHERE id=?').get('b').starter_cards).legacy,{v:1});
 assert.equal((await scrap(op([line(id,1,1)]))).status,409);
 assert.equal((await scrap(op([line(chest,7,8)]))).status,409);
 const history=await (await call('/history')).json();
 assert.equal(history.receipts.filter(x=>x.kind==='scrap').length,2);
 seed({[id]:5,motion:{[id]:3}});
 const decks=deckStoreForUser();decks.list[2].cards=Array(8).fill(id);
 assert.equal((await f.call('/deck',{decks},'b')).status,200);
 const locked=await read();
 assert.equal(locked.limits[id],0);assert.equal(locked.limits[motionKey(id)],0);
 assert.equal((await scrap(op([line(id,1,5)]))).status,409);
 const player={id:'b',name:'B',deck:decks.list[2].cards,animated:locked.animated};
 const game=createGame({mode:'online',seed:28,p0:player,p1:{...player,id:'peer'}}).state;
 for(const side of game.players){
  const cards=[...side.hand,...side.deck,...side.discard];
  assert.equal(cards.filter(x=>x.animated).length,3);
  assert.equal(cards.filter(x=>x.id===id).length,8);
 }
 console.log('PASS B: animated shop, edition caps, purchase, protection, deck allocation, rollback, conflicts, replay, history');
}finally{await f.close()}
