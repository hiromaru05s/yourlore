import {EMOTE_IDS,EMOTE_INTERVAL,validLoadout} from '../../client/src/shared/emotes';
import {corsHeaders} from './auth';
import type {Env} from './env';

export async function handleEmotes(env:Env,req:Request,user:{id:string}|null){
 const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{...corsHeaders(env),'Cache-Control':'no-store'}});
 if(!user)return reply({error:'unauthorized'},401);
 const row=await env.DB.prepare('SELECT owned,equipped FROM user_emotes WHERE user_id=?').bind(user.id).first<{owned:string;equipped:string}>();
 const raw=JSON.parse(row?.owned??'[]');
 const owned=EMOTE_IDS.filter(id=>Array.isArray(raw)&&raw.includes(id));
 const equipped=JSON.parse(row?.equipped??'[]');
 if(req.method==='GET')return reply({owned,equipped:validLoadout(equipped,owned)?equipped:[]});
 if(req.method!=='POST')return reply({error:'method not allowed'},405);
 const body=await req.json().catch(()=>null) as {equipped?:unknown}|null;
 if(!validLoadout(body?.equipped,owned))return reply({error:'invalid loadout'},400);
 if(row){
  const result=await env.DB.prepare('UPDATE user_emotes SET equipped=? WHERE user_id=? AND owned=?')
   .bind(JSON.stringify(body.equipped),user.id,row.owned).run();
  if(!result.meta.changes)return reply({error:'collection changed'},409);
 }
 return reply({owned,equipped:body.equipped});
}
/** Atomic across overlapping socket messages, rejoin and Durable Object sleep. */
export async function reserveEmote(env:Env,user:string,id:string,now=Date.now()){
 if(!EMOTE_IDS.includes(id))return false;
 const result=await env.DB.prepare(`UPDATE user_emotes SET last_sent_at=? WHERE user_id=?
  AND (last_sent_at IS NULL OR last_sent_at<=?)
  AND EXISTS(SELECT 1 FROM json_each(owned) WHERE value=?)
  AND EXISTS(SELECT 1 FROM json_each(equipped) WHERE value=?)`)
  .bind(now,user,now-EMOTE_INTERVAL,id,id).run();
 return result.meta.changes===1;
}
