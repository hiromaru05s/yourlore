import './allClasses.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {fresh,apply,migrateShops,migrateGatherTiles,gateForecast,routes,encounter,lastRow,rageStarts,price,affordable,stats,intent,chooseBattle} from '../src/engine.mjs';import {STARTER,C,STAGES} from '../src/catalog.mjs';import {playRun} from './simulate.mjs';
const start=(seed='test')=>apply(fresh(),'START',{seed});
const spring=(seed)=>apply(start(seed),'MOVE',{id:'1:1'});
const shop=()=>apply(start(),'MOVE',{id:'1:3'});
function nextShop(s){
 s=apply(s,'LEAVE_SHOP');
 s=apply(s,'MOVE',{id:'2:3'});
 s=apply(s,'GATHER',{colors:['green','blue','red']});
 s=apply(s,'MOVE',{id:'3:2'});
 while(s.run.phase==='battle'){const a=chooseBattle(s);s=apply(s,a.type,a.a);}
 s=apply(s,'REWARD');
 assert.equal(s.run.stage,2);
 return apply(s,'MOVE',{id:'1:1'});
}
const battle=(type='battle')=>{
 const s=start(),n=s.run.map[1].find(x=>x.id==='1:2');
 if(type!=='battle'){n.type=type;n.enemy=type;}
 return apply(s,'MOVE',{id:n.id});
};
test('human starts with exact six cards, 35 HP, 100G and three neutral',()=>{const s=start();assert.deepEqual(s.run.deck.map(c=>c.id),STARTER);assert.equal(s.run.hp,35);assert.equal(s.run.gold,100);assert.equal(s.run.elements.white,3);assert.equal(s.run.shop.length,0);});
test('map is seeded and has connected three-choice progression',()=>{const a=start(),b=start();assert.deepEqual(a.run.map,b.run.map);assert.equal(routes(a.run).length,3);for(let row=0;row<lastRow(a.run);row++)for(const n of a.run.map[row])assert.ok(routes({...a.run,row:n.row,col:n.col}).length>=1);});
test('first merchant sells cards for gold even without elements and relics even without gold',()=>{
 const s=shop(),[arrow,guard,,compass]=s.run.shop;
 assert.equal(arrow.gold,15);assert.equal(guard.gold,15);
 s.run.elements.white=0;
 const bought=apply(s,'BUY',{uid:arrow.uid});
 assert.equal(bought.run.gold,85);assert.deepEqual(bought.run.elements,s.run.elements);
 assert.equal(bought.run.deck.at(-1).id,'arrow');
 assert.throws(()=>apply(s,'BUY',{uid:compass.uid}),/エレメンタル/);
 s.run.gold=0;s.run.elements.white=3;
 assert.throws(()=>apply(s,'BUY',{uid:guard.uid}),/ゴールド/);
 const relic=apply(s,'BUY',{uid:compass.uid});
 assert.deepEqual(relic.run.relics,['compass']);assert.equal(relic.run.gold,0);
 assert.equal(relic.run.elements.white,0);
});
test('permanent discounts only reduce elements, purchase does not tick',()=>{
 let s=shop();
 const [card,,discount,compass,item]=s.run.shop;
 s=apply(s,'BUY',{uid:discount.uid});
 assert.equal(s.run.gold,75);assert.equal(s.run.elements.white,3);
 assert.equal(price(s.run,card).gold,15);assert.equal(price(s.run,compass).elements.white,2);
 s=apply(s,'BUY',{uid:compass.uid});
 assert.equal(s.run.elements.white,1);assert.equal(s.run.permanent.white,1);assert.equal(s.run.turn,1);
 assert.throws(()=>apply(s,'BUY',{uid:item.uid}),/2点/);
 const free=shop();free.run.gold=-20;free.run.permanent.white=3;free.run.elements.white=0;
 assert.ok(affordable(free.run,compass));
 assert.equal(apply(free,'BUY',{uid:compass.uid}).run.gold,-20);
});
test('old mixed offers and reservations migrate without changing the visit or rerolling',()=>{
 const s=shop(),r=s.run;
 r.shop[0].elements={blue:2};r.shop[2].elements={white:2};
 Object.assign(r.shop[3],{gold:40,elements:{white:1,green:1,blue:1}});
 Object.assign(r.shop[4],{kind:'remove',gold:25,elements:{white:1}});
 r.hold=structuredClone(r.shop[3]);r.shop[0].sold=true;
 const before=structuredClone(s);
 migrateShops(s);
 assert.deepEqual(r.shop.map(o=>o.uid),before.run.shop.map(o=>o.uid));
 assert.deepEqual(r.rng,before.run.rng);assert.equal(r.shop[0].sold,true);
 assert.deepEqual(r.shop.map(o=>o.gold),[15,15,25,0,25]);
 assert.deepEqual(r.shop.map(o=>o.elements),[{},{},{},{white:3},{}]);
 assert.deepEqual(r.hold,r.shop[3]);assert.deepEqual(migrateShops(structuredClone(s)),s);
});
test('only one currency per offer, with gradual exceptions in stage five',()=>{
 const rates=[];
 for(const [stage,row] of [[1,1],[2,1],[3,1],[4,3],[5,1],[5,3],[5,6]]){
   let cards=0,relics=0;
   for(let seed=0;seed<300;seed++){
     const s=start('stock-'+seed);
     Object.assign(s.run,{stage,row,phase:'merchant'});
     const visit=apply(s,'REROLL'),r=visit.run;
     assert.ok(r.shop[0].gold>0);
     for(const o of r.shop){
       const colors=Object.keys(o.elements);
       assert.equal(Number(o.gold>0)+colors.length,1);
       if(o.kind==='card'&&!o.gold){
         cards++;assert.equal(colors[0],C[o.id].color);
         r.gold=0;r.elements[colors[0]]=o.elements[colors[0]];
         const next=apply(visit,'BUY',{uid:o.uid}).run;
         assert.equal(next.elements[colors[0]],0);assert.equal(next.gold,0);
         assert.equal(next.deck.at(-1).id,o.id);
       }else if(o.kind==='relic'&&o.gold){
         relics++;r.gold=40;
         const next=apply(visit,'BUY',{uid:o.uid}).run;
         assert.ok(next.relics.includes(o.id));assert.deepEqual(next.elements,r.elements);
         assert.equal(next.gold,o.id==='purse'?3:0);
       }else if(o.kind!=='relic')assert.ok(o.gold>0);
     }
   }
   if(stage<=4)assert.deepEqual([cards,relics],[0,0]);
   else rates.push([cards,relics]);
 }
 assert.ok(rates[0][0]>0);assert.equal(rates[0][1],0);
 for(const i of [0,1])assert.ok(rates[0][i]<rates[1][i]&&rates[1][i]<rates[2][i]);
});
test('an elemental card reservation keeps its price and leaves a gold card available',()=>{
 let s=shop();
 Object.assign(s.run,{stage:5,row:3});
 const held={...s.run.shop[0],gold:0,elements:{blue:2},held:true};
 s.run.shop[0]=held;
 s.run.elements.blue=2;
 for(let i=0;i<3;i++){
   s=apply(s,'REROLL');
   assert.deepEqual(s.run.shop[0],held);
   assert.ok(s.run.shop[1].gold>0);
   assert.deepEqual(migrateShops(structuredClone(s)),s);
 }
 const bought=apply(s,'BUY',{uid:held.uid});
 assert.equal(bought.run.gold,s.run.gold);assert.equal(bought.run.elements.blue,0);
});
test('the merchant does not resell a starting relic or a held relic',()=>{
 const s=fresh();s.profile.relics=['compass'];
 let a=apply(s,'START',{seed:'repeat',relics:['compass']});
 a=apply(a,'MOVE',{id:'1:3'});
 const relic=a.run.shop[3];
 assert.equal(relic.kind,'relic');assert.notEqual(relic.id,'compass');
 a=nextShop(apply(a,'RESERVE',{uid:relic.uid}));
 assert.equal(a.run.shop[0].id,relic.id);
 assert.ok(!['compass',relic.id].includes(a.run.shop[3].id));
});
test('shop operations only work inside an actual merchant encounter',()=>{
 let s=start();
 for(const cmd of ['BUY','RESERVE','REROLL','SELL_ITEM','LEAVE_SHOP'])assert.throws(()=>apply(s,cmd),/商人/);
 s=shop();assert.equal(s.run.phase,'merchant');assert.equal(s.run.shop.length,5);
 assert.throws(()=>apply(s,'GATHER',{colors:['red']}),/採取マス/);
 s=apply(s,'BUY',{uid:s.run.shop[4].uid});
 const it=s.run.items[0];s=apply(s,'SELL_ITEM',{uid:it.uid});assert.equal(s.run.gold,90);
 s=apply(s,'LEAVE_SHOP');assert.equal(s.run.turn,1);assert.equal(s.run.shop.length,0);
 assert.throws(()=>apply(s,'REROLL'),/商人/);
});
test('reserved stock survives gathering, battle and reroll until the next visit',()=>{
 let s=shop();const id=s.run.shop[3].uid;
 s=apply(s,'RESERVE',{uid:id});assert.equal(s.run.gold,80);assert.throws(()=>apply(s,'BUY',{uid:id}),/予約/);
 s=nextShop(s);assert.equal(s.run.shop[0].uid,id);s=apply(s,'REROLL');assert.equal(s.run.shop[0].uid,id);
 const bought=apply(s,'BUY',{uid:id});assert.ok(bought.run.relics.includes('compass'));
 s=apply(s,'LEAVE_SHOP');assert.equal(s.run.hold,null);assert.equal(s.run.shop.length,0);
});
test('reservation debt and final shop restrictions',()=>{
 let s=shop();s.run.gold=10;s=apply(s,'RESERVE',{uid:s.run.shop[0].uid});assert.equal(s.run.gold,-20);
 s=shop();s.run.gold=-2;assert.throws(()=>apply(s,'RESERVE',{uid:s.run.shop[0].uid}),/負債/);
 s=shop();s.run.stage=5;s.run.row=6;assert.throws(()=>apply(s,'RESERVE',{uid:s.run.shop[0].uid}),/商人/);
});
test('purchase prevents reservation and rolls reset per visit',()=>{
 let s=shop();s=apply(s,'BUY',{uid:s.run.shop[4].uid});assert.throws(()=>apply(s,'RESERVE',{uid:s.run.shop[0].uid}),/購入/);
 let a=shop();a=apply(a,'REROLL');assert.equal(a.run.gold,95);a=apply(a,'REROLL');assert.equal(a.run.gold,85);
 a=nextShop(a);assert.equal(a.run.rolls,0);
});
test('old save keeps route, reservation, HP, battle and revision, updates future nodes only',()=>{
 const s=battle(),r=s.run;delete r.visits;delete r.campaign;
 r.map[1][2].type='town';r.map[3]=r.map[2].map(n=>({...n,row:3,id:'3:'+n.col,type:'rest'}));
 for(let i=4;i<=7;i++)r.map[i]=r.map[2].map(n=>({...n,row:i,id:i+':'+n.col}));
 r.map[8]=[{id:'8:2',row:8,col:2,type:'boss',enemy:'boss'}];
 r.shop=[{uid:'prior',reservedUntil:r.turn+1}];const before=structuredClone(s);
 migrateShops(s);assert.equal(r.map[1][2].type,'town');assert.equal(r.map[3][1].type,'merchant');
 assert.equal(r.hold.uid,'prior');assert.equal(r.hp,before.run.hp);assert.deepEqual(r.battle,before.run.battle);
 assert.equal(s.revision,before.revision);
});
test('the spring is a real route choice and cannot be used before entry or after leaving',()=>{
 const collect=s=>apply(s,'GATHER',{colors:['blue','green','red']});
 assert.throws(()=>collect(start()),/採取マス/);
 let s=spring();
 assert.equal(s.run.phase,'gather');assert.equal(s.run.visited.at(-1),'1:1');
 assert.equal(s.run.turn,1);assert.throws(()=>apply(s,'MOVE',{id:'2:0'}));
 s=apply(s,'LEAVE_GATHER');assert.equal(s.run.turn,1);
 assert.throws(()=>collect(s),/採取マス/);
 assert.equal(apply(s,'MOVE',{id:'2:0'}).run.phase,'merchant');
});
test('exactly three distinct colors, once per spring, committed in one turn',()=>{
 const s=spring();
 for(const colors of [[],['green'],['blue','red'],['red','red','blue'],['blue','blue','blue'],['green','blue','bad'],['green','blue','red','white']]){
   assert.throws(()=>apply(s,'GATHER',{colors}),/異なる3色/);
 }
 const colors=['blue','green','white'];
 const next=apply(s,'GATHER',{colors});
 assert.deepEqual(next.run.elements,{white:4,green:1,blue:1,red:0,black:0});
 assert.equal(next.run.turn,2);assert.equal(next.run.totalTurns,2);assert.equal(next.run.phase,'map');
 assert.equal(next.run.blocked,null);assert.equal(routes(next.run).length,3);
 assert.throws(()=>apply(migrateGatherTiles(structuredClone(next)),'GATHER',{colors}),/採取マス/);
 assert.equal(s.run.turn,1);assert.equal(s.run.elements.blue,0);
});
test('must make space for all three, with free discards and no partial grants',()=>{
 let s=spring();s.run.elements.white=12;
 const colors=['green','blue','red'];
 for(let n=0;n<3;n++){
   assert.throws(()=>apply(s,'GATHER',{colors}),/12/);
   s=apply(s,'DISCARD_ELEMENT',{color:'white'});
 }
 assert.equal(s.run.turn,1);
 assert.deepEqual(apply(s,'GATHER',{colors}).run.elements,{white:9,green:1,blue:1,red:1,black:0});
});
test('old saves after gathering resume on the map, unclaimed springs remain open',()=>{
 const s=spring();assert.equal(migrateGatherTiles(s).run.phase,'gather');
 s.run.turn++;s.run.last={type:'gather',colors:['green']};s.run.elements.green=1;
 const migrated=migrateGatherTiles(s);assert.equal(migrated.run.phase,'map');
 assert.equal(migrated.run.turn,2);assert.equal(migrated.run.elements.green,1);
});
test('different springs each allow one harvest and the boss forecast still matches combat',()=>{
 let s=start();
 for(let i=1;i<5;i++){
   s.run.phase='reward';s.run.reward={kind:'boss',cards:[]};s.run.bosses=i;
   s=apply(s,'REWARD');
 }
 const colors=['green','blue','red'];
 s=apply(apply(s,'MOVE',{id:'1:3'}),'GATHER',{colors});
 // Skip the mandatory fight to isolate exploration turns.
 s.run.row=2;s.run.col=4;s.run.turn++;
 s=apply(s,'MOVE',{id:'3:4'});
 const forecast=gateForecast(s.run,1);
 assert.equal(forecast.level,1);
 s=apply(s,'GATHER',{colors});
 assert.deepEqual(gateForecast(s.run),forecast);assert.equal(s.run.elements.green,2);
 const end=lastRow(s.run);
 s.run.turn+=end-1-s.run.row;s.run.row=end-1;
 const boss=apply(s,'MOVE',{id:end+':2'}).run;
 assert.equal(boss.turn,forecast.turn);assert.equal(boss.battle.rage,1);
 assert.equal(boss.battle.enemy.hp,forecast.hp);assert.equal(intent(boss).extra,1);
});
test('old saves only gain unvisited springs, without changing active encounters',()=>{
 const early=start(),expected=structuredClone(early);
 early.run.map[1][0].type='forge';early.run.map[2][3].type='rune';
 early.run.map[2][0].type='battle';
 assert.deepEqual(migrateGatherTiles(early),expected);
 const s=battle(),r=s.run;
 r.map[1][0].type='forge';r.map[2][3].type='rune';
 const prior=structuredClone(s);
 migrateGatherTiles(s);
 assert.equal(r.map[2][3].type,'gather');
 assert.deepEqual(r.map[1],prior.run.map[1]);
 assert.deepEqual(r.battle,prior.run.battle);
 assert.equal(r.turn,prior.run.turn);assert.equal(s.revision,prior.revision);
});
import {DB,STARTERS,publicDeckCollection,ALL_IDS,records,excluded,actingSide,reduce,effAtk} from '../src/lore-rules.mjs';
import {CARDS} from '../src/catalog.mjs';
import {migrateCombat} from '../src/engine.mjs';
const game=s=>s.run.battle.game;
const player=s=>game(s).players[0];
const enemy=s=>game(s).players[1];
const duel=(s,type,args={})=>apply(s,'DUEL',{type,...args});
function hand(s,...ids){
 player(s).hand=ids.map((id,i)=>({...structuredClone(DB[id]||STARTERS[id]),uid:'test-'+i}));
 player(s).maxMana=player(s).mana=10;
 return s;
}
function pass(s){
 s=duel(s,'endTurn');
 for(let i=0;s.run.phase==='battle'&&actingSide(game(s))===1;i++){
   assert.ok(i<40,'enemy did not finish its turn');s=duel(s,'enemy');
 }
 return s;
}
test('boss scaling uses exploration clock only',()=>{
 const s=battle(),t=pass(s);
 assert.equal(t.run.turn,s.run.turn);assert.equal(t.run.battle.round,2);
 assert.equal(t.run.battle.rage,s.run.battle.rage);
});
test('the shared pool excludes purchase dependencies, including random discovery',()=>{
 assert.equal(CARDS.length,333);
 assert.equal(new Set(records.flatMap(c=>c.passives)).size,12);
 assert.equal(new Set(CARDS.map(c=>c.loreId)).size,CARDS.length);
 for(const id of ['ATTUNE_MANAFLOW','DARK_MERCHANT','CASTLE','Q_CASTLE','SLUM','RUNE_GLYPH'])assert.ok(excluded.includes(id));
 for(const id of excluded)assert.ok(!ALL_IDS.includes(id));
 for(const c of CARDS){
   const d=DB[c.loreId]||STARTERS[c.loreId];
   assert.ok(!d.quick&&!excluded.includes(d.id));
   assert.equal(c.cost,d.play??d.cost);assert.equal(c.name,d.nameJa||d.name);
   assert.equal(c.attack,d.atk);assert.equal(c.health,d.def);
 }
});
test('shared reducer and expedition both reject purchases and refresh',()=>{
 const s=battle(),g=game(s);assert.deepEqual(g.market,[]);assert.deepEqual(player(s).supply,[]);
 for(const type of ['buySupply','buyMarket','refresh']){
  assert.throws(()=>duel(s,type));assert.deepEqual(reduce(g,{type,idx:0}).state,g);
 }
 assert.equal(enemy(s).deck.length+enemy(s).hand.length+enemy(s).field.length,0);
 assert.equal(pass(s).run.hp,s.run.hp-intent(s.run).damage);
});
test('elite begins with a guard and a six-card deck, boss opens stronger and only reveals plays',()=>{
 const a=battle('elite'),b=battle('boss');
 assert.equal(enemy(a).hand.length+enemy(a).deck.length,6);
 assert.equal(enemy(a).field.length,1);
 assert.ok(enemy(b).field.length>enemy(a).field.length);
 assert.equal(enemy(b).hand.length+enemy(b).deck.length,10);
 assert.deepEqual(publicDeckCollection(enemy(b)),[]);
 assert.equal(enemy(b).collection,undefined);
 const t=pass(a);assert.ok(enemy(t).field.length>enemy(a).field.length);
 const next=pass(pass(b));
 assert.deepEqual(publicDeckCollection(enemy(next)),['M3','M5']);
 assert.ok(next.run.hp<b.run.hp);
});
test('every obtainable definition resolves its initial play exactly like LORE, including blocked plays',()=>{
 const s=battle();
 for(const c of CARDS){
   hand(s,c.loreId);s.run.battle.colors=[c.color];const action={type:'play',idx:0};
   const expected=reduce(game(s),action).state;
   const t=apply(s,'DUEL',action);
   assert.deepEqual(game(t),expected,c.loreId);
   assert.deepEqual(game(t).market,[]);
 }
});
test('scout draws two, can immediately attack a blocker and costs one mana',()=>{
 let s=hand(battle('elite'),'M3','M3','GOBLIN');
 player(s).deck.push(...player(s).hand.splice(1));
 s=duel(s,'play',{idx:0});assert.equal(player(s).hand.length,2);assert.equal(player(s).mana,9);
 const target=enemy(s).field[0],hp=enemy(s).hp;
 s=duel(s,'attack',{uid:player(s).field[0].uid});assert.equal(game(s).pending.reason,'attack');
 s=duel(s,'chooseTarget',{uid:target.uid});assert.equal(enemy(s).hp,hp);
 assert.equal(enemy(s).field[0].dmg,2);
});
test('berserker grows at turn end and counterattack damages the attacking guard',()=>{
 let s=hand(battle('elite'),'GM5_0');s.run.battle.round=2;s=duel(s,'play',{idx:0});
 assert.equal(effAtk(player(s),player(s).field[0],game(s)),6);
 s=pass(s);assert.equal(effAtk(player(s),player(s).field[0],game(s)),7);
 assert.equal(enemy(s).field.length,0);assert.equal(player(s).field[0].dmg,2);
});
test('turns retain the hand, restore mana, carry HP and do not delete fallen run cards',()=>{
 let s=battle('elite');s.run.battle.round=2;const before=s.run.hp,deck=structuredClone(s.run.deck);
 const scout=player(s).hand.find(c=>c.id==='M3'),other=player(s).hand.find(c=>c.id!=='M3');
 s=duel(s,'play',{idx:player(s).hand.indexOf(scout)});s=pass(s);
 assert.ok(player(s).hand.some(c=>c.uid===other.uid));assert.equal(player(s).mana,player(s).maxMana);
 assert.ok(!player(s).field.some(c=>c.uid===scout.uid));assert.deepEqual(s.run.deck,deck);
 assert.equal(s.run.hp,player(s).hp);assert.ok(s.run.hp<before);
});
test('HP zero ends immediately without free HP reset',()=>{
 const s=battle();s.run.hp=player(s).hp=1;const t=pass(s);
 assert.equal(t.run.reason,'death');assert.equal(t.run.hp,0);
});
test('shared healing applies the printed amount, expedition potion is finite',()=>{
 let s=hand(battle(),'GRAPE2','GRAPE2');s.run.hp=player(s).hp=10;
 s=duel(duel(s,'play',{idx:0}),'play',{idx:0});assert.equal(s.run.hp,20);
 s.run.items=[{id:'potion',uid:'it'}];s=apply(s,'ITEM',{uid:'it'});
 assert.equal(s.run.hp,32);assert.equal(s.run.items.length,0);
 assert.throws(()=>apply(s,'ITEM',{uid:'it'}));
});
test('old combat saves preserve HP, round, cards and enemy damage across migration',()=>{
 const s=battle('elite'),b=s.run.battle;
 delete b.game;delete b.formation;
 Object.assign(b,{deck:s.run.deck.slice(2),hand:s.run.deck.slice(0,2),grave:[],exile:[],field:[],
  mana:2,maxMana:5,round:3,block:4,enemyHp:10,enemyBlock:1,colors:[],spells:0,
  units:[{uid:'a',attack:2,health:3,damage:1}]});
 migrateCombat(s);assert.equal(game(s).turn,5);assert.equal(player(s).mana,2);
 assert.equal(player(s).shield,4);assert.equal(enemy(s).hp,10);
 assert.equal(enemy(s).field[0].dmg,1);assert.deepEqual(player(s).hand.map(c=>c.id),['STARTER_MANA','M3']);
 assert.deepEqual(migrateCombat(structuredClone(s)),s);
});
test('growth is run-local and saved cards return in base state',()=>{let s=apply(apply(spring(),'LEAVE_GATHER'),'MOVE',{id:'2:1'});s.profile.cards.push('arrow');const c=s.run.deck.find(x=>x.id==='berserk');s=apply(s,'EVENT',{uid:c.uid,kind:'cost'});assert.equal(s.run.deck.find(x=>x.uid===c.uid).costDown,1);s=apply(s,'ABANDON');const points=s.profile.points;s=apply(s,'COMMIT_RETURN');s=apply(s,'START',{seed:'second'});assert.equal(s.run.deck.find(x=>x.id==='berserk').costDown,0);assert.equal(s.profile.points,points);});
test('purchased record survives return',()=>{
 let s=shop();s=apply(s,'BUY',{uid:s.run.shop[1].uid});s=apply(s,'LEAVE_SHOP');
 s=apply(s,'ABANDON');s=JSON.parse(JSON.stringify(s));
 s=apply(s,'SELECT_SAVE',{cards:['guard'],relics:[]});s=apply(s,'COMMIT_RETURN');
 assert.ok(s.profile.cards.includes('guard'));
});
test('result is settled once, duplicate claim and invalid save rejected',()=>{let s=battle();s=apply(s,'ABANDON');const n=s.profile.points;assert.throws(()=>apply(s,'ABANDON'));assert.throws(()=>apply(s,'SELECT_SAVE',{cards:['notreal']}));s=apply(s,'COMMIT_RETURN');assert.throws(()=>apply(s,'COMMIT_RETURN'));assert.equal(s.profile.points,n);});
test('loadout caps, required attune and duplicates enforced',()=>{assert.throws(()=>apply(fresh(),'START',{deck:['scout','scout','smith','smith','berserk','berserk']}),/アチューン/);assert.throws(()=>apply(fresh(),'START',{deck:['attune','scout','scout','scout','smith','berserk']}),/同名/);let s=fresh();s.profile.points=20;s=apply(s,'UNLOCK',{id:'slot7'});assert.equal(s.profile.points,5);assert.equal(apply(s,'START',{deck:[...STARTER,'berserk']}).run.deck.length,7);});
test('relic combo triggers from distinct colors once per combat',()=>{
 let s=hand(battle(),'M3','GOBLIN','VITAL2');s.run.relics=['compass'];
 for(let i=0;i<3;i++)s=duel(s,'play',{idx:0});
 assert.equal(s.run.battle.compass,true);assert.equal(s.run.battle.colors.length,3);assert.equal(player(s).mana,7);assert.equal(player(s).shield,6);
});
test('bounded combat terminates even when passing and long fights escalate',()=>{
 let s=battle(),n=0;while(s.run.phase==='battle'&&n++<40)s=pass(s);
 assert.equal(s.run.reason,'death');assert.ok(n<40);
});
test('seeded complete five-stage play reaches result and creates points',()=>{const x=playRun('human-34');assert.equal(x.reason,'clear');assert.equal(x.state.run.bosses,5);assert.equal(x.turns,28);assert.equal(x.state.run.speedPoints,60);assert.ok(x.points>0);assert.ok(x.rounds.length>=6);});
test('discarding surplus tokens is free but cannot create negative balances',()=>{let s=start();s=apply(s,'DISCARD_ELEMENT',{color:'white'});assert.equal(s.run.elements.white,2);assert.equal(s.run.turn,0);assert.throws(()=>apply(s,'DISCARD_ELEMENT',{color:'blue'}));});

