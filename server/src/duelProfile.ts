import type {Env} from './env';
import type {DuelProfile} from '../../client/src/shared/duelProfile';
import {getRating,rankPosition,tierWithGm} from './rank';

/** Only ranked matches expose a public rating. NPCs have no ladder entry. */
export async function duelProfile(env:Env,id:string,ranked:boolean):Promise<DuelProfile>{
 if(!ranked || !await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(id).first()) return {};
 const rating=await getRating(env,id),rank=await rankPosition(env,id,rating.season);
 return {rating:{mmr:rating.mmr,tier:tierWithGm(rating.mmr,rank)}};
}
