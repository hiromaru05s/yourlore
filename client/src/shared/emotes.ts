export const EMOTE_LIMIT=6;
export const EMOTE_INTERVAL=5000;
export const EMOTE_IDS=['greet','thanks','nice','surprise','thinking','gg','cheer','respect'].map(key=>'emote:'+key);
export interface EmoteState {owned:string[];equipped:string[]}
export function validLoadout(ids:unknown,owned:string[]):ids is string[]{
 return Array.isArray(ids)&&ids.length<=EMOTE_LIMIT&&new Set(ids).size===ids.length&&
   ids.every(id=>EMOTE_IDS.includes(id)&&owned.includes(id));
}
export const showEmote=(id:string,own:boolean,muted:boolean)=>EMOTE_IDS.includes(id)&&(own||!muted);
