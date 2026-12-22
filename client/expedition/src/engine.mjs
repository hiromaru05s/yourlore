import {classSkills,learned} from './skills.mjs';
import {setupCombat,migrateOpponent,intent,stepCombat,autoAction} from './combat.mjs';
export {intent};
import {C,CARDS,COLORS,R,RELICS,STARTER,ITEMS,ENEMIES,STAGES,UNLOCKS,raceFor,playableRun,difficultyFor,availableCards} from './catalog.mjs';
export {C,R};export const clone=x=>structuredClone(x);
const need=(x,m)=>{if(!x)throw Error(m);}, sum=a=>a.reduce((x,y)=>x+y,0), zeros=()=>Object.fromEntries(COLORS.map(k=>[k,0]));
function hash(s){let v=2166136261;for(const c of String(s)){v^=c.charCodeAt(0);v=Math.imul(v,16777619);}return v>>>0||1;}
function rng(r,stream='world'){let x=r.rng[stream];x^=x<<13;x^=x>>>17;x^=x<<5;r.rng[stream]=x>>>0;return(x>>>0)/4294967296;}
const pick=(r,a,k)=>a[Math.floor(rng(r,k)*a.length)];function shuffle(r,a,k='battle'){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng(r,k)*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const uid=r=>'c'+(++r.seq);
export function card(r,id){return {uid:uid(r),id,up:0,atk:0,hp:0,value:0,costDown:0,ward:false};}
export function stats(c){const d=C[c.id];return {cost:Math.max(0,d.cost-c.costDown-(c.tempCost||0)),attack:(d.attack||0)+c.atk+(c.bonusAtk||0)+(c.turnAtk||0),health:(d.health||0)+c.hp+(c.bonusHp||0)-(c.damage||0),value:(d.value||0)+c.value};}
export function textFor(c){const d=C[c.id],v=stats(c);let t=d.text;if(c.value)t+=' 強化値 ＋'+c.value+'。';return t+(c.costDown?' 使用コスト−1。':'')+(c.ward?' 使用時：防壁+3。':'')+(c.atk||c.hp?` 強化：攻撃+${c.atk}／体力+${c.hp}。`:'');}
export function fresh(){return {version:1,revision:0,profile:{points:0,total:0,runs:0,best:0,unlocks:[],cards:[...new Set(STARTER)],relics:[],lastLoadout:STARTER,lastRelics:[]},run:null};}
// Before per-class unlocks, a purchased slot covered every class. Keep that entitlement.
export function hasUnlock(p,origin,id){return p.unlocks.includes(id)||p.unlocks.includes(origin+'-'+id);}
export function caps(p,origin=raceFor(p.lastOrigin)?.id??'human'){
 const has=id=>hasUnlock(p,origin,id);
 return {slots:6+UNLOCKS.filter(u=>u.id.startsWith('slot')&&has(u.id)).length,save:has('save2')?2:1,relic:has('relic2')?2:1};
}
// Change only unreached rows of old maps. Preserve the current encounter and the route already taken.
function placeMerchants(rows,after=0){
 for(const row of rows) for(const n of row){
  if(n.row<=after)continue;
  if((n.row===1&&n.col===3)||([3,6].includes(n.row)&&n.col%2===1)){
   n.type='merchant';delete n.enemy;
  }else if(n.row===3&&n.col===2){n.type='town';delete n.enemy;}
 }
 return rows;
}
export function migrateShops(state){
 const r=state.run;
 if(!r||['closed','result'].includes(r.phase))return state;
 // Convert mixed prices in place. A visit or reservation must never be rerolled on load.
 for(const o of [...(r.shop||[]),r.hold]){
   if(!o?.gold||!Object.values(o.elements||{}).some(n=>n>0))continue;
   if(o.kind==='relic'){
     o.gold=0;
     o.elements={[R[o.id].color]:3};
   }else o.elements={};
 }
 if(r.visits!=null)return state;
 const old=r.shop?.find(o=>!o.sold&&o.reservedUntil>=r.turn);
 r.hold=old?{...old}:null;
 if(r.hold)delete r.hold.reservedUntil;
 r.shop=[];r.visits=0;r.buys=0;r.rolls=0;r.reservedThisTurn=false;
 placeMerchants(r.map,r.row);
 return state;
}
// Previously saved eight-row maps retain their original balance until the next gate.
export function region(r) {
  const stage=STAGES[r.stage-1];
  if (r.campaign || r.map?.length!==9) return stage;
  const second=r.stage===2;
  return {...stage, title:second?'蒼銀の封鎖門':stage.title,freeGathers:3,
    hpBonus:second?12:0,unitBonus:r.stage-1,
    boss:{...ENEMIES.boss,name:second?'記録を閉ざす者':'街道の審判官',hp:second?52:40}};
}
export const lastRow=r=>r.map.length-1;
export const laterShop=r=>r.stage<STAGES.length||r.map.some(row=>row.some(n=>n.row>r.row&&n.type==='merchant'));
function makeMap(r){
  const stage=STAGES[r.stage-1];
  const rows=[[{id:'0:2',row:0,col:2,type:'start'}]];
  for(const types of stage.rows){
    const row=rows.length;
    rows.push(types.map((slot,i)=>{
      const col=i+(5-types.length)/2;
      const type=slot==='wild'?pick(r,stage.events):slot;
      const n={id:row+':'+col,row,col,type};
      if(type==='battle')n.enemy=pick(r,stage.foes);
      if(type==='elite')n.enemy='elite';
      return n;
    }));
  }
  const row=rows.length;
  rows.push([{id:row+':2',row,col:2,type:'boss',enemy:'boss'}]);
  return rows;
}
// Keep the current encounter, visited tiles, existing merchants and seeded rewards intact.
export function migrateGatherTiles(state){
  const r=state.run;
  // Older saves stayed in the spring after collecting. Do not grant another harvest.
  if(r?.phase==='gather' && r.last?.type==='gather' && r.turn>r.row)r.phase='map';
  if(!r || ['closed','result'].includes(r.phase) || r.map.some(row=>row.some(n=>n.type==='gather')))return state;
  // At the first fork the new shop and forge must be reachable from the spring.
  // The first region is fixed, so rebuilding it needn't advance the saved RNG.
  if(r.stage===1 && r.row===0 && lastRow(r)===3){
    r.map=makeMap({...r,rng:{...r.rng}});
    return state;
  }
  const rows=STAGES[r.stage-1].rows;
  for(const row of r.map.slice(r.row+1,-1)){
    for(const n of row){
      const slots=rows[n.row-1];
      if(slots && slots[n.col-(5-slots.length)/2]==='gather' && n.type!=='merchant'){
        n.type='gather';
        delete n.enemy;
      }
    }
  }
  return state;
}
export const connected=(a,b)=>b.type==='boss'||Math.abs(b.col-a.col)<=1;
export function routes(r,ignoreBlocked=false){
  return (r.map[r.row+1]||[]).filter(n=>connected(r,n)&&(ignoreBlocked||n.id!==r.blocked));
}
export const rageStarts=r=>lastRow(r)+region(r).freeGathers+1;
export function rage(r,turn=r.turn+1){return Math.max(0,1+Math.floor((turn-rageStarts(r))/2));}
export function gateForecast(r,extra=0){
  const turn=r.turn+lastRow(r)-r.row+extra;
  const level=rage(r,turn);
  return {turn,level,hp:region(r).boss.hp+5*level,untilNext:rageStarts(r)+level*2-turn};
}
// A preview assumes direct travel from the current tile. On entering combat the
// remaining distance is zero, so the same function gives the committed stats.
export function encounter(r,n){
  const stage=region(r);
  if(n.type==='boss')return {...stage.boss,hp:gateForecast(r).hp};
  const foe=ENEMIES[n.enemy];
  return foe && {...foe,hp:foe.hp+stage.hpBonus};
}
export function price(r,o){const elemental={};for(const c of COLORS)elemental[c]=Math.max(0,(o.elements[c]||0)-r.permanent[c]);return {gold:o.gold,elements:elemental};}
function purchaseProblem(r,o){
 if(!o||o.sold)return '商品がありません';
 if(o.kind==='relic'&&r.relics.includes(o.id))return '入手済みのレリックです';
 if(o.kind==='remove'&&r.deck.length<=6)return 'デッキは6枚以上必要です';
 if(o.kind==='item'&&r.items.length>=2)return '道具は2つまでです。先に使うか売却してください';
 if(o.kind==='permanent'&&r.permanent[o.id]>=4)return '同色の永続は4個までです';
 const p=price(r,o);
 if(p.gold>0&&r.gold<p.gold)return '購入に必要なゴールドが足りません';
 if(COLORS.some(c=>r.elements[c]<p.elements[c]))return '購入に必要なエレメンタルが足りません';
 return null;
}
export const affordable=(r,o)=>!purchaseProblem(r,o);
// Keep the save format, but construct each offer from exactly one currency.
function offer(r,kind,id,cost){
 const payment=typeof cost==='number'?{gold:cost,elements:{}}:{gold:0,elements:cost};
 return {uid:'o'+(++r.seq),kind,id,...payment,sold:false};
}
function rollCard(r,elemental=false){
 const pool=CARDS.filter(c=>c.id!=='attune'&&(c.tier===1||r.stage>=2||r.row>=4));
 const c=pick(r,pool,'shop');
 return offer(r,'card',c.id,elemental?{[c.color]:c.tier===2?3:2}:c.tier===2?30:15);
}
function refresh(r,first=false,reroll=false){
 const reserved=reroll?r.shop.find(o=>o.held&&!o.sold):r.hold;
 // Stage 5 has merchants on rows 1, 3 and 6. Only the second card can switch.
 const late=r.stage>=5;
 const cardChance=r.row>=6 ? 0.50 : r.row>=3 ? 0.35 : 0.20;
 const relicChance=r.row>=6 ? 0.20 : r.row>=3 ? 0.10 : 0;
 const alternateCard=late&&(!reserved||reserved.kind==='card'&&reserved.gold>0)&&rng(r,'shop')<cardChance;
 const firstCard=reserved?{...reserved,held:true}:first?offer(r,'card','arrow',15):rollCard(r);
 const secondCard=first?offer(r,'card','guard',15):rollCard(r,alternateCard);
 const colors=COLORS.filter(c=>r.permanent[c]<4);
 const color=first?'white':pick(r,colors,'shop');
 const discount=color?offer(r,'permanent',color,25):rollCard(r);
 const available=RELICS.filter(x=>!r.relics.includes(x.id)&&!(reserved?.kind==='relic'&&reserved.id===x.id));
 const relic=first&&available.includes(R.compass)?R.compass:pick(r,available,'shop');
 const goldRelic=late&&reserved?.kind!=='relic'&&rng(r,'shop')<relicChance;
 const special=relic?offer(r,'relic',relic.id,goldRelic?40:{[relic.color]:3}):rollCard(r);
 const service=first?offer(r,'item','potion',15):pick(r,['item','remove'],'shop')==='remove'
   ?offer(r,'remove','remove',25+10*r.removed)
   :offer(r,'item',pick(r,Object.keys(ITEMS),'shop'),15);
 r.shop=[firstCard,secondCard,discount,special,service];
 if(!reroll){r.buys=0;r.rolls=0;r.reservedThisTurn=false;}
}
function tick(r){r.turn++;r.totalTurns++;}
export const rerollCost=r=>r.rolls===0&&r.relics.includes('voucher')?0:5*2**r.rolls;
function enterMerchant(r){
 r.phase='merchant';
 r.visits++;
 refresh(r,r.visits===1&&r.stage===1);
 r.hold=null;
}

function addElements(r,color,n){const gain=Math.min(n,12-sum(Object.values(r.elements)));r.elements[color]+=Math.max(0,gain);}
function addRelic(r,id){if(r.relics.includes(id)){r.gold+=20;return;}r.relics.push(id);}
function heal(r,n){r.hp=Math.min(r.maxHp,r.hp+n);}
function setupStage(r){r.campaign=STAGES.length;r.map=makeMap(r);r.row=0;r.col=2;r.turn=0;r.blocked=null;r.visited=['0:2'];r.phase='map';r.shop=[];r.buys=0;r.rolls=0;r.reservedThisTurn=false;}
function battle(r,node,legacy){
 const enemy=legacy?.enemy||clone(encounter(r,node)),kind=legacy?.kind||node.type;
 const elite=kind!=='battle',bonus=region(r).unitBonus;
 r.battle={kind,enemy,round:legacy?.round||1,rage:legacy?.rage??(kind==='boss'?rage(r,r.turn):0),
   guardAttack:(elite?2:1)+bonus,guardHealth:3+bonus};
 setupCombat(r,legacy?null:shuffle(r,r.deck),legacy);
 r.phase='battle';
}
export function migrateCombat(s){
 const r=s.run;
 if(r?.phase==='battle'){
   const b=r.battle;
   if(b.formation!==2){
     const foe=Object.values(ENEMIES).find(e=>e.name===b.enemy.name||(e.art===b.enemy.art&&b.kind==='battle'));
     const updated=b.kind==='boss'?region(r).boss:foe;
     if(updated)Object.assign(b.enemy,{art:updated.art,pattern:clone(updated.pattern),units:updated.units});
     if(!b.game)battle(r,null,b);
     else migrateOpponent(r);
   }
 }
 return s;
}
function die(s){const r=s.run;settle(s,'death');r.hp=0;}
function settle(s,reason){const r=s.run;if(r.settled)return;r.settled=true;r.reason=reason;r.phase='result';const basePoints=Math.max(0,r.wins*5+r.elites*7+r.bosses*20+Math.floor(r.visitedTotal/3)+r.developed*2+(reason==='clear'?20:0)+(r.speedPoints??r.bosses*12));
 // Legacy journeys keep their original payout. Round once, after all rewards.
 const percent=difficultyFor(r.difficulty)?.points??100;
 const points=Math.floor(basePoints*percent/100);
 s.profile.points+=points;s.profile.total+=points;s.profile.runs++;s.profile.best=Math.max(s.profile.best,r.bosses);r.result={points,basePoints,percent,turns:r.totalTurns,wins:r.wins,bosses:r.bosses,reason};r.selection=[];r.relicSelection=[];}
function check(s){const r=s.run,b=r.battle;if(!b.game.over)return false;if(b.game.winner!==0){die(s);return true;}if(b.game.winner===0){r.wins++;if(b.kind==='elite')r.elites++;if(b.kind==='boss'){
  r.stageSpeed=Math.max(0,12-2*(r.turn-lastRow(r)));
  r.speedPoints=(r.speedPoints??r.bosses*12)+r.stageSpeed;
  r.bosses++;
}
const bonusGold=r.relics.includes('bounty')&&b.round<=2?15:0;
const recovery=r.relics.includes('moss')&&r.hp*2<=r.maxHp?4:0;
r.gold+=(b.kind==='boss'?70:b.kind==='elite'?50:25)+bonusGold;
heal(r,recovery);
const k=pick(r,COLORS,'loot');if(b.kind==='elite')r.permanent[k]=Math.min(4,r.permanent[k]+1);else addElements(r,k,2);r.reward={bonusGold,recovery,cards:shuffle(r,CARDS.filter(c=>c.id!=='attune'&&(b.kind!=='battle'||c.tier===1)).map(c=>c.id),'loot').slice(0,3),kind:b.kind,element:k};r.phase='reward';return true;}return false;}
export function duelStep(before,action){
 const next=clone(before),r=next.run;
 need(r?.phase==='battle','戦闘中ではありません');
 need(playableRun(r),'このクラスはロック中です');
 const result=stepCombat(r,action);
 check(next);next.revision++;
 return {next,result};
}
function resolveEvent(r,n){r.event={type:n.type,node:n,roll:null};r.phase='event';if(n.type==='observe')r.event.options=shuffle(r,CARDS.filter(c=>c.id!=='attune').map(c=>c.id),'loot').slice(0,3);if(n.type==='treasure')r.event.options=shuffle(r,RELICS.filter(x=>!r.relics.includes(x.id)).map(x=>x.id),'loot').slice(0,2);if(n.type==='town')r.event.town=pick(r,['festival','caravan','alliance']);}
function upgrade(r,id,kind){const c=r.deck.find(x=>x.uid===id);need(c,'カードがありません');need(c.up<2,'この周回での強化は2回までです');const d=C[c.id];if(kind==='cost'){need(!c.costDown&&stats(c).cost>0,'これ以上軽量化できません');c.costDown++;}else if(kind==='ward'){need(!c.ward,'護符は付与済みです');c.ward=true;}else{need(d.polishable,'このカードは研磨できません');if(d.kind==='monster'){c.atk+=2;c.hp++;}else c.value+=2;}c.up++;r.developed++;r.last={type:'upgrade',card:clone(c)};}
function commitReturn(s){
 const r=s.run,p=s.profile;
 need(r?.phase==='result','帰還の準備がありません');
 p.recentCards=[];p.recentRelics=[];
 if(r.visitedTotal||r.developed){
   p.recentCards=[...r.selection];p.recentRelics=[...r.relicSelection];
   p.cards=[...new Set([...p.cards,...r.selection])];p.relics=[...new Set([...p.relics,...r.relicSelection])];}
 p.lastResult=r.result;r.phase='closed';
}
export function apply(before,type,a={}){
 if(before.run && before.run.phase!=='closed' && type!=='START' && type!=='UNLOCK')
   need(playableRun(before.run),'このクラスはロック中です');
 if(type==='DUEL')return duelStep(before,a).next;
 if(type==='ITEM'&&before.run?.phase==='battle')return duelStep(before,{type:'item',uid:a.uid}).next;
 const s=clone(before),p=s.profile;let r=s.run;const onMap=()=>need(r?.phase==='map','探索画面で行ってください');const inShop=()=>need(r?.phase==='merchant','商人マスで行ってください');switch(type){
 case'START':{
 // Return and start share a single revision. A failed start cannot erase a saved journey.
 if(a.replace===true && r && r.phase!=='closed'){
   if(r.phase!=='result')settle(s,r.phase==='reward'&&r.bosses===STAGES.length?'clear':'retreat');
   commitReturn(s);
 }
 need(!r||r.phase==='closed','進行中の旅があります');
 const race=raceFor(a.origin??'human'),difficulty=difficultyFor(a.difficulty??'normal');
 need(race&&difficulty,'種族と難易度を選んでください');
 const deck=a.deck??race.deck,cap=caps(p,race.id),owned=availableCards(p,race.id);
 need(deck.length>=6&&deck.length<=cap.slots,'編成は6〜'+cap.slots+'枚です');
 need(deck.filter(x=>x==='attune').length===1,'アチューンは必ず1枚です');
 need(deck.every(x=>owned.includes(x)),'未解禁のカードです');
 need(deck.every(x=>deck.filter(y=>y===x).length<=(x==='attune'?1:2)),'同名は2枚までです');
 const relics=a.relics||[];
 need(relics.length<=cap.relic&&new Set(relics).size===relics.length&&relics.every(x=>p.relics.includes(x)),'開始レリックを確認してください');
 const seed=String(a.seed||Date.now());
 r={seed,seq:0,rng:Object.fromEntries(['world','shop','battle','loot'].map(k=>[k,hash(seed+k)])),
   phase:'map',stage:1,row:0,col:2,turn:0,totalTurns:0,visitedTotal:0,wins:0,elites:0,bosses:0,
   origin:race.id,learnedSkills:classSkills(race.id).filter(s=>learned(p,race.id,s)).map(s=>s.id),difficulty:difficulty.id,gold:race.gold,hp:race.hp,maxHp:race.hp,
   elements:zeros(),permanent:zeros(),deck:[],items:[],relics:[...relics],runeXP:0,runeLevel:0,
   removed:0,developed:0,visits:0,hold:null,blocked:null,settled:false,log:[]};
 r.elements[race.color]=race.amount;
 r.deck=deck.map(id=>card(r,id));s.run=r;setupStage(r);
 p.lastOrigin=r.origin;p.lastDifficulty=r.difficulty;p.lastLoadout=[...deck];p.lastRelics=[...relics];
 break;
 }
 case'LEAVE_GATHER':
  need(r?.phase==='gather','採取マスで行ってください');
  r.phase='map';break;
 case'GATHER':{
  need(r?.phase==='gather','採取マスで行ってください');
  const cs=a.colors;
  need(Array.isArray(cs)&&cs.length===3&&new Set(cs).size===3&&cs.every(c=>COLORS.includes(c)),'異なる3色を選んでください');
  need(sum(Object.values(r.elements))+cs.length<=12,'エレメンタルは12個までです');
  cs.forEach(c=>r.elements[c]++);
  if(r.relics.includes('spring')){heal(r,4);r.gold+=6;}
  tick(r);
  r.last={type:'gather',colors:[...cs]};
  r.phase='map';
  break;
 }
 case'DISCARD_ELEMENT':{need(['map','gather'].includes(r?.phase),'探索中に整理できます');need(COLORS.includes(a.color)&&r.elements[a.color]>0,'所持している色を選んでください');r.elements[a.color]--;break;}
 case'MOVE':{onMap();const n=routes(r).find(n=>n.id===a.id);need(n,'その道には進めません');r.blocked=null;r.row=n.row;r.col=n.col;r.visited.push(n.id);r.visitedTotal++;tick(r);if(n.type==='gather'){r.phase='gather';r.last=null;}else if(n.type==='merchant')enterMerchant(r);else if(['battle','elite','boss'].includes(n.type))battle(r,n);else resolveEvent(r,n);break;}
 case'LEAVE_SHOP':{
  inShop();
  r.shop=[];r.phase='map';r.reservedThisTurn=false;
  break;
 }
 case'REROLL':{inShop();const cost=rerollCost(r);need(Number.isSafeInteger(cost)&&(!cost||r.gold>=cost),'リロールのゴールドが足りません');r.gold-=cost;r.rolls++;refresh(r,false,true);break;}
 case'RESERVE':{inShop();need(laterShop(r),'この先に商人はいません');const o=r.shop.find(x=>x.uid===a.uid);need(o&&!o.sold,'商品がありません');need(r.gold>=0,'負債中は予約できません');need(!r.buys&&!r.reservedThisTurn,'購入後や予約後に追加予約はできません');need(!r.shop.some(x=>x.held&&!x.sold),'すでに予約した商品があります');r.gold-=r.gold>=20?20:30;o.held=true;r.hold={...o};r.reservedThisTurn=true;break;}
 case'BUY':{
  inShop();
  const o=r.shop.find(x=>x.uid===a.uid);
  need(!r.reservedThisTurn,'予約した訪問では購入できません');
  need(r.buys<2,'購入は1回の訪問で2点までです');
  const problem=purchaseProblem(r,o);
  need(!problem,problem);
  if(o.kind==='remove')need(r.deck.some(c=>c.uid===a.card&&c.id!=='attune'),'除去するカードを選んでください');
  const cost=price(r,o);
  r.gold-=cost.gold;
  COLORS.forEach(c=>r.elements[c]-=cost.elements[c]);
  r.buys++;o.sold=true;
  if(o.kind==='card')r.deck.push(card(r,o.id));
  if(o.kind==='permanent')r.permanent[o.id]++;
  if(o.kind==='relic')addRelic(r,o.id);
  if(o.kind==='item')r.items.push({uid:uid(r),id:o.id});
  if(o.kind==='remove'){r.deck=r.deck.filter(c=>c.uid!==a.card);r.removed++;}
  if(r.relics.includes('purse'))r.gold+=3;
  r.last={type:'buy',kind:o.kind,id:o.id};
  break;
 }
 case'SELL_ITEM':inShop();need(r.items.some(x=>x.uid===a.uid),'道具がありません');r.items=r.items.filter(x=>x.uid!==a.uid);r.gold+=5;break;
 case'ITEM':{
  need(['map','merchant'].includes(r?.phase),'今は使えません');
  const it=r.items.find(x=>x.uid===a.uid);need(it,'道具がありません');
  need(it.id==='potion','戦闘中に使ってください');need(r.hp<r.maxHp,'HPは満タンです');
  heal(r,12);r.items=r.items.filter(x=>x!==it);break;
 }
 case'EVENT':{need(r?.phase==='event','イベント中ではありません');const e=r.event;switch(e.type){case'rest':heal(r,15);break;case'heal':if(a.choice!=='skip'){need(r.gold>=30,'30G必要です');r.gold-=30;heal(r,50);}break;case'forge':if(a.choice!=='skip')upgrade(r,a.uid,a.kind);break;case'observe':need(e.options.includes(a.id),'記録を選んでください');r.deck.push(card(r,a.id));break;case'rune':{const xp=rng(r,'loot')<.25?3:2;r.runeXP+=xp;let gain=0;while(r.runeXP>=(r.runeLevel+1)*4&&r.runeLevel<3){r.runeXP-=(r.runeLevel+1)*4;r.runeLevel++;gain++;}r.notice=`研究経験+${xp}${gain?'／最大マナ+'+gain:''}`;break;}case'treasure':if(e.options.length){need(e.options.includes(a.id),'レリックを選んでください');addRelic(r,a.id);}else r.gold+=25;break;case'casino':if(a.choice!=='skip'){need(r.gold>=10,'参加には10G必要です');r.gold-=10;const roll=1+Math.floor(rng(r,'loot')*6);const gain=[0,0,10,20,30,50][roll-1];r.gold+=gain;r.notice=`出目${roll}：${gain}Gを獲得（参加費10G）`;}break;case'town':if(a.choice==='rest')heal(r,8);else if(a.choice==='work')r.gold+=25;else if(a.choice==='trade'){need(r.gold>=20,'20G必要です');need(COLORS.includes(a.color)&&r.permanent[a.color]<4,'永続を得る色を選んでください');r.gold-=20;r.permanent[a.color]++;}else if(a.choice==='ally'){need(r.gold>=15,'15G必要です');need(['goblin','elf','mage'].includes(a.id),'仲間を選んでください');r.gold-=15;r.deck.push(card(r,a.id));}else need(false,'選択してください');break;}r.phase='map';break;}
 case'REWARD':{need(r?.phase==='reward','報酬選択ではありません');if(a.id){need(r.reward.cards.includes(a.id),'報酬候補を選んでください');r.deck.push(card(r,a.id));}else {r.gold+=10;if(r.relics.includes('ration'))heal(r,5);}if(r.reward.kind==='boss'){if(r.stage===STAGES.length)settle(s,'clear');
 else {
   // A pre-update save can be waiting on the old boss reward screen.
   r.speedPoints??=Math.max(0,r.bosses*12-2*(r.totalTurns-r.visitedTotal));
   r.stage++;heal(r,12);setupStage(r);r.notice=null;
 }}else r.phase='map';break;}
 case'ABANDON':need(r&&!['closed','result'].includes(r.phase),'旅の途中ではありません');settle(s,'retreat');break;
 case'SELECT_SAVE':{need(r?.phase==='result','帰還時に選んでください');const ids=a.cards||[],rs=a.relics||[];need(ids.length<=caps(p,r.origin).save&&new Set(ids).size===ids.length,'持ち帰り枠を超えています');need(ids.every(id=>r.deck.some(c=>c.id===id)&&!availableCards(p,r.origin).includes(id)),'未登録の記録を選んでください');need(rs.length<=1&&rs.every(id=>r.relics.includes(id)&&!p.relics.includes(id)),'レリックは1つ選んでください');r.selection=ids;r.relicSelection=rs;break;}
 case'COMMIT_RETURN':commitReturn(s);break;
 case'UNLOCK':{
   need(!playableRun(r)||r.phase==='closed','帰還後に解禁できます');
   const origin=a.origin??'human';
   need(raceFor(origin),'クラスを選んでください');
   const u=UNLOCKS.find(x=>x.id===a.id)??classSkills(origin).find(x=>x.id===a.id);
   need(u&&u.price>0&&!hasUnlock(p,origin,u.id)&&(!u.requires||hasUnlock(p,origin,u.requires)),'解禁条件を満たしていません');
   need(p.points>=u.price,'ポイントが足りません');
   p.points-=u.price;p.unlocks.push(origin+'-'+u.id);break;
 }
 default:throw Error('不明な操作');}
 s.revision++;return s;}
export function chooseBattle(s){
 return s.run?.phase==='battle'?{type:'DUEL',a:autoAction(s.run)}:null;
}