function finishBattle(s){
 while(s.run.phase==='battle'){const a=chooseBattle(s);s=apply(s,a.type,a.a);}
 return s;
}
test('spring, forge, gate gives the first victory in three moves with no earlier combat',()=>{
 for(let seed=1;seed<=30;seed++){
   let s=apply(apply(spring(seed),'LEAVE_GATHER'),'MOVE',{id:'2:1'});
   const uid=s.run.deck.find(c=>c.id==='berserk').uid;
   s=apply(s,'EVENT',{uid,kind:'power'});
   assert.equal(s.run.wins,0);
   assert.deepEqual(routes(s.run).map(n=>n.id),['3:2']);
   s=finishBattle(apply(s,'MOVE',{id:'3:2'}));
   assert.equal(s.run.phase,'reward');assert.equal(s.run.turn,3);
   assert.equal(s.run.bosses,1);assert.equal(s.run.speedPoints,12);
   const hp=s.run.hp;
   s=apply(structuredClone(s),'REWARD');
   assert.equal(s.run.hp,Math.min(35,hp+12));assert.equal(s.run.turn,0);
   assert.equal(s.run.deck.find(c=>c.uid===uid).up,1);
   assert.equal(lastRow(s.run),4);assert.equal(s.run.stage,2);
 }
});
test('boss previews include only actual extra gathers; all lanes meet at the gate',()=>{
 let s=start();
 for(const [i,stage] of STAGES.entries()){
   const end=[3,4,5,7,9][i];
   assert.equal(lastRow(s.run),end);
   assert.ok(routes(s.run).some(n=>n.type==='gather'));
   const gate=s.run.map.at(-1)[0];
   assert.equal(rageStarts(s.run),end+[4,4,3,3,2][i]);
   assert.equal(encounter(s.run,gate).hp,[19,27,36,46,58][i]);
   for(const row of s.run.map.slice(0,-1)){
     for(const n of row){
       const ns=routes({...s.run,col:n.col,row:n.row});
       assert.ok(ns.length>=1&&ns.length<=3);
       if(n.row===end-1)assert.deepEqual(ns,[gate]);
     }
   }
   s.run.row=end-1;s.run.col=0;s.run.turn=end-1;
   for(let extra=0;extra<=stage.freeGathers+3;extra++){
     const current=structuredClone(s);current.run.turn+=extra;
     const preview=encounter(current.run,gate);
     const b=apply(current,'MOVE',{id:gate.id}).run.battle;
     assert.equal(b.enemy.hp,preview.hp);assert.equal(preview.name,b.enemy.name);
     assert.equal(b.rage,Math.ceil(Math.max(0,extra-stage.freeGathers)/2));
   }
   // Jump to the reward to isolate the stage transition from combat strategy.
   s.run.phase='reward';s.run.reward={kind:'boss',cards:[]};s.run.bosses=i+1;
   s=apply(s,'REWARD');
   assert.equal(s.run.phase,i===4?'result':'map');
 }
});
test('existing eight-step save keeps its original gate and transitions to the next chapter',()=>{
 const old=start();const r=old.run;delete r.campaign;
 const gate={row:8,col:2,type:'boss',enemy:'boss',id:'8:2'};
 r.map.length=9;r.map[8]=[gate];r.row=7;r.turn=7;r.visitedTotal=7;r.totalTurns=7;
 assert.equal(encounter(r,gate).hp,40);
 r.stage=2;r.bosses=1;
 assert.equal(encounter(r,gate).hp,52);assert.equal(rageStarts(r),12);
 const saved=apply(old,'MOVE',{id:'8:2'});
 saved.run.phase='reward';saved.run.bosses=2;saved.run.reward={kind:'boss',cards:[]};
 const next=apply(saved,'REWARD');
 assert.equal(next.run.stage,3);assert.equal(lastRow(next.run),5);assert.equal(next.run.visitedTotal,8);
 assert.equal(next.run.bosses,2);assert.equal(next.run.phase,'map');
});
test('explicit restart keeps unlocks and settles once, without committing on invalid loadout',()=>{
 let s=shop();
 s=apply(s,'BUY',{uid:s.run.shop[1].uid});
 s.profile.points=50;s.profile.unlocks=['slot7'];
 const before=structuredClone(s);
 assert.throws(()=>apply(s,'START'),/進行中/);
 assert.throws(()=>apply(s,'START',{replace:true,deck:[]}),/編成/);
 assert.deepEqual(s,before);
 const freshRun=apply(s,'START',{replace:true});
 assert.equal(freshRun.revision,s.revision+1);
 assert.equal(freshRun.profile.runs,1);assert.equal(freshRun.profile.lastResult.reason,'retreat');
 assert.deepEqual(freshRun.profile.unlocks,['slot7']);
 assert.ok(freshRun.profile.points>=50);assert.ok(!freshRun.profile.cards.includes('guard'));
 assert.equal(lastRow(freshRun.run),3);assert.equal(freshRun.run.row,0);
 assert.equal(freshRun.run.gold,100);assert.equal(freshRun.run.visits,0);
 const result=apply(apply(s,'ABANDON'),'SELECT_SAVE',{cards:['guard']});
 const next=apply(result,'START',{replace:true});
 assert.ok(next.profile.cards.includes('guard'));
 assert.equal(next.profile.runs,1);assert.equal(next.profile.points,result.profile.points);
});

