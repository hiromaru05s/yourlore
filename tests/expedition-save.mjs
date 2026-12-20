import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {build} from 'esbuild';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const dir=await mkdtemp(join(tmpdir(),'lore-save-')),db=new DatabaseSync(':memory:');
try {
  const output=join(dir,'worker.mjs');
  await build({entryPoints:['server/src/index.ts'],bundle:true,platform:'node',format:'esm',outfile:output});
  const {default:worker}=await import(output);
  const migration=await readFile('server/migrations/0033_expedition_saves.sql','utf8');
  db.exec(await readFile('server/schema.sql','utf8'));
  db.exec('DROP TABLE expedition_saves');
  db.exec(migration);db.exec(migration);
  db.exec(`INSERT INTO users(id,email,password,display,created_at) VALUES
    ('a','a@example.invalid','disabled','A',1),('b','b@example.invalid','disabled','B',1);
    INSERT INTO sessions VALUES ('one','a',1,4200000000000),('two','a',1,4200000000000),
      ('other','b',1,4200000000000),('expired','a',1,2);`);
  const env={DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({first:()=>stmt.get(...args)??null,run:()=>({meta:stmt.run(...args)})})};
  }}};
  const send=(token,account,data,method=data?'POST':'GET')=>worker.fetch(new Request('https://yourlore.xyz/api/expedition/save',{
    method,headers:{'X-Lore-Account':account,Cookie:'lore_session='+token,'Content-Type':'application/json'},
    body:JSON.stringify(data)
  }),env);
  const write=(save,previousRevision=0,token='one')=>send(token,'a',{save,previousRevision});
  const read=async()=> (await send('two','a')).json();
  for (const token of ['','expired']) assert.equal((await send(token,'a')).status,401);
  assert.equal((await send('one','b')).status,403);
  assert.equal((await send('one','a',undefined,'DELETE')).status,405);
  assert.equal(await read(),null);
  const profile={runs:2,total:60,best:1,points:30,unlocks:['slot7'],cards:['attune'],relics:[],lastRelics:[],lastLoadout:['attune']};
  const save={version:1,revision:24,profile,run:{row:2,stage:1,phase:'battle',deck:[],map:[],battle:{game:{players:[{},{}],turn:2}}}};
  for(const invalid of [null,{...save,revision:0},{...save,profile:{}},{...save,version:2},{...save,run:{...save.run,battle:null}},{...save,html:'<div>'}])
    assert.equal((await write(invalid)).status,400);
  assert.equal((await write({...save,big:'x'.repeat(524288)})).status,413);
  assert.equal((await write(save,0,'other')).status,403);
  const first=await write(save);
  assert.equal(first.status,200);
  assert.match(first.headers.get('Cache-Control'),/no-store/);
  assert.deepEqual(await read(),save);
  assert.equal((await write(save)).status,200);
  assert.equal((await write({...save,revision:25})).status,409);
  assert.equal((await write({...save,revision:29},24)).status,400);
  const changes=[{...save,revision:25,mark:'x'.repeat(38000)},{...save,revision:25,mark:'y'}];
  const results=await Promise.all(changes.map((s,i)=>write(s,24,i?'one':'two')));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const won=changes[results.findIndex(r=>r.ok)];
  assert.deepEqual(await read(),won);
  assert.equal((await write(won,24)).status,200);
  assert.equal(await (await send('other','b')).json(),null);
  assert.equal((await send('other','b',{save,previousRevision:0})).status,200);
  assert.deepEqual(await read(),won);
  console.log('PASS account save migration, authentication, per-user isolation, payload limits, retries and concurrent devices');
} finally {db.close();await rm(dir,{recursive:true,force:true});}
