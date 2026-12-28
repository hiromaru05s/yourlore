// Isolated localhost demo. Real Worker handlers and in-memory SQLite, no production credentials.
import {onboardingFixture} from './fixtures/onboardingEnv.mjs';
import {preview} from 'vite';
const f=await onboardingFixture();
const id='seeker-qa';
f.addUser(id,1200);
f.db.prepare("UPDATE users SET display='シーカー', avatar='SEEKER_BLUE',username_set=1,starter_cards=? WHERE id=?").run(JSON.stringify({STARTER_CHEST:9,motion:{STARTER_CHEST:10}}),id);
if(process.env.LORE_ARCHIVE_QA){
 for(const medal of ['tier:bronze','tier:silver','login:30','feat:perfect']) {
  f.db.prepare('INSERT INTO earned_medals VALUES(?,?,?)').run(id,medal,Date.now());
 }
 f.db.prepare("UPDATE users SET badge='tier:silver' WHERE id=?").run(id);
 const gear=['effect:crystal-facets','frame:flowing-gold','frame:mirror-silver','furniture:gacha-rose','sleeve:gacha-rose'];
 f.db.prepare('UPDATE users SET sleeves=? WHERE id=?').run(JSON.stringify(gear),id);
 for(const key of ['paid:30','free:50'])f.db.prepare('INSERT INTO rewards VALUES(?,?,0,?)').run(id,'pass:library-01-festival:'+key,Date.now());
}
const {EMOTE_IDS}=await import('../client/src/shared/emotes.ts');
f.db.prepare("INSERT INTO user_emotes(user_id,owned,equipped) VALUES(?,?,?)").run(id,JSON.stringify(EMOTE_IDS.slice(0,7)),JSON.stringify(EMOTE_IDS.slice(0,6)));
const server=await preview({root:'client',preview:{host:'127.0.0.1',port:Number(process.env.LORE_TEST_PORT||5754),strictPort:true},plugins:[{
 name:'local-sqlite-fixture',
 configurePreviewServer(vite){
  vite.middlewares.use('/api',async(req,res)=>{
   const path=req.url.split('?')[0];
   try{
    let raw='';for await(const chunk of req)raw+=chunk;
    const body=raw?JSON.parse(raw):undefined;
    const respond=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))};
    if(path==='/rewards/tutorial')return respond({offered:true,keys:[]});
    if(path==='/expedition/save')return respond(null);
    if(path==='/social/friends')return respond({friends:[{id:'test-1234',display:'ルミ',online:true}],incoming:[],outgoing:[],challenges:[]});
    const r=await f.call(req.url,body,id);
    const json=await r.json();
    if(path==='/auth/me'&&json.user)Object.assign(json.user,{exp:470,orange:850});
    res.statusCode=r.status;respond(json);
   }catch(e){console.error(path,e.message.slice(0,180));res.statusCode=500;res.end('{}')}
  });
 }
}]});
server.printUrls();