test('race bonuses, resources and starting cards survive a save without unlocking other decks',()=>{
 const starts=[
   ['human',35,100,'white',3,'scout'],
   ['elf',32,85,'green',5,'elf'],
   ['mage',27,100,'blue',6,'scout'],
   ['goblin',29,155,'red',2,'goblin'],
   ['demon',44,60,'black',2,'echo']
 ];
 for(const [origin,hp,gold,color,n,first] of starts){
   const s=JSON.parse(JSON.stringify(apply(fresh(),'START',{seed:'test',origin})));
   const r=s.run;
   assert.deepEqual([r.origin,r.hp,r.maxHp,r.gold,r.elements[color],r.deck[1].id],[origin,hp,hp,gold,n,first]);
   assert.equal(Object.values(r.elements).reduce((a,b)=>a+b),n);
   assert.deepEqual(s.profile.cards,fresh().profile.cards);
   let b=apply(s,'MOVE',{id:'1:2'});
   if(origin==='goblin'){
     b=duel(hand(b,'GOBLIN'),'play',{idx:0});
     assert.equal(player(b).field[0].atkMod,2);
   }else{
     hand(b,'GRAPE2','GRAPE2');
     player(b).hp=b.run.hp=10;
     b=duel(b,'play',{idx:0});
     b=duel(b,'play',{idx:0});
     assert.equal(player(b).shield,origin==='human'?2:origin==='demon'?5:0);
     assert.equal(player(b).hp,origin==='elf'?23:20);
     assert.equal(player(b).mana,origin==='mage'?7:6);
   }
 }
 const elf=apply(fresh(),'START',{origin:'elf'});
 assert.throws(()=>apply(elf,'START',{origin:'demon',replace:true,deck:elf.profile.lastLoadout}),/未解禁/);
 assert.throws(()=>apply(fresh(),'START',{origin:'unknown'}),/種族/);
 assert.throws(()=>apply(fresh(),'START',{difficulty:'unknown'}),/難易度/);
});

