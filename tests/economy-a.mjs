import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {onboardingFixture} from './fixtures/onboardingEnv.mjs';
const f=await onboardingFixture();
const {lib,db,call}=f;
const real=Date.now;
let now=real();Date.now=()=>now;
try{
 const source=['client/src/shared/products','client/src/shared/stamps','client/src/shared/emotes','server/src/gameRoom'];
 const bundle=await build({stdin:{resolveDir:process.cwd(),contents:source.map(p=>"export * from './"+p+"';").join('')},bundle:true,platform:'node',format:'cjs',write:false});
 const module={exports:{}};new Function('module','exports',bundle.outputFiles[0].text)(module,module.exports);
 const {buildCatalog,boardSeries,products,stampBatch,EMOTE_IDS,GameRoom,showEmote}=module.exports;
 const series=boardSeries('fixture','Epic',['permanent','event']);
 const catalog=buildCatalog(series);
 assert.equal(catalog.forPool('event').length,4);
 assert.equal(catalog.forPool('event')[0],catalog.forPool('permanent')[0]);
 assert.throws(()=>buildCatalog(series.slice(0,3)));
 assert.throws(()=>buildCatalog([...series,{...series[0],id:'other'}]));
 assert.throws(()=>buildCatalog([...series.slice(0,3),{...series[3],rarity:'Rare'}]));
 assert.throws(()=>buildCatalog(boardSeries('x','Common',['event'])));
 for(const kind of ['background','avatarFrame'])assert.throws(()=>buildCatalog([{kind,rarity:'Rare',id:kind,sources:['basic']}]));
 assert.equal(products.forPool('basic').filter(p=>p.edition==='normal').length,lib.COLLECTIBLE_STARTERS.length);
 const period={now:1,startsAt:0,endsAt:2,repeat:true};
 for(const pool of ['event','permanent']){
  const start={event:{count:0},permanent:{count:0}};
  const other=pool==='event'?'permanent':'event';
  const expected=pool==='event'?['select:rare','select:rare','random:epic','select:rare','next:legendaryOrCharacter','select:rare','select:iconOrEmote','select:epic','select:epic','next:legendaryOrCharacter']:
   ['random:rare','random:epic','next:epicPlus','next:epicPlus','select:character','next:epicPlus','random:epic','next:epicPlus','select:legendary','next:legendaryOrCharacterOrEffect'];
  const events=[];
  let state=start,draws=0;
  for(let i=0;i<101;i++){
   const res=stampBatch(state,pool,1,(replacement)=>{draws++;return {duplicate:true,replacement}},period);
   const pull=res.pulls[0];state=res.tracks;
   if(pull.extra)events.push(pull.extra.kind+':'+pull.extra.target);
   if(pull.replacement)events.push('next:'+pull.replacement);
   assert.equal(state[other].count,0);
  }
  assert.deepEqual(events,expected);assert.equal(draws,101);assert.equal(state[pool].count,101);assert.equal(start[pool].count,0);
  for(const n of [50,100]){
   const batch=stampBatch({...start,[pool]:{count:n-5}},pool,10,g=>g??'standard',period);
   assert.equal(batch.pulls[4].result,'standard');
   assert.equal(batch.pulls[5].result,pool==='event'?'legendaryOrCharacter':n===100?'legendaryOrCharacterOrEffect':'standard');
   assert.equal(batch.pulls[6].result,'standard');
  }
  assert.throws(()=>stampBatch(start,pool,1,()=>0,{...period,now:2}));
 }
 console.log('PASS shared catalog, series integrity, both stamp pages, replacement, duplicates and period');
 const all=lib.COLLECTIBLE_STARTERS, [a,b]=all.filter(x=>x!=='STARTER_CHEST');
 f.addUser('qa',700);
 db.exec('DROP TABLE daily_starter_lineups; DROP TABLE user_emotes');
 const old=Object.fromEntries(all.map(id=>[id,8]));old[a]=7;old[b]=12;
 db.prepare('UPDATE users SET starter_cards=?,decks=? WHERE id=?').run(JSON.stringify(old),JSON.stringify(lib.deckStoreForUser(null)),'qa');
 for(const name of ['0034_daily_starters','0035_emotes'])for(let i=0;i<2;i++)db.exec(readFileSync('server/migrations/'+name+'.sql','utf8'));
 const read=async(path='/collection')=>(await call(path,undefined,'qa')).json();
 const s=await read(),day=s.dailyShop.day;
 assert.equal(s.starterCards[b],12);assert.equal(lib.collectionProgress(s.starterCards).missing,1);
 assert.deepEqual(s.dailyShop.cards,[a]);assert.equal(s.dailyShop.remaining[a],1);
 const buy=(count)=>call('/collection/buy',{id:a,shopDay:day,requestId:crypto.randomUUID(),count},'qa');
 assert.equal((await buy(2)).status,400);
 assert.deepEqual((await Promise.all([buy(1),buy(1)])).map(r=>r.status).sort(),[200,400]);
 const after=await read();
 assert.equal(after.credits,600);assert.equal(after.starterCards[b],12);assert.equal(after.dailyShop.complete,true);assert.deepEqual(after.dailyShop.cards,[a]);assert.equal(after.dailyShop.remaining[a],0);
 assert.equal(lib.ownsDeck(Array(9).fill(b),after.starterCards),false);
 assert.equal((await call('/deck',{deck:Array(9).fill(b)},'qa')).status,400);
 const saved=(await read('/auth/me')).user;
 assert.equal(saved.starterCards[b],12);assert.deepEqual(saved.decks.list[0].cards,lib.deckStoreForUser(null).list[0].cards);
 assert.equal((await call('/deck',{decks:saved.decks},'qa')).status,200);
 await read('/gifts');assert.equal(db.prepare('SELECT COUNT(*) AS n FROM gift_deliveries').get().n,0);
 f.env.DAILY_LOGIN_ENABLED='true';await read('/gifts');f.env.DAILY_LOGIN_ENABLED='false';
 now=s.dailyShop.resetsAt;assert.deepEqual((await read()).dailyShop.cards,[]);assert.equal((await read('/gifts')).pendingCount,1);
 assert.equal((await read('/auth/me')).user.credits,600);
 // A returning collector can still do the free onboarding purchase on a fully completed day.
 db.prepare('INSERT INTO rewards(user_id,key,amount,created_at) VALUES(?,?,0,?)').run('qa',lib.ONBOARDING_BASICS,now);
 db.prepare('INSERT INTO collection_transactions(user_id,request_id,operation,receipt,created_at) VALUES(?,?,?,?,?)').run('qa',lib.ONBOARDING_DRAW,'{"kind":"draw"}','{}',now);
 const lesson={id:'STARTER_CHEST',requestId:lib.ONBOARDING_BUY,count:1,tutorial:true,shopDay:(await read()).dailyShop.day};
 const granted=await (await call('/collection/buy',lesson,'qa')).json();
 assert.equal(granted.receipt.cost,0);assert.equal(granted.starterCards.STARTER_CHEST,9);
 assert.deepEqual((await (await call('/collection/buy',lesson,'qa')).json()).receipt,granted.receipt);

 console.log('PASS old inventory & deck migration, last copy race, frozen lineup, completion, midnight and login switch');
 db.prepare('INSERT INTO user_emotes(user_id,owned) VALUES(?,?)').run('qa',JSON.stringify(EMOTE_IDS.slice(0,7)));
 const equip=equipped=>call('/collection/emotes',{equipped},'qa');
 for(const invalid of [EMOTE_IDS.slice(0,7),[EMOTE_IDS[7]],[EMOTE_IDS[1],EMOTE_IDS[1]],['bad'],null])assert.equal((await equip(invalid)).status,400);
 assert.equal((await equip(EMOTE_IDS.slice(0,6))).status,200);
 assert.deepEqual((await read('/collection/emotes')).equipped,EMOTE_IDS.slice(0,6));
 const logs=[[],[]],sockets=logs.map((log,side)=>({deserializeAttachment:()=>({side,gen:1}),send:x=>log.push(JSON.parse(x))}));
 const game=new GameRoom({getWebSockets:side=>[sockets[side]]},f.env);
 game.room={players:[{id:'qa'},{id:'other'}],gen:[1,1],game:{over:false},previewDone:true,readied:[true,true]};
 const send=i=>game.webSocketMessage(sockets[0],JSON.stringify({type:'emote',id:EMOTE_IDS[i]}));
 await send(7);await send(6);assert.equal(logs[1].length,0);
 await Promise.all([send(0),send(1)]);assert.equal(logs[1].length,1);assert.equal(logs[0][0].own,true);assert.equal(logs[1][0].own,false);
 now+=4999;await send(3);assert.equal(logs[1].length,1);now++;await send(3);assert.equal(logs[1].length,2);
 assert.equal(showEmote(logs[1][0].id,false,true),false);assert.equal(showEmote(logs[0][0].id,true,true),true);
 console.log('PASS loadout ownership, room sockets, simultaneous send, 4999/5000ms boundary and mute');
}finally{Date.now=real;await f.close()}
