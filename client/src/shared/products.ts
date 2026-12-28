import {FRAME_REWARDS} from './avatarFrames';
import {EMOTE_IDS} from './emotes';
import {COLLECTIBLE_STARTERS} from './collection';

export type Pool='basic'|'permanent'|'event';
export type Rarity='Common'|'Rare'|'Epic'|'Legendary';
export const BOARD_PARTS=['sleeve','stand','graveyard','field'] as const;
export type BoardPart=typeof BOARD_PARTS[number];
type Identity={id:string;sources:readonly Pool[]};
export type Product=Identity & (
 | {kind:'starter';card:string;edition:'normal'|'animated';rarity?:never}
 | {kind:'board';series:string;part:BoardPart;rarity:Rarity}
 | {kind:'avatarFrame'|'background'|'icon'|'character'|'effect'|'emote';rarity?:never}
);

export function boardSeries(series:string,rarity:Rarity,sources:readonly Pool[]):Product[]{
 return BOARD_PARTS.map(part=>({id:'board:'+series+':'+part,kind:'board',series,rarity,part,sources}));
}

/** One identity may appear in several pools. Equipment and inventory use the same ID. */
export function buildCatalog(products:readonly Product[]){
 const byId=new Map<string,Product>();
 const series=new Map<string,Map<BoardPart,Rarity>>();
 const editions=new Set<string>();
 for(const p of products){
  if(!p.id||byId.has(p.id)||!p.sources.length||new Set(p.sources).size!==p.sources.length)throw Error('Invalid product '+p.id);
  if(p.kind==='board'){
   if(!p.series||!BOARD_PARTS.includes(p.part)||!['Common','Rare','Epic','Legendary'].includes(p.rarity))throw Error('Invalid board');
   if(p.rarity==='Common'&&p.sources.includes('event'))throw Error('Event cannot offer Common');
   const parts=series.get(p.series)??new Map<BoardPart,Rarity>();
   if(parts.has(p.part)||Array.from(parts.values()).some(r=>r!==p.rarity))throw Error('Invalid series '+p.series);
   parts.set(p.part,p.rarity);series.set(p.series,parts);
  }else if(p.rarity!==undefined)throw Error('Rarity is exclusive to board sets');
  if(p.kind==='starter'){
   const key=p.card+':'+p.edition;
   if(editions.has(key))throw Error('Duplicate edition');
   editions.add(key);
  }
  byId.set(p.id,p);
 }
 for(const [id,parts] of series)if(parts.size!==BOARD_PARTS.length)throw Error('Incomplete series '+id);
 return {byId,forPool:(pool:Pool)=>products.filter(p=>p.sources.includes(pool))};
}

// Proposed products are separate from the live gacha allowlist.
export const products=buildCatalog([
 ...FRAME_REWARDS.map((f):Product=>({id:f.id,kind:'avatarFrame',sources:[f.pool]})),
 ...COLLECTIBLE_STARTERS.flatMap((card):Product[]=>[
  {id:card,kind:'starter',card,edition:'normal',sources:['basic']},
  {id:'animated:'+card,kind:'starter',card,edition:'animated',sources:['basic','permanent','event']},
 ]),
 ...EMOTE_IDS.map((id):Product=>({id,kind:'emote',sources:['basic']})),
]);