test('difficulty leaves enemy HP unchanged and scales final points once, including a restart and a legacy journey',()=>{
 const base=start(),node=base.run.map[1].find(n=>n.id==='1:2');
 for(const [difficulty,percent] of [['easy',100],['normal',150],['hard',200],[undefined,100]]){
   const s=apply(fresh(),'START',{seed:'test',difficulty});
   if(!difficulty){delete s.run.origin;delete s.run.difficulty}
   assert.equal(gateForecast(s.run).hp,gateForecast(base.run).hp);
   assert.equal(encounter(s.run,node).hp,encounter(base.run,node).hp);
   s.run.wins=1;
   const expected=Math.floor(5*percent/100);
   const end=apply(s,'ABANDON');
   assert.deepEqual([end.run.result.basePoints,end.run.result.percent,end.run.result.points],[5,percent,expected]);
   assert.equal(apply(end,'COMMIT_RETURN').profile.total,expected);
   assert.equal(apply(end,'START',{replace:true}).profile.points,expected);
   assert.equal(apply(s,'START',{replace:true,difficulty:'easy'}).profile.points,expected);
   const fight=apply(s,'MOVE',{id:node.id});
   assert.equal(fight.run.battle.enemy.hp,encounter(base.run,node).hp);
   const loss=duel(fight,'surrender');
   assert.equal(loss.run.reason,'death');
   assert.equal(loss.profile.points,expected);
 }
});
