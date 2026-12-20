import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {RELICS,COLORS,R} from '../src/catalog.mjs';
import {apply,fresh,migrateCombat,rerollCost,card} from '../src/engine.mjs';
import {DB,STARTERS,actingSide} from '../src/lore-rules.mjs';

const start=()=>apply(fresh(),'START',{seed:'relics'});
const p=s=>s.run.battle.game.players[0], foe=s=>s.run.battle.game.players[1];
const act=(s,type,args={})=>apply(s,'DUEL',{type,...args});
const play=s=>act(s,'play',{idx:0});
const restore=s=>migrateCombat(JSON.parse(JSON.stringify(s)));
function begin(relics,kind='battle',hp=35,size=6){
 const s=start(),r=s.run;
 r.hp=hp;r.relics=relics;
 while(r.deck.length<size)r.deck.push(card(r,'guard'));
 if(kind!=='battle')Object.assign(r.map[1][1],{type:kind,enemy:kind});
 return apply(s,'MOVE',{id:'1:2'});
}
function hand(s,...ids){
 const me=p(s);
 me.hand=ids.map((id,i)=>({...structuredClone(DB[id]||STARTERS[id]),uid:'h'+i}));
 me.mana=me.maxMana=10;
 me.deck=Array.from({length:10},(_,i)=>({...DB.M5,uid:'d'+i}));
 me.discard=[];
 return s;
}
function pass(s){
 s=act(s,'endTurn');
 for(let i=0;s.run.phase==='battle'&&actingSide(s.run.battle.game)===1;i++){
   assert.ok(i<40);s=act(s,'enemy');
 }
 return s;
}
test('28 unique relics with art, four new in every color, all returnable and equippable',()=>{
 assert.equal(RELICS.length,28);
 assert.equal(Object.keys(R).length,28);
 for(const c of COLORS)assert.equal(RELICS.slice(8).filter(x=>x.color===c).length,4);
 for(const {id,art} of RELICS){
   assert.ok(existsSync(new URL('../../public/art/cards/'+art+'.webp',import.meta.url)),art);
   let s=start();
   s.run.relics=RELICS.filter(x=>x.id!==id).map(x=>x.id);
   s.run.map[1][1].type='treasure';
   s=apply(s,'MOVE',{id:'1:2'});
   assert.deepEqual(s.run.event.options,[id]);
   s=apply(s,'EVENT',{id});
   s=apply(apply(s,'ABANDON'),'SELECT_SAVE',{relics:[id]});
   s=apply(restore(s),'COMMIT_RETURN');
   s=apply(s,'START',{relics:[id]});
   assert.deepEqual(s.run.relics,[id]);
 }
});
test('opening relics stack once, respect deck size, elite status and the pact HP floor',()=>{
 const ids=['stone','feather','heart','pact','seal'];
 const a=begin(ids,'battle',3,8);
 assert.equal(p(a).mana,7);assert.equal(p(a).maxMana,4);
 assert.equal(p(a).shield,8);assert.equal(a.run.hp,1);assert.equal(p(a).hp,1);
 const restored=restore(a);assert.deepEqual(restored.run.battle.triggers,a.run.battle.triggers);
 assert.equal(p(restored).mana,7);assert.equal(p(restored).hp,1);
 for(const kind of ['elite','boss']){
   const b=begin(ids,kind,2,9);
   assert.equal(p(b).mana,6);assert.equal(p(b).hp,2);assert.equal(p(b).shield,8);
   assert.deepEqual(b.run.battle.triggers,{stone:1,heart:1,seal:1});
 }
});
test('hourglass draws and adds temporary mana only on round three',()=>{
 const s=begin(['hourglass'],'battle',35,15);
 const t=pass(s);assert.equal(p(t).mana,p(t).maxMana);
 const u=pass(restore(t));
 assert.equal(p(u).mana,p(u).maxMana+2);assert.equal(p(u).hand.length,10);
 assert.equal(pass(u).run.battle.triggers.hourglass,1);
});
test('banner, canopy, horn and furnace only enhance the intended monsters',()=>{
 const a=hand(begin(['banner','canopy','horn','furnace'],'battle',35,10),'M5','M5','M5');
 p(a).hand[0].uid=a.run.deck[0].uid;a.run.deck[0].up=1;
 const t=play(play(restore(play(a))));
 assert.deepEqual(p(t).field.map(m=>[m.atkMod,m.defMod]),[[5,6],[3,2],[0,0]]);
 assert.deepEqual(p(play(hand(begin(['canopy'],'battle',35,9),'M5'))).field.map(m=>m.atkMod),[0]);
});
test('prism and compass pay once, spark hits on card three and can finish combat',()=>{
 let s=hand(begin(['prism','compass','spark']),'M3','GOBLIN','VITAL2','GOBLIN');
 const hp=foe(s).hp;
 s=play(play(s));assert.equal(s.run.battle.triggers.prism,1);assert.equal(foe(s).hp,hp);
 const lethal=restore(s);foe(lethal).hp=3;assert.equal(play(lethal).run.phase,'reward');
 s=play(restore(s));assert.equal(p(s).mana,8);
 assert.equal(foe(s).hp,hp-3);assert.equal(s.run.battle.triggers.compass,1);
 assert.equal(foe(play(s)).hp,hp-3);
 s=hand(pass(s),'GRAPE2','GRAPE2','GRAPE2');
 s=play(play(play(s)));assert.equal(s.run.battle.triggers.spark,2);
});
test('quill only draws on the first spell and ink on the first attune per round',()=>{
 let s=hand(begin(['quill','ink']),'GRAPE2','GRAPE2','STARTER_MANA','STARTER_MANA');
 s=play(s);assert.equal(p(s).hand.length,5);
 s=play(restore(s));assert.equal(p(s).hand.length,4);
 const control=structuredClone(s);control.run.relics=[];
 const shield=p(play(control)).shield;
 s=play(s);assert.equal(p(s).hand.length,4);assert.equal(p(s).shield,shield+3);
 s=play(s);assert.equal(p(s).hand.length,3);assert.equal(s.run.battle.triggers.ink,1);
});
test('reshuffles from extra draws award mana once per round, including after resume',()=>{
 let s=hand(begin(['tide']),'M3','M3');
 for(let i=0;i<2;i++){
   p(s).deck=[];p(s).discard=[{...DB.M5,uid:'draw'+i}];
   s=play(restore(s));assert.equal(p(s).mana,10-i);
 }
 assert.equal(s.run.battle.triggers.tide,1);
});
test('mourning draws on an ally death and can trigger tide',()=>{
 let s=hand(begin(['mourning','tide'],'elite'),'M3');
 s=play(s);p(s).deck=[];p(s).discard=[];p(s).hand=[];
 s.run.battle.round=2; // The enemy guard attacks first, killing the scout.
 s=pass(s);
 assert.equal(p(s).field.length,0);assert.equal(p(s).hand.length,1);
 assert.equal(s.run.battle.triggers.mourning,1);assert.equal(s.run.battle.triggers.tide,1);
});
test('catalyst works on a consumed combat item only',()=>{
 const s=begin(['catalyst']);s.run.items=[{id:'mana',uid:'it'}];
 const t=apply(s,'ITEM',{uid:'it'});assert.equal(p(t).mana,9);assert.equal(p(t).shield,3);
 assert.throws(()=>apply(t,'ITEM',{uid:'it'}));assert.equal(t.run.battle.triggers.catalyst,1);
});
test('spring rewards collection only, voucher discounts only the first reroll',()=>{
 const s=start();s.run.relics=['spring','voucher'];s.run.hp=33;
 const g=apply(s,'MOVE',{id:'1:1'});
 assert.equal(apply(g,'LEAVE_GATHER').run.gold,100);
 const t=apply(g,'GATHER',{colors:['white','red','blue']});
 assert.equal(t.run.hp,35);assert.equal(t.run.gold,106);
 let a=apply(s,'MOVE',{id:'1:3'});a.run.gold=0;
 assert.equal(rerollCost(a.run),0);a=apply(a,'REROLL');
 assert.equal(a.run.gold,0);assert.equal(rerollCost(a.run),10);
 assert.throws(()=>apply(a,'REROLL'),/ゴールド/);
});
test('bounty, moss and ration distinguish fast wins, low HP and a skipped card',()=>{
 for(const [round,hp,bonus,recovery] of [[2,17,15,4],[3,18,0,0]]){
   const s=begin(['bounty','moss','ration'],'battle',hp);
   s.run.battle.round=round;s.run.items=[{id:'bomb',uid:'last'}];foe(s).hp=1;
   const won=apply(s,'ITEM',{uid:'last'});
   assert.equal(won.run.gold,125+bonus);assert.equal(won.run.hp,hp+recovery);
   const skip=apply(restore(won),'REWARD');
   assert.equal(skip.run.hp,hp+recovery+5);assert.equal(skip.run.gold,135+bonus);
   assert.equal(apply(won,'REWARD',{id:won.run.reward.cards[0]}).run.hp,hp+recovery);
 }
});
