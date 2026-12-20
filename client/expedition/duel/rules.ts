import {DB,STARTERS,DECK_POOL,ALL_IDS,PASSIVES,cardPassives,frameFor} from './src/shared/cards';
import {allowed} from './pool';
import {artUrl} from './src/ui/cardArt';
export {createGame,publicDeckCollection,reduce,makeCtx,gainShield,monsterDamage,recheckDeaths,summonMonster,
  refreshFieldPassives,monsterCanAttack,monsterCanTarget,actingSide,playCost,effAtk,curHp,FIELD_MAX} from './src/shared/engine';
export {botActions} from './src/shared/botActions';
export {ALL_IDS,PASSIVES,DB,STARTERS,cardPassives};
export const excluded=Object.keys(DB).filter(id=>!allowed(DB[id]));
export const records=Object.values({...DB,...STARTERS}).filter(c=>allowed(c)).map(c=>({
  id:c.id,art:artUrl.full(c.id).split('/').pop()!.split('.')[0].replace('.webp',''),
  frame:frameFor(c.t),name:c.nameJa||c.name,kind:c.t==='mon'?'monster':c.t,
  cost:c.play??c.cost,attack:c.atk,health:c.def,value:c.val,
  text:c.textJa||c.text,passives:cardPassives(c),
  obtainable:(!c.noShop&&c.cost>0||DECK_POOL.includes(c.id)||c.id==='STARTER_MANA') && (c.t==='starter'||ALL_IDS.includes(c.id)),
}));
