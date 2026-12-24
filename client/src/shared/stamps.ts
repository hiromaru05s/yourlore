export type StampPool='permanent'|'event';
type Bonus={kind:'select'|'random';target:'rare'|'epic'|'legendary'|'character'|'iconOrEmote'};
type Guarantee='epicPlus'|'legendaryOrCharacter'|'legendaryOrCharacterOrEffect';
type Milestone=Bonus|{kind:'next';target:Guarantee};
const epicPlus={kind:'next',target:'epicPlus'} as const;
const rarePick={kind:'select',target:'rare'} as const;
const epicPick={kind:'select',target:'epic'} as const;
const epicRandom={kind:'random',target:'epic'} as const;
const eventNext={kind:'next',target:'legendaryOrCharacter'} as const;
export const milestones:Record<StampPool,Partial<Record<number,Milestone>>>={
 permanent:{
  5:{kind:'random',target:'rare'},15:epicRandom,25:epicPlus,35:epicPlus,50:{kind:'select',target:'character'},
  55:epicPlus,65:epicRandom,75:epicPlus,85:{kind:'select',target:'legendary'},100:{kind:'next',target:'legendaryOrCharacterOrEffect'},
 },
 event:{5:rarePick,15:rarePick,25:epicRandom,35:rarePick,50:eventNext,55:rarePick,65:{kind:'select',target:'iconOrEmote'},75:epicPick,85:epicPick,100:eventNext},
};
export interface StampTrack {count:number;pending?:Guarantee}
export type Stamps=Record<StampPool,StampTrack>;
// Pure planning only. The caller supplies the authorized banner, expiry policy and weighted draw.
export function stampBatch<T>(tracks:Stamps,pool:StampPool,count:1|10,draw:(guarantee?:Guarantee)=>T,period:{now:number;startsAt:number;endsAt:number;repeat:boolean}){
 if(!(period.startsAt<=period.now&&period.now<period.endsAt))throw Error('Closed banner');
 const track={...tracks[pool]};
 const pulls=Array.from({length:count},()=>{
  const replacement=track.pending;
  delete track.pending;
  const result=draw(replacement);
  const n=++track.count;
  const milestone=milestones[pool][period.repeat?(n-1)%100+1:n];
  if(milestone?.kind==='next')track.pending=milestone.target;
  return {n,result,replacement,extra:milestone?.kind==='next'?undefined:milestone};
 });
 return {tracks:{...tracks,[pool]:track},pulls};
}
