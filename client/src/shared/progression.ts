/** Shared progression rules. Awards are settled by the server. */
import { DB, STARTERS } from './cards';
import type { PlayerState } from './types';
export const BOT_REWARDS = { easy: 1500, normal: 3000, hard: 5000, hell: 15000 } as const;
export type ClearDifficulty = keyof typeof BOT_REWARDS;
export const MATCH_REWARDS = { online: { win: 20, loss: 10, cap: 200 }, ranked: { win: 40, loss: 20, cap: 600 } } as const;
export type Activity = 'shield'|'heal'|'damage'|'decay'|'rift'|'draw'|'counter';
export type QuestKind = Activity|'starterWin'|'buySpell'|'buyMonster'|'playSpell'|'playExpensive'|'playCard';
export interface DailyQuest { kind: QuestKind; target: number; reward: number; card?: string }
export const QUESTS: DailyQuest[] = [
 {kind:'starterWin',target:3,reward:900}, {kind:'shield',target:20,reward:1050},
 {kind:'heal',target:40,reward:900}, {kind:'damage',target:150,reward:1050},
 {kind:'buySpell',target:30,reward:1200}, {kind:'buyMonster',target:20,reward:900},
 {kind:'decay',target:3,reward:1200}, {kind:'rift',target:30,reward:1050},
 {kind:'draw',target:10,reward:1200}, {kind:'counter',target:3,reward:1050},
 {kind:'playSpell',target:50,reward:1050}, {kind:'playExpensive',target:20,reward:1050},
 {kind:'playCard',target:1,reward:1050},
];
export function trackActivity(p: PlayerState, key: Activity, amount = 1): void {
 if (p.activity && amount > 0) p.activity[key] = (p.activity[key] ?? 0) + amount;
}
export function questProgress(q: DailyQuest, p: PlayerState, won: boolean, deck: string[]): number {
 if(q.kind==='starterWin')return won && deck.includes(q.card!) ? 1 : 0;
 if(q.kind==='playCard')return p.uses[q.card!]??0;
 if(q.kind==='buySpell'||q.kind==='buyMonster'||q.kind==='playSpell'||q.kind==='playExpensive') {
  const entries=q.kind.startsWith('buy')?p.buys:p.uses;
  return Object.entries(entries??{}).reduce((sum,[id,n])=>{
   const c=DB[id]??STARTERS[id];if(!c)return sum;
   const ok=q.kind==='playExpensive'?c.cost>=5:q.kind==='buyMonster'?c.t==='mon':c.t==='spell'||c.t==='quest';
   return sum+(ok?n:0);
  },0);
 }
 return p.activity?.[q.kind]??0;
}
export interface QuestState { slot?:number; day:string; revision:number; quest:DailyQuest; progress:number; claimed:boolean; rerollsLeft:number }
export interface ProgressionState { ariesCleared?:boolean; daily:QuestState; dailies?:QuestState[]; bot:Partial<Record<keyof typeof BOT_REWARDS,boolean>>; online:number; ranked:number; credits:number; resetsAt:number }
export const rewardDay=(now=Date.now()):string=>new Date(now+9*3600_000).toISOString().slice(0,10);
