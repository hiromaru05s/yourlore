import {COLLECTIBLE_STARTERS,STARTER_SHOP_TARGET,type DailyStarterShop,type StarterCollection} from './collection';
const DAY=86_400_000,JST=9*3_600_000;
export const DAILY_STARTER_LIMIT=2;
export function shopPeriod(now:number){
 const dayNumber=Math.floor((now+JST)/DAY);
 return {day:new Date(dayNumber*DAY).toISOString().slice(0,10),serverNow:now,resetsAt:(dayNumber+1)*DAY-JST};
}
/** Stable initial shuffle for one account and day. The server persists the first list. */
export function dailyStarterShop(now:number,userId='',owned:StarterCollection={}):DailyStarterShop {
 const period=shopPeriod(now);
 const pool=COLLECTIBLE_STARTERS.filter(id=>(owned[id]??0)<STARTER_SHOP_TARGET).sort();
 let seed=2166136261;
 for(const c of userId+'@'+period.day)seed=Math.imul(seed^c.charCodeAt(0),16777619);
 for(let i=pool.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const j=Math.floor((seed/4294967296)*(i+1));
  [pool[i],pool[j]]=[pool[j],pool[i]];
 }
 const cards=pool.slice(0,5);
 return {...period,cards,remaining:Object.fromEntries(cards.map(id=>[id,Math.min(DAILY_STARTER_LIMIT,STARTER_SHOP_TARGET-(owned[id]??0))]))};
}
