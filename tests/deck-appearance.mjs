import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {build} from 'esbuild';import fs from 'node:fs/promises';
const dir=await fs.mkdtemp('/tmp/lore-deck-test-');
try{
 await build({stdin:{contents:`export {default as worker} from './server/src/index';export {getUser} from './server/src/auth';export {duelAppearance} from './server/src/medals';export {deckRepresentative,sanitizeDecks,deckStoreForUser} from './client/src/shared/cards';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:dir+'/module.mjs'});
 const {worker,getUser,duelAppearance,deckRepresentative,sanitizeDecks,deckStoreForUser}=await import(dir+'/module.mjs');
 for(const cards of [[], ['STARTER_TRASH'], ['STARTER_CHEST','STARTER_TRASH'], ['STARTER_TRASH','STARTER_CHEST']]){
  assert.equal(deckRepresentative({cards}),'STARTER_MANA','An unconfigured deck always shows Attune');
 }
 assert.equal(deckRepresentative({cards:['STARTER_CHEST'],representative:'STARTER_CHEST'}),'STARTER_CHEST');
 assert.equal(deckRepresentative({cards:['STARTER_TRASH'],representative:'STARTER_CHEST'}),'STARTER_MANA','Removing the last featured copy falls back to Attune');
 const db=new DatabaseSync(':memory:');db.exec(`CREATE TABLE rewards(user_id TEXT,key TEXT,amount INTEGER,created_at INTEGER,PRIMARY KEY(user_id,key));CREATE TABLE player_experience(user_id TEXT,exp INT);CREATE TABLE experience_events(user_id TEXT,key TEXT);CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display TEXT,wins INT,losses INT,credits INT,avatar TEXT,badge TEXT,sleeve TEXT,furniture TEXT,deck TEXT,decks TEXT,sleeves TEXT,starter_cards TEXT,username_set INTEGER DEFAULT 0);CREATE TABLE sessions(token TEXT,user_id TEXT,expires_at INT);CREATE TABLE challenges(id TEXT,challenger TEXT,target TEXT,status TEXT,created_at INT,room_id TEXT);`);
db.exec("CREATE TABLE collection_transactions(user_id TEXT,request_id TEXT,receipt TEXT,operation TEXT,created_at INTEGER,PRIMARY KEY(user_id,request_id))");
db.exec(await fs.readFile('server/migrations/0032_profile_background.sql','utf8'));
 const own=['sleeve:gacha-goldfault','sleeve:gacha-amethyst-cleft','furniture:gacha-goldfault','furniture:gacha-amethyst-cleft'];const insert=db.prepare('INSERT INTO users(id,email,display,wins,losses,credits,avatar,badge,sleeve,furniture,deck,decks,sleeves) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
 insert.run('a','a@test','A',0,0,15,null,null,'sleeve:gacha-goldfault','furniture:gacha-goldfault',null,null,JSON.stringify(own));insert.run('b','b@test','B',0,0,22,null,null,'default','default',null,null,JSON.stringify(own));
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('a-session','a',Date.now()+60000);db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('b-session','b',Date.now()+60000);
 let queued,setup;const env={APP_ORIGIN:'*',DB:{async batch(stmts){return Promise.all(stmts.map(stmt=>stmt.run()));},prepare(sql){let args=[];return {bind(...values){args=values;
 if(sql.includes('?1')){args=[];sql=sql.replace(/\?(\d+)/g,(_,i)=>{args.push(values[i-1]);return '?';});}
 return this;},async first(){return db.prepare(sql).get(...args)||null;},async all(){return {results:db.prepare(sql).all(...args)};},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};}};}},MATCHMAKER:{idFromName:x=>x,get(){return {fetch(req){queued=new URL(req.url);return new Response('queued');}};}},GAME_ROOM:{idFromName:x=>x,get(){return {fetch:async(url,init)=>{setup=JSON.parse(init.body);return new Response('{}');}};}}};
 const request=(path,body,who='a')=>new Request('https://test.yourlore.xyz'+path,{method:body?'POST':'GET',headers:{Cookie:`lore_session=${who}-session`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 let user=await getUser(env,request('/api/auth/me'));assert.equal(user.decks.list.length,9);assert(user.decks.list.every(d=>d.sleeve==='default'&&d.furniture==='furniture:gacha-goldfault'),'disabled legacy sleeves normalize to default while furniture is inherited');
 let store=structuredClone(user.decks);store.list[0].name='星のデッキ';store.list[0].sleeve='default';store.list[0].furniture='default';store.list[1].name='森のデッキ';store.list[1].representative='STARTER_CHEST';store.list[1].sleeve='sleeve:gacha-amethyst-cleft';store.list[1].furniture='furniture:gacha-amethyst-cleft';store.list[8].name='第九書庫';store.list[8].avatar='SEEKER_HOODED';store.list[8].background='plain';store.list[1].background='black';store.sel=1;
 let r=await worker.fetch(request('/api/deck',{decks:store}),env);assert.equal(r.status,200);let saved=(await r.json()).decks;store.list[1].sleeve='default';assert.deepEqual(saved,store);assert.deepEqual(JSON.parse(db.prepare('SELECT sleeves FROM users WHERE id=?').get('a').sleeves),own,'owned cosmetics are retained');
 user=await getUser(env,request('/api/auth/me'));assert.equal(user.sleeve,'default');assert.equal(user.furniture,'furniture:gacha-amethyst-cleft');assert.equal(user.decks.list[0].sleeve,'default','explicit default does not inherit active legacy cache');assert.equal(user.decks.list[0].name,'星のデッキ');
 // The free eye sleeve can be equipped without a purchased inventory entry.
 store.list[1].sleeve='sleeve:indigo-eye';r=await worker.fetch(request('/api/deck',{decks:store}),env);assert.equal(r.status,200);assert.equal((await getUser(env,request('/api/auth/me'))).sleeve,'sleeve:indigo-eye');
 assert.equal((await duelAppearance(env,'a')).background,'black');
 for(const selectSlot of [-1,9,2.5,'8',null])assert.equal((await worker.fetch(request('/api/deck',{selectSlot}),env)).status,400);
 r=await worker.fetch(request('/api/deck',{selectSlot:8}),env);assert.equal(r.status,200);
 assert.deepEqual((await r.json()).decks,{...store,sel:8});
 assert.deepEqual(await duelAppearance(env,'a'),{avatar:'SEEKER_HOODED',medal:null,background:'plain'});
 r=await worker.fetch(request('/api/deck',{decks:store}),env);assert.equal(r.status,200);
 const before=db.prepare('SELECT * FROM users WHERE id=?').get('a');const forged=structuredClone(store);forged.list[4].furniture='furniture:gacha-elfweave';r=await worker.fetch(request('/api/deck',{decks:forged}),env);assert.equal(r.status,400);assert.deepEqual(db.prepare('SELECT * FROM users WHERE id=?').get('a'),before,'unowned items reject whole save atomically');
 const oldClient=structuredClone(store);oldClient.list=oldClient.list.slice(0,5);oldClient.list.forEach(d=>{delete d.sleeve;delete d.furniture;delete d.background;delete d.representative;});r=await worker.fetch(request('/api/deck',{decks:oldClient}),env);assert.equal(r.status,200);assert.deepEqual((await r.json()).decks,store,'legacy preset payload preserves each slot');
 r=await worker.fetch(request('/api/deck',{deck:store.list[1].cards}),env);assert.equal(r.status,200);assert.deepEqual((await r.json()).decks,store,'legacy single deck save preserves name/watch/equipment');
 // Stale compatibility columns cannot override canonical preset data on auth or queues.
 db.prepare("UPDATE users SET sleeve='default',furniture='default' WHERE id='a'").run();
 await worker.fetch(request('/ws/queue?sleeve=crimson&furniture=furniture:gacha-elfweave'),env);assert.equal(queued.searchParams.get('sleeve'),'sleeve:indigo-eye');assert.equal(queued.searchParams.get('furniture'),'furniture:gacha-amethyst-cleft');assert.equal(queued.searchParams.get('deck'),store.list[1].cards.join(','));
 db.prepare('INSERT INTO challenges VALUES(?,?,?,?,?,?)').run('challenge','a','b','pending',Date.now(),null);
 r=await worker.fetch(request('/api/social/challenge/respond',{id:'challenge',accept:true},'b'),env);assert.equal(r.status,200);assert.equal(setup.players[0].sleeve,'sleeve:indigo-eye');assert.equal(setup.players[0].furniture,'furniture:gacha-amethyst-cleft');assert.equal(setup.players[1].sleeve,'default');assert.deepEqual(setup.players[0].look,{stand:own[3],graveyard:own[3],background:'black'});
 store.sel=0;r=await worker.fetch(request('/api/deck',{decks:store}),env);assert.equal(r.status,200);user=await getUser(env,request('/api/auth/me'));assert.equal(user.sleeve,'default');assert.equal(user.furniture,'default');assert.equal(user.decks.list[1].sleeve,'sleeve:indigo-eye');assert.equal(db.prepare('SELECT credits FROM users WHERE id=?').get('a').credits,15);
 assert.equal(sanitizeDecks({list:[{sleeve:'furniture:gacha-goldfault',furniture:'sleeve:gacha-goldfault'}]}).list[0].sleeve,'default');assert.equal(deckStoreForUser({decks:store,sleeve:'sleeve:gacha-elfweave'}).list[0].sleeve,'default');
 // Public equipment travels with the chosen deck. Each half of a furniture
 // set is checked independently and old clients cannot erase new keys.
 db.prepare("UPDATE users SET sleeves=json_insert(sleeves,'$[#]','avatar:event01-04') WHERE id='a'").run();
 const look={avatar:'NPC_NOEL',avatarFrame:'avatar:event01-04',background:'black',field:'onyx',stand:own[2],graveyard:own[3]};
 const second={avatar:'NPC_VERA',avatarFrame:'silver',background:'plain',field:'ivory',stand:'default',graveyard:own[2]};
 Object.assign(store.list[0],look);Object.assign(store.list[1],second);
 r=await worker.fetch(request('/api/deck',{decks:store}),env);
 assert.equal(r.status,200);assert.deepEqual((await getUser(env,request('/api/auth/me'))).decks,store);
 const retired=structuredClone(store);
 retired.list[0].avatarFrame='arch';retired.list[1].avatarFrame='ruby';
 const normalized=structuredClone(store);
 delete normalized.list[0].avatarFrame;delete normalized.list[1].avatarFrame;
 assert.deepEqual(deckStoreForUser({decks:retired}),normalized,'stored retired frames fall back to the default without changing the rest of the deck');
 const legacy=structuredClone(store);
 for(const d of legacy.list)for(const k of Object.keys(look))delete d[k];
 assert.deepEqual((await (await worker.fetch(request('/api/deck',{decks:legacy}),env)).json()).decks,store);
 for(const patch of [{stand:'furniture:gacha-rose'},{graveyard:'furniture:gacha-tidal'},{field:'fake'},{avatarFrame:'avatar:basic-01'},{avatarFrame:'fake'},{avatarFrame:'arch'},{avatarFrame:'ruby'},{stand:'sleeve:indigo-eye'},{avatar:'NPC_LUMI'},{avatar:'NPC_UNKNOWN'}]){
  const bad=structuredClone(store);Object.assign(bad.list[0],patch);bad.list[1].name='must not persist';
  assert.equal((await worker.fetch(request('/api/deck',{decks:bad}),env)).status,400);
  assert.deepEqual((await getUser(env,request('/api/auth/me'))).decks,store);
 }
 await worker.fetch(request('/ws/queue?look=forged&look=again'),env);
 assert.deepEqual(JSON.parse(queued.searchParams.get('look')),look);
 assert.equal((await worker.fetch(request('/api/deck',{selectSlot:1}),env)).status,200);
 await worker.fetch(request('/ws/queue'),env);
 assert.deepEqual(JSON.parse(queued.searchParams.get('look')),second);
 db.prepare('INSERT INTO rewards VALUES(?,?,0,?)').run('a','pass:library-01-festival:free:50',Date.now());
 store.list[0].avatar='NPC_LUMI';
 assert.equal((await worker.fetch(request('/api/deck',{decks:store}),env)).status,200);
 assert.equal((await duelAppearance(env,'a')).avatar,'NPC_LUMI');
 // Fresh/legacy accounts with empty or absent inventory get both choices for free.
 for(const inventory of [null,'[]']){
  db.prepare("UPDATE users SET sleeves=?,credits=0 WHERE id='b'").run(inventory);
  for(const sleeve of ['sleeve:indigo-eye','default']){const fresh=deckStoreForUser();fresh.list[0].sleeve=sleeve;r=await worker.fetch(request('/api/deck',{decks:fresh},'b'),env);assert.equal(r.status,200);assert.equal((await getUser(env,request('/api/auth/me',undefined,'b'))).sleeve,sleeve);assert.deepEqual({...db.prepare("SELECT sleeves,credits FROM users WHERE id='b'").get()},{sleeves:inventory,credits:0});}
 }
 assert.equal((await worker.fetch(new Request('https://test.yourlore.xyz/api/deck',{method:'POST',body:'{}'}),env)).status,401);
 // An ID invitation needs a unique online match and the opponent's consent.
 db.exec('UPDATE challenges SET created_at=0;CREATE TABLE presence(user_id TEXT,state TEXT,ts INT);CREATE TABLE friends(user_a TEXT,user_b TEXT,status TEXT)');
 const target='abcd1234-2222-3333-4444-00000000abcd';
 for(const [id,name] of [[target,'森'],['other-abcd','川']]){
  insert.run(id,id+'@test',name,0,0,0,null,null,'default','default',null,null,'[]');
  db.prepare('INSERT INTO presence VALUES(?,?,?)').run(id,'menu',Date.now());
 }
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run('rival-session',target,Date.now()+60000);
 const social=(url,body,who)=>worker.fetch(request('/api/social/challenge'+url,body,who),env);
 const lookup=async query=>(await social('/lookup',{query})).json();
 const invite=query=>social('',{query,user_id:target});
 assert.equal((await social('/lookup',{query:'#abcd'},'unknown')).status,401);
 assert.deepEqual(await lookup('#abcd'),{ambiguous:true,player:null});
 assert.equal((await lookup('森#ABCD')).player.id,target);
 assert.equal((await lookup(target)).player.id,target);
 assert.equal((await lookup('森')).player,null);
 for(const q of [undefined,'#abcd','川#abcd'])assert.equal((await invite(q)).status,403);
 db.exec("UPDATE presence SET ts=0 WHERE user_id='other-abcd'");
 assert.equal((await lookup('#abcd')).player.id,target);
 db.exec("UPDATE presence SET state='online'");
 assert.equal((await invite('#abcd')).status,403);
 db.exec("UPDATE presence SET state='menu'");
 const {id}=await (await invite('#abcd')).json();assert(id);
 const poll=async()=> (await social('/poll?id='+id)).json();
 assert.equal((await poll()).status,'pending');
 assert.equal((await invite('#abcd')).status,429);
 const accepted=await social('/respond',{id,accept:true},'rival');assert.equal(accepted.status,200);
 assert.equal((await poll()).roomId,(await accepted.json()).roomId);
 db.exec("UPDATE presence SET ts=0");
 assert.equal((await lookup('森#abcd')).player,null);
 db.close();console.log('PASS real Worker routes + SQLite: nine independent presets, legacy inheritance, explicit default, ownership/atomic save, name/watch preservation, auth/queue/friendly propagation, selected deck switching, credits unchanged');
}finally{await fs.rm(dir,{recursive:true,force:true});}
