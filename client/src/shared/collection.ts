import type {CardEffectId} from './cardEffects';
import {DECK_POOL, DECK_MAX_COPIES, sanitizeDeck, type DeckStore} from './cards';
export type StarterCollection = Record<string, number>;
export const STARTER_SHOP_TARGET = 8;
export const STARTER_PRICE = 100;
export const GACHA_PRICE = 100;
export const DUPLICATE_REFUNDS = {starter:0, cosmetic:100, effect:500} as const;
// Each category is selected first; its items then use equal unbiased odds.
export const ACTIVE_GACHA_RATES = {starter:92.5, cosmetic:7, effect:0.5} as const;
export const PLANNED_GACHA_RATES = ACTIVE_GACHA_RATES;
export function gachaCategory(roll:number):'starter'|'cosmetic'|'effect' {
 if(!Number.isInteger(roll)||roll<0||roll>=10000)throw Error('Invalid gacha roll');
 return roll<9250?'starter':roll<9950?'cosmetic':'effect';
}
export const COLLECTIBLE_STARTERS = DECK_POOL.filter(id=>id!=='STARTER_TRASH'&&id!=='STARTER_MANA');
export function starterCollection(raw?:unknown):StarterCollection {
 if(typeof raw==='string'){try{raw=JSON.parse(raw);}catch{raw=null;}}
 const input=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 const result:StarterCollection={STARTER_TRASH:8,STARTER_MANA:1,STARTER_CHEST:2};
 for(const id of COLLECTIBLE_STARTERS){const n=input[id];result[id]=typeof n==='number'&&Number.isSafeInteger(n)?Math.max(id==='STARTER_CHEST'?2:0,n):(result[id]??0);}
 return result;
}
export function ownsDeck(cards:string[],owned:StarterCollection):boolean {
 const counts:Record<string,number>={};
 return cards.every(id=>(counts[id]=(counts[id]??0)+1)<=Math.min(DECK_MAX_COPIES,owned[id]??0));
}
export function constrainDeckStore(store:DeckStore,owned:StarterCollection):DeckStore {
 return {...store,list:store.list.map(slot=>{const counts:Record<string,number>={};return {...slot,cards:sanitizeDeck(slot.cards.filter(id=>(counts[id]=(counts[id]??0)+1)<=Math.min(DECK_MAX_COPIES,owned[id]??0)))};})};
}
export interface StarterReward {kind?:'starter';id:string;refund:number;owned:number}
export interface EffectReward {kind:'effect';id:CardEffectId;refund:number;owned:number}
export interface EmptyReward {kind:'empty';id:'cosmetic-pending';refund:0;owned:0}
export interface CosmeticReward {kind:'cosmetic';id:string;refund:number;owned:number}
export type CollectionReward=StarterReward|EffectReward|EmptyReward|CosmeticReward;
export interface CollectionReceipt {requestId:string;kind:'buy'|'draw'|'scrap';lines?:ScrapLine[];animated?:boolean;cost:number;refund:number;rewards:CollectionReward[];createdAt:number}
export interface DailyStarterShop {complete?:boolean;day:string;resetsAt:number;serverNow:number;cards:string[];remaining:Record<string,number>}
export interface CollectionState {archive?:import("./collectionAchievements").Archive;motionShop?:DailyStarterShop;animated?:StarterCollection;protectedCards?:string[];limits?:StarterCollection;dailyShop?:DailyStarterShop;credits:number;starterCards:StarterCollection;effects?:string[];cosmetics?:string[]}
export interface CollectionResult extends CollectionState {receipt:CollectionReceipt}

export function collectionProgress(owned:StarterCollection){
 const ids=COLLECTIBLE_STARTERS;
 const collected=ids.reduce((n,id)=>n+Math.min(STARTER_SHOP_TARGET,owned[id]??0),0);
 return {total:ids.length,discovered:ids.filter(id=>owned[id]>0).length,
   complete:ids.filter(id=>owned[id]>=STARTER_SHOP_TARGET).length,
   collected,missing:ids.length*STARTER_SHOP_TARGET-collected};
}

// Edition counts are independent in the archive and shop. Decks still use
// the original card IDs, with animated copies assigned first in slot order.
export const MOTION_PRICE=600;
export const motionKey=(id:string)=>'motion~'+id;
export const baseId=(key:string)=>key.startsWith('motion~')?key.slice(7):key;
export const validEdition=(key:unknown):key is string=>typeof key==='string'&&COLLECTIBLE_STARTERS.includes(baseId(key));
export const scrapPrice=(key:string)=>(baseId(key)===key?STARTER_PRICE:MOTION_PRICE)/4;
export type ScrapLine={key:string;count:number;before:number};
export function starterEditions(raw?:unknown){
 if(typeof raw==='string')raw=JSON.parse(raw||'{}');
 const data=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>;
 const motion=data.motion as StarterCollection|undefined;
 const animated:StarterCollection={};
 for(const id of COLLECTIBLE_STARTERS){
  const n=motion?.[id]??0;
  animated[id]=Number.isSafeInteger(n)&&n>0?n:0;
 }
 const protectedCards=Array.isArray(data.protectedCards)?data.protectedCards.filter(validEdition):[];
 return {data,ordinary:starterCollection(data),animated,protectedCards};
}
export function combinedCards(ordinary:StarterCollection,animated:StarterCollection={}){
 const totals={...ordinary};
 for(const id of COLLECTIBLE_STARTERS)totals[id]=(ordinary[id]??0)+(animated[id]??0);
 return totals;
}
export function playableCards(raw:unknown){
 const s=starterEditions(raw);
 return combinedCards(s.ordinary,s.animated);
}
export function scrapLimits(ordinary:StarterCollection,animated:StarterCollection,locked:string[],decks:DeckStore){
 const limits:StarterCollection={};
 for(const id of COLLECTIBLE_STARTERS){
  const required=Math.max(0,...decks.list.map(slot=>slot.cards.filter(x=>x===id).length));
  const motion=animated[id]??0,key=motionKey(id);
  const keep=Math.max(id==='STARTER_CHEST'?2:1,required-motion);
  limits[id]=locked.includes(id)?0:Math.max(0,(ordinary[id]??0)-keep);
  limits[key]=locked.includes(key)?0:Math.max(0,motion-Math.max(1,required));
 }
 return limits;
}
