// The expedition owns the encounter, upgrades and loot. Card resolution, combat,
// triggered choices and continuous passives use LORE's own state and reducer.
import {createGame,reduce,makeCtx,DB,STARTERS,refreshFieldPassives,monsterCanAttack,
  monsterCanTarget,actingSide,botActions,gainShield,monsterDamage,recheckDeaths,
  FIELD_MAX} from './lore-rules.mjs';
import {cast} from './skills.mjs';
import {C,R,byLoreId} from './catalog.mjs';

function instance(c){
 const id=C[c.id].loreId,def=structuredClone(STARTERS[id]||DB[id]);
 const card={...def,uid:c.uid};
 if(c.atk)card.atk+=c.atk;
 if(c.hp)card.def+=c.hp;
 if(c.value&&card.val!=null)card.val+=c.value;
 if(c.costDown)card.play=Math.max(0,(card.play??card.cost)-c.costDown);
 if(c.ward)card.expeditionWard=true;
 if(c.up||c.costDown||c.ward){
   const base={};
   for(const key of ['atk','def','val','play','expeditionWard'])if(card[key]!==def[key])base[key]=card[key];
   card.expeditionBase=base;
 }
 return card;
}
// Draw order is deterministic for a given encounter. Cards are actually paid
// for and played from hand, so removal and hand disruption affect reinforcements.
const eliteDeck=['GOBLIN','GOBLIN_RAIDER','M3','GOBLIN','M5','M3'];
const bossDeck=['M3','M5','GOBLIN_RAIDER','CAPTAIN','GM5_0','M3','M5','CAPTAIN','GM5_0','VITAL2'];
function prepareOpponent(g,b){
 const o=g.players[1];
 delete o.collection;o.hand=[];o.deck=[];o.discard=[];o.revealedCards=[];
 o.avatar=b.enemy.art;
 if(b.kind==='battle'){
   o.maxMana=o.mana=0;
   return;
 }
 const boss=b.kind==='boss';
 o.maxMana=o.mana=boss?5:4;
 const ids=boss?bossDeck:eliteDeck;
 o.deck=ids.map(id=>({...structuredClone(DB[id]),uid:'foe-'+(++g.uidSeq)})).reverse();
 makeCtx(g,[]).drawN(o,boss?3:2,false);
}
function guard(g,b,u,index){
 const knight=b.kind==='boss'&&index===0;
 const id=knight?'INFKNIGHT':'SOLDIER2';
 return {...structuredClone(DB[id]),uid:u?.uid||'guard-'+(++g.uidSeq),atk:u?.attack??b.guardAttack,
   def:u?.health??(b.guardHealth+(knight?1:0)),dmg:u?.damage||0,token:true};
}
export function migrateOpponent(r){
 const b=r.battle;if(b.formation===2)return;
 // Keep the current round, choices, and identities of existing units intact.
 if(!b.game.pending&&b.game.cur===0){
   prepareOpponent(b.game,b);
   if(b.kind==='battle')b.game.players[1].field=[];
   b.formation=2;
 }
}
// These counts and per-round flags live in the encounter, so reloading a
// mid-turn save neither repeats an opening bonus nor loses combo progress.
function trigger(b,id,ctx){
 b.triggers??={};
 b.triggers[id]=(b.triggers[id]||0)+1;
 ctx?.log('遺物発動　'+R[id].name);
}
function opening(r,p){
 if(r.origin==='demon')p.shield+=5;
 const b=r.battle;
 for(const id of r.relics){
   switch(id){
     case 'drum':break; // The extra card was dealt with the opening hand.
     case 'stone':p.shield+=3;break;
     case 'feather':if(r.deck.length>8)continue;p.shield+=5;break;
     case 'heart':p.mana++;break;
     case 'pact':if(p.hp<3)continue;p.hp-=2;p.mana+=2;break;
     case 'seal':if(b.kind==='battle')continue;p.shield+=5;p.mana++;break;
     default:continue;
   }
   trigger(b,id);
 }
 r.hp=p.hp;
}
export function setupCombat(r,deck,legacy){
 const b=r.battle;
 const g=createGame({mode:'bot',seed:r.rng.battle,starting:0,p0:{id:'traveler',name:'シーカー'},p1:{id:'gate',name:b.enemy.name,isBot:true}}).state;
 const [p,o]=g.players;
 for(const pl of [p,o]){
   pl.deck=[];pl.hand=[];pl.discard=[];pl.openingDrawReady=false;
   pl.revealedCards=[];
 }
 p.hp=r.hp;
 p.mana=p.maxMana=4+r.runeLevel;
 p.shield=0;
 o.hp=b.enemy.hp;
 prepareOpponent(g,b);b.formation=2;
 b.colors=[];b.spells=0;
 if(legacy){
   p.deck=legacy.deck.map(instance).reverse();p.hand=legacy.hand.map(instance);
   p.discard=legacy.grave.map(instance);p.removed=legacy.exile.map(instance);
   p.field=legacy.field.map(c=>({...instance(c),atkMod:c.bonusAtk||0,defMod:c.bonusHp||0,tempAtk:c.turnAtk||0,
      dmg:c.damage||0,summonedTurn:0,exhausted:c.acted}));
   p.mana=legacy.mana;p.maxMana=legacy.maxMana;p.shield=legacy.block;
   o.hp=legacy.enemyHp;o.shield=legacy.enemyBlock;
   for(const key of ['colors','spells','firstMonster','seedUsed','compass','fang'])b[key]=legacy[key];
   g.turn=2*b.round-1;
 }else{
   p.deck=deck.map(instance).reverse();
   makeCtx(g,[]).drawN(p,r.relics.includes('drum')?6:5,false);
   opening(r,p);
 }
 for(let i=0;i<(legacy?.units.length??b.enemy.units);i++){
   const c=guard(g,b,legacy?.units[i],i);
   o.field.push({...c,exhausted:false,atkMod:0,defMod:0,tempAtk:0,summonedTurn:0});
 }
 b.game=g;refreshFieldPassives(g);
}
export function intent(r){
 const b=r.battle,p=b.enemy.pattern[(b.round-1)%b.enemy.pattern.length];
 const extra=Math.max(0,b.round-5)*2+(b.kind==='boss'?b.rage:0);
 const damage=(p.damage||0)+extra;
 const drawTurn=b.kind==='boss'?b.round%2===0:b.kind==='elite'&&b.round%3===1;
 const spawn=b.kind==='battle'?0:Math.max(p.spawn||0,drawTurn?1:0);
 return {...p,damage,extra,spawn};
}
function useItem(r,uid,events){
 const b=r.battle,g=b.game,[p,o]=g.players;
 const it=r.items.find(x=>x.uid===uid);
 if(!it||g.pending||g.cur!==0)throw Error('今は道具を使えません');
 const ctx=makeCtx(g,events);
 if(it.id==='potion'){
   if(p.hp>=r.maxHp)throw Error('HPは満タンです');
   ctx.heal(p,12,undefined,r.maxHp-p.hp);
 }else if(it.id==='mana')p.mana+=3;
 else {
   for(const m of [...o.field])monsterDamage(g,ctx,o,m,8);
   recheckDeaths(g,ctx);
   if(!g.over)ctx.dealDamage(o,8,'火薬瓶','火薬瓶',0);
 }
 r.items=r.items.filter(x=>x!==it);
}
function relics(r,before,action,events){
 const b=r.battle,g=b.game,p=g.players[0],ctx=makeCtx(g,events);
 const has=id=>r.relics.includes(id);
 const fire=id=>trigger(b,id,ctx);
 if(g.over)return;
 if(g.turn!==before.turn&&g.cur===0){
   b.round++;b.fang=false;b.spells=0;b.played=0;
   if(has('stone')){gainShield(g,ctx,p,3);fire('stone');}
   if(b.round===3&&has('hourglass')){p.mana+=2;ctx.drawN(p,1);fire('hourglass');}
 }
 if(action.type==='item'&&has('catalyst')){
   p.mana+=2;gainShield(g,ctx,p,3);fire('catalyst');
 }
 const card=action.type==='play'&&before.cur===0?before.players[0].hand[action.idx]:null;
 if(card&&!p.hand.some(c=>c.uid===card.uid)){
   b.played=(b.played||0)+1;
   if(card.expeditionWard)gainShield(g,ctx,p,3);
   const m=card.t==='mon'&&p.field.find(x=>x.uid===card.uid);
   if(m){
     b.monsters=(b.monsters??(b.firstMonster?1:0))+1;
     if(!b.firstMonster){
       if(r.origin==='goblin')m.atkMod+=2;
       if(has('banner')){m.atkMod+=2;m.defMod+=2;fire('banner');}
       if(has('canopy')&&r.deck.length>=10){m.atkMod+=2;m.defMod+=3;fire('canopy');}
       b.firstMonster=true;
     }
     if(b.monsters===2&&has('horn')){m.atkMod+=3;m.defMod+=2;fire('horn');}
     if(has('furnace')&&r.deck.some(c=>c.uid===m.uid&&c.up>0)){
       m.atkMod++;m.defMod++;fire('furnace');
     }
   }
   if(card.t==='spell'){
     if(!b.firstSpell){
       b.firstSpell=true;
       if(r.origin==='elf')p.hp=Math.min(r.maxHp,p.hp+3);
       if(r.origin==='mage')p.mana++;
     }
     if(++b.spells===2&&has('lens')){p.mana++;fire('lens');}
     if(!b.seedUsed&&has('seed')){b.seedUsed=true;ctx.heal(p,3);fire('seed');}
     if(has('quill')&&!b.triggers?.quill){ctx.drawN(p,2);fire('quill');}
   }
   if(card.id==='STARTER_MANA'&&has('ink')&&b.inkRound!==b.round){
     b.inkRound=b.round;gainShield(g,ctx,p,3);ctx.drawN(p,1);fire('ink');
   }
   const color=byLoreId[card.id]?.color;
   if(color&&!b.colors.includes(color)){
     b.colors.push(color);
     if((r.origin??'human')==='human')gainShield(g,ctx,p,2);
     if(b.colors.length===2&&has('prism')){p.mana++;fire('prism');}
   }
   if(!b.compass&&b.colors.length>=3&&has('compass')){
     b.compass=true;ctx.drawN(p,2);p.mana++;fire('compass');
   }
   if(b.played===3&&has('spark')){
     fire('spark');ctx.dealDamage(g.players[1],3,R.spark.name,R.spark.name,0);
   }
 }
 if(g.over)return;
 if(has('fang')&&!b.fang&&events.some(e=>e.type==='destroy'&&e.player===1)){
   b.fang=true;p.mana++;fire('fang');
 }
 if(has('mourning')&&b.mourningRound!==b.round&&events.some(e=>e.type==='destroy'&&e.player===0)){
   b.mourningRound=b.round;ctx.drawN(p,1);fire('mourning');
 }
 // The bell, quill or compass may itself have caused a reshuffle.
 if(has('tide')&&b.tideRound!==b.round&&events.some(e=>e.type==='reshuffle'&&e.player===0)){
   b.tideRound=b.round;p.mana++;fire('tide');
 }
}
function choices(g){
 const options=botActions(g);
 if(g.pending?.reason==='attack'){
   const p=g.players[g.cur],att=p.field.find(m=>m.uid===g.pending.data.attackerUid);
   const candidates=g.players[1-g.cur].field.filter(m=>att&&monsterCanTarget(g,p,att,m));
   const target=g.cur===1?candidates[0]:candidates.sort((a,b)=>a.def-a.dmg-b.def+b.dmg)[0];
   return [{type:'chooseTarget',uid:target?.uid??null}];
 }
 return options.filter(a=>a.uid!=='re');
}
// Resolve one enemy beat per save. Pending choices owned by the human suspend
// automation, including reactions in the middle of the enemy turn.
function enemyStep(r,events){
 const b=r.battle,g=b.game,[p,o]=g.players,ctx=makeCtx(g,events);
 if(g.pending)return choices(g)[0]||{type:'pick',uid:null};
 if(b.intentTurn!==g.turn){
   b.intentTurn=g.turn;b.attempts={};
   const move=intent(r);
   if(move.shield)gainShield(g,ctx,o,move.shield);
   b.deployments=move.spawn;
   if(move.damage&&!g.over)ctx.dealDamage(p,move.damage,move.name,move.name,1);
   return null;
 }
 if(b.deployments>0&&o.field.length<FIELD_MAX){
   const play=botActions(g).find(a=>a.type==='play'&&o.hand[a.idx].t==='mon');
   if(play){b.deployments--;return play;}
   b.deployments=0;
 }
 const attacker=o.field.find(m=>monsterCanAttack(g,o,m)&&(b.attempts[m.uid]||0)<Math.max(m.mult||1,2));
 if(attacker){
   b.attempts[attacker.uid]=(b.attempts[attacker.uid]||0)+1;
   return {type:'attack',uid:attacker.uid};
 }
 return {type:'endTurn'};
}
export function stepCombat(r,input){
 const b=r.battle,g=b.game;
 if(g.over)throw Error('戦闘は終了しています');
 const events=[];
 let a=input;
 if(a.type==='enemy'){
   if(actingSide(g)!==1)throw Error('プレイヤーの操作を待っています');
   a=enemyStep(r,events);
 }else if(actingSide(g)!==0||!['play','attack','pick','chooseTarget','claimDeal','endTurn','reorder','skill','item','surrender'].includes(a.type)){
   throw Error('この操作はできません');
 }
 if(a?.type==='skill'){cast(r,a.id,events);relics(r,g,a,events);}
 else if(a?.type==='item'){useItem(r,a.uid,events);relics(r,g,a,events);}
 else if(a){
   const result=reduce(g,a.type==='surrender'?{type:'surrender',player:0}:a);
   b.game=result.state;events.push(...result.events);
   relics(r,g,a,events);
 }
 const state=b.game;
 refreshFieldPassives(state);
 r.hp=Math.max(0,Math.min(r.maxHp,state.players[0].hp));
 return {state,events};
}
export function autoAction(r){
 const g=r.battle.game,p=g.players[0];
 if(actingSide(g)===1)return {type:'enemy'};
 if(g.pending)return choices(g)[0]||{type:'pick',uid:null};
 const opts=botActions(g);
 const plays=opts.filter(a=>a.type==='play'&&(p.usesTurn[p.hand[a.idx].id]||0)<2);
 const mon=plays.filter(a=>p.hand[a.idx].t==='mon').sort((a,b)=>p.hand[b.idx].atk-p.hand[a.idx].atk)[0];
 const attack=opts.find(a=>a.type==='attack');
 return mon||attack||plays.find(a=>['STARTER_MANA','GRAPE2','FIRE_ARROW'].includes(p.hand[a.idx].id))||{type:'endTurn'};
}
