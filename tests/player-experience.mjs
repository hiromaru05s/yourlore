import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import fs from 'node:fs/promises';
const dir=await fs.mkdtemp('/tmp/lore-exp-tests-');
try {
 await build({stdin:{contents:`export {default as worker,GameRoom} from './server/src/index';`,resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:dir+'/module.mjs'});
 const {worker,GameRoom}=await import(dir+'/module.mjs');
 const db=new DatabaseSync(':memory:');db.exec(await fs.readFile('server/schema.sql','utf8'));
 // The deploy migration is additive and safe to apply twice, including fresh schema.
 db.exec(await fs.readFile('server/migrations/0018_player_experience.sql','utf8'));
 let failAt=-1;
 class Stmt {
  constructor(q,a=[]){this.q=q;this.a=a;}bind(...a){return new Stmt(this.q,a);}
  async first(){return db.prepare(this.q).get(...this.a)??null;}
  async all(){return {results:db.prepare(this.q).all(...this.a)};}
  async run(){const r=db.prepare(this.q).run(...this.a);return {meta:{changes:Number(r.changes)}};}
 }
 const env={APP_ORIGIN:'*',DB:{prepare:q=>new Stmt(q),batch:async list=>{db.exec('BEGIN');try{const out=list.map((s,i)=>{if(i===failAt){failAt=-1;throw Error('injected outage');}const r=db.prepare(s.q).run(...s.a);return {meta:{changes:Number(r.changes)}};});db.exec('COMMIT');return out;}catch(e){db.exec('ROLLBACK');throw e;}}}};
 const add=id=>{db.prepare('INSERT INTO users(id,email,password,display,created_at,wins,losses) VALUES(?,?,?,?,?,99,99)').run(id,id+'@invalid.test','fixture',id,Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(id,id,Date.now(),Date.now()+60000);};
 const user=id=>db.prepare('SELECT credits,COALESCE(exp,0) exp FROM users LEFT JOIN player_experience ON users.id=user_id WHERE id=?').get(id);
 const req=(path,id,body)=>worker.fetch(new Request('https://test.yourlore.xyz/api/'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(id?{cookie:'lore_session='+id}:{})},body:body?JSON.stringify(body):undefined}),env);
 const bot=(id,difficulty,won=true,draw=false)=>req('track/bot',id,{difficulty,won,draw});
 add('bot');
 assert.equal((await (await req('auth/me','bot')).json()).user.exp,undefined,'historical W/L does not become EXP');
 for(const difficulty of ['easy','normal','hard','hell']){
  for(const won of [true,false])assert.equal((await (await bot('bot',difficulty,won)).json()).experience,undefined);
 }
 assert.deepEqual({...user('bot')},{credits:0,exp:0});
 assert.equal(db.prepare('SELECT count(*) n FROM matches').get().n,0);
 assert.equal((await bot(null,'easy')).status,401);
 for(const invalid of ['impossible','__proto__',null,[],['easy'],{},1])assert.equal((await bot('bot',invalid)).status,400);
 await req('track/bot','bot',{won:true});assert.equal(user('bot').exp,0);
 assert.deepEqual((await (await req('auth/me','bot')).json()).user.botClears,[]);

 // A returning user keeps all prior currency and difficulty unlocks.
 db.exec("UPDATE users SET credits=1234 WHERE id='bot'; INSERT INTO player_experience VALUES('bot',99); INSERT INTO experience_events VALUES('bot','bot:easy',0,20,0,1)");
 const legacy=(await (await req('auth/me','bot')).json()).user;
 assert.deepEqual(legacy.botClears,['easy']);
 assert.equal(legacy.credits,1234);
 assert(!('exp' in legacy || 'level' in legacy));
 add('winner');add('loser');
 db.exec("INSERT INTO player_experience VALUES('winner',99),('loser',99)");
 const room=(id,ranked,winner=0,joined=true)=>{const messages=[[],[]];const sockets=[0,1].map(side=>({deserializeAttachment:()=>({side,gen:0}),send:m=>messages[side].push(JSON.parse(m))}));const r=new GameRoom({id:{toString:()=>id},storage:{put:async()=>{},setAlarm:async()=>{}},getWebSockets:tag=>sockets.filter((_,i)=>String(i)===tag)},env);r.room={players:[{id:'winner'},{id:'loser'}],ranked,gen:[0,0],readied:[joined,joined],recorded:false,startedAt:Date.now()-1000,game:{over:true,winner,turn:6,players:[{},{}]}};return {r,messages};};

 for(const ranked of [false,true]){
  const id='match-'+ranked,{r,messages}=room(id,ranked);
  await r.recordResult();
  assert.equal(r.room.recorded,true);
  for(const side of messages) {
   assert(side.some(m=>m.type==='rewardsSettled'));
   assert(!side.some(m=>m.type==='experienceResult'));
  }
  await room(id,ranked).r.recordResult();
 }
 assert.deepEqual({...user('winner')},{exp:99,credits:60});
 assert.deepEqual({...user('loser')},{exp:99,credits:30});
 add('challenge');
 let credits=0;
 for(const [difficulty,amount] of Object.entries({easy:1500,normal:3000,hard:5000,hell:15000})){
  const settle=async(id,winner=0)=>{const {r,messages}=room(id,false,winner);r.room.players=[{id:'challenge'},{id:'lore-challenge-bot-'+difficulty}];r.room.challengeDifficulty=difficulty;r.room.bot={side:1};await r.recordResult();assert(r.room.recorded);return messages;};

  await settle('loss-'+difficulty,1);
  await settle('draw-'+difficulty,null);
  assert.equal(user('challenge').credits,credits);
  const messages=await settle('win-'+difficulty);
  assert(!messages[0].some(m=>m.type==='experienceResult'));
  credits+=amount;
  assert.equal(user('challenge').credits,credits);
  await settle('win-'+difficulty);
  await settle('repeat-'+difficulty);
  assert.deepEqual({...user('challenge')},{credits,exp:0});
 }
 assert.deepEqual((await(await req('auth/me','challenge')).json()).user.botClears.sort(),['easy','hard','hell','normal']);
 await room('draw',false,null).r.recordResult();
 await room('void',true,0,false).r.recordResult();
 const failed=room('atomic-fail',false);
 failAt=2;
 await failed.r.recordResult();
 assert.equal(failed.r.room.recorded,false);
 assert.equal(user('winner').credits,60);
 assert.equal(db.prepare("SELECT count(*) n FROM matches WHERE id='atomic-fail'").get().n,0);
 await failed.r.recordResult();
 assert.equal(failed.r.room.recorded,true);
 assert.equal(user('winner').credits,80);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM experience_events').get().n,1);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM player_experience').get().n,3);
 assert.deepEqual({...user('bot')},{credits:1234,exp:99});
 console.log('PASS no player EXP awards or level payouts, legacy unlocks, match and first-clear rewards, retry');
 db.close();
} finally {await fs.rm(dir,{recursive:true,force:true});}
