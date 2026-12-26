// DOM regressions for the Biblion redesign; no network or account required.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const dom = new JSDOM('<div id="app"></div>',{url:'http://localhost',pretendToBeVisual:true});
for(const k of ['window','document','HTMLElement','Element','Node','localStorage','navigator','DOMRect','CustomEvent','Event','Image']) Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
dom.window.Range.prototype.getBoundingClientRect=()=>new dom.window.DOMRect();
dom.window.Range.prototype.getClientRects=()=>[];
globalThis.getComputedStyle=dom.window.getComputedStyle.bind(dom.window);
globalThis.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),0);
globalThis.innerWidth=1280;globalThis.innerHeight=720;
globalThis.cancelAnimationFrame=()=>{};
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}};
const temp=await mkdtemp(path.join(tmpdir(),'lore-ui-'));
const entry=`export {holdRiftTarget} from './client/src/ui/riftActivity'; export { findOriginTrap } from './client/src/ui/originRite/anchors'; export { BaseController } from './client/src/game/controller'; export { cardEl, cardRulesEl } from './client/src/ui/cardView'; export { zoomCard, closeZoom, revealSpell, setFxSkip, animateDraw } from './client/src/ui/anim'; export { paintDuelClock } from './client/src/ui/duelClock'; export { GameView, setMyAvatar, setOppAvatar } from './client/src/ui/boardView'; export { cardPickerMulti, closeOverlay } from './client/src/ui/modal'; export { deckBucket } from './client/src/ui/duelMaterials'; export { createGame, reduce, ST_MAX, FIELD_MAX } from './client/src/shared/engine'; export { DB, STARTERS } from './client/src/shared/cards'; export { avatarPresets, avatarHtml } from './client/src/ui/social'; export { solveBoard } from './client/src/ui/layout'; export { setLang } from './client/src/i18n'; export { mountProfile } from './client/src/screens/profile'; export { api } from './client/src/net/api';`;
await build({stdin:{contents:entry,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',loader:{'.css':'empty'},outfile:path.join(temp,'ui.mjs'),plugins:[{name:'dom-only-monster-renderer',setup(b){
 // JSDOM has no Canvas or DOMMatrix. Exercise the real renderer separately in
 // monster-adoption-browser.mjs; this suite checks game DOM and interaction.
 b.onResolve({filter:/monster\/runtime$/},()=>({path:'monster-runtime',namespace:'dom-test'}));
 b.onLoad({filter:/.*/,namespace:'dom-test'},()=>({contents:'export const monsterPresentationNodes=n=>[n],hitMonster=()=>{},monsterHealth=()=>{},combatVisualRect=()=>null,releaseMonsterFace=n=>{n.style.visibility="hidden"},detachMonsterFace=n=>n.cloneNode(true),syncMonsterStates=()=>{},clearMonsterStates=()=>{},setMonsterSkip=()=>{},monsterRect=()=>null,playMonster=async()=>false,playGutsEndurance=async()=>false;',loader:'js'}));
}}]});
const {holdRiftTarget,findOriginTrap,STARTERS,cardEl,cardRulesEl,zoomCard,closeZoom,BaseController,animateDraw,cardPickerMulti,closeOverlay,deckBucket,reduce,ST_MAX,FIELD_MAX,revealSpell,setFxSkip,paintDuelClock,GameView,createGame,DB,avatarPresets,avatarHtml,solveBoard,setLang,setMyAvatar,setOppAvatar,mountProfile,api}=await import(path.join(temp,'ui.mjs'));
setLang('ja');
// Clock values and accessibility survive the absence of a GPU, reconnect totals and expiry.
const clock=document.createElement('div');clock.setAttribute('aria-hidden','true');
paintDuelClock(clock,38.1,50,true);
assert.equal(clock.querySelector('.tc-num').textContent,'39');
assert.equal(clock.dataset.total,'50');assert.equal(clock.getAttribute('role'),'timer');assert(!clock.hasAttribute('aria-hidden'));
paintDuelClock(clock,-4,90,false);assert.equal(clock.dataset.remaining,'0');assert(clock.classList.contains('warn'));assert(clock.classList.contains('opp'));
paintDuelClock(clock,100,100,true);assert(!clock.classList.contains('warn'));assert.equal(clock.querySelectorAll('.hourglass-anchor').length,0);

// Legacy indefinite enchantments must never count down, including persisted reduced counters.
let eternal=createGame({mode:'bot',seed:37,starting:0,p0:{id:'p',name:'P'},p1:{id:'q',name:'Q'}}).state;
eternal.pending=null;
eternal.players[0].enchants=[{card:{...DB.NHEAL,uid:'eternal'},turns:1},{card:{...DB.E1,uid:'finite-owner'},turns:2},{card:{...DB.E2,uid:'finite-both'},turns:3}];
for(let i=0;i<6;i++) {
 eternal.pending=null;eternal.players.forEach(p=>{p.hand=[];p.hp=1000;p.maxHp=1000;});
 eternal=reduce(eternal,{type:'endTurn'}).state;
 assert(eternal.players[0].enchants.some(e=>e.card.uid==='eternal'&&e.turns===1));
}
assert(!eternal.players[0].enchants.some(e=>e.card.uid.startsWith('finite')));
// Born-turn expiration remains active even without a numeric duration countdown.
const contract=Object.values(DB).find(c=>c.ench==='spellHeal');
eternal.turn=13;eternal.cur=1;eternal.pending=null;
eternal.players[0].enchants.push({card:{...contract,uid:'contract-expiry'},turns:98,bornTurn:0});
eternal=reduce(eternal,{type:'endTurn'}).state;
assert(!eternal.players[0].enchants.some(e=>e.card.uid==='contract-expiry'));
assert(eternal.players[0].removed.some(c=>c.uid==='contract-expiry'));
// Legacy persisted games still render/resolve traps, even though v43 removes
// every trap from DB. Use an explicit fixture, never a live catalog lookup.
const legacyTrap={id:'T9',t:'trap',cost:2,play:1,react:'thornShield',val:3,name:'Legacy trap',nameJa:'旧罠',text:'Attack response'};
// Shared engine capacity applies to both browser and staging worker reducers.
const boundary=createGame({mode:'bot',seed:7,starting:0,p0:{id:'x',name:'X'},p1:{id:'y',name:'Y'}}).state;
const trapDef=legacyTrap;
boundary.pending=null;boundary.players[0].mana=30;
boundary.players[0].traps=Array.from({length:6},(_,i)=>({card:{...trapDef,uid:'b-'+i}}));
boundary.players[0].hand=[{...trapDef,uid:'seventh'},{...trapDef,uid:'eighth'}];
let cap=reduce(boundary,{type:'play',idx:0,player:0}).state;
assert.equal(cap.players[0].traps.length,7);
cap=reduce(cap,{type:'play',idx:0,player:0}).state;
assert.equal(cap.players[0].traps.length,7);assert(cap.players[0].hand.some(c=>c.uid==='eighth'));
const g=createGame({mode:'bot',seed:42,starting:0,p0:{id:'a',name:'A'},p1:{id:'b',name:'B'}}).state;
g.market[0]={...DB.M1,uid:'fixed-buy-test'}; // This interaction needs an available, unconditional purchase.
const mon=Object.values(DB).find(c=>c.t==='mon');
const trap=legacyTrap;
const spell=Object.values(DB).find(c=>c.ench);
for(const [i,p] of g.players.entries()){
 p.maxMana=30;p.mana=23;p.hp=20;
 p.field=Array.from({length:7},(_,n)=>({...mon,uid:`mon-${i}-${n}`,exhausted:false,tempAtk:0,atkMod:0,defMod:0,summonedTurn:0}));
 p.traps=Array.from({length:3},(_,n)=>({card:{...trap,uid:`secret-${i}-${n}`}}));
 p.enchants=Array.from({length:4},(_,n)=>({card:{...spell,uid:`spell-${i}-${n}`},turns:99}));
 p.discard=[{...mon,uid:`discard-${i}`}];
}
const monCap=structuredClone(g);monCap.pending=null;
monCap.players.forEach(p=>{p.traps=[];p.enchants=[];});
monCap.players[0].hand=[{...mon,uid:'eighth-mon'}];monCap.players[0].mana=30;
const rejected=reduce(monCap,{type:'play',idx:0,player:0}).state;
assert.equal(rejected.players[0].field.length,7);assert.equal(rejected.players[0].hand[0].uid,'eighth-mon');
setMyAvatar('SEEKER_RED');setOppAvatar('SEEKER_BLUE');
let boughtFixed=-1,boughtSupply=-1,rerolls=0;
const attackCalls=[];
const noop=()=>{};
const attackRoot=document.createElement('div');document.body.append(attackRoot);
const attackView=new GameView(attackRoot,0,{onPlay:noop,onBlockedPlay:noop,onAttack:(...args)=>attackCalls.push(args),onBlockedAttack:noop,onReorder:noop,onChooseTarget:noop,onBuyMarket:i=>boughtFixed=i,onBuySupply:i=>boughtSupply=i,onRefresh:()=>rerolls++,onEndTurn:noop,onSurrender:noop});
// Tapping cannot enter the attack target picker, including direct-only monsters.
const attackState=structuredClone(g);attackState.pending=null;attackState.turn=4;
const basic={...mon,atk:3,def:10,aura:undefined,passive:undefined,attackFx:undefined,uid:'tap-attacker',exhausted:false,summonedTurn:0};
attackState.players.forEach(p=>{p.traps=[];p.enchants=[];p.noDirectTurn=false;});
attackState.players[0].field=[basic];
attackState.players[1].field=[{...basic,uid:'tap-defender'}];
attackView.render(attackState);
attackRoot.querySelector('#meRow .zone-mon .card').click();
assert.deepEqual(attackCalls,[],'enemy monsters require a drag');
basic.directOnly=true;attackView.render(attackState);
attackRoot.querySelector('#meRow .zone-mon .card').click();
assert.deepEqual(attackCalls,[],'direct-only does not enable tap while enemies remain');
attackState.players[1].field=[];attackView.render(attackState);
attackRoot.querySelector('#meRow .zone-mon .card').click();
assert.deepEqual(attackCalls,[['tap-attacker']],'empty enemy field permits tap direct attack');
attackCalls.length=0;
attackView.destroy();attackRoot.remove();
const v=new GameView(document.getElementById('app'),0,{onPlay:noop,onBlockedPlay:noop,onAttack:noop,onBlockedAttack:noop,onReorder:noop,onChooseTarget:noop,onBuyMarket:i=>boughtFixed=i,onBuySupply:i=>boughtSupply=i,onRefresh:()=>rerolls++,onEndTurn:noop,onSurrender:noop});
g.duelProfiles=[{level:27,rating:{tier:'diamond'}},{level:48,rating:{tier:'gold'}}];
v.render(g);
assert(!document.querySelector('.portrait .pt-level,.identity-rank'));
assert(!document.querySelector('.portrait .medal-inscription'));
g.medals=['wins:100','feat:perfect'];v.render(g);
for(const [side,id] of [['Me','wins:100'],['Opp','feat:perfect']]){
 const tag=document.querySelector('#portrait'+side+' .duel-hud .pt-name');
 assert.equal(tag.firstElementChild.dataset.medal,id);
 assert(tag.firstElementChild.nextElementSibling.matches('.pt-player-name'));
}
g.medals=[null,'unknown'];v.render(g);
assert(!document.querySelector('.portrait .medal-inscription'),'empty and unknown honors leave no placeholder');
for(const id of ['meRow','oppRow']) {
 assert.equal(document.querySelectorAll(`#${id} .zone-mon > .card`).length,7);
 assert.equal(document.querySelectorAll(`#${id} .zone-st > .buff-icon`).length,7);
 assert.equal(document.querySelector(`#${id} .pile-col`).children[0].classList.contains('pile--deck'),true);
 assert.equal(document.querySelector(`#${id} .pile-col`).children[1].classList.contains('pile--shelf'),true);
}
assert.equal(ST_MAX,7); assert.equal(FIELD_MAX,7);
assert.deepEqual([0,1,2,3,4,5,9,10,14,15,30].map(deckBucket),[0,1,1,3,3,5,5,10,10,15,15]);
assert.equal(document.querySelectorAll('#market .card-type').length,0);
assert.equal(document.querySelectorAll('#oppRow .buff-icon--trap').length,3);
assert(!document.querySelector('#rift-me').classList.contains('is-absorbing'));
g.players[0].removed=[{...mon,uid:'removed-new'}];v.render(g);
assert(!document.querySelector('#rift-me').classList.contains('is-absorbing'),'a count snapshot must not invent a new arrival');
const releaseArrival=holdRiftTarget(document.querySelector('#rift-me'));
assert(document.querySelector('#rift-me').classList.contains('is-absorbing'),'the actual transfer owns receiving light');
releaseArrival();releaseArrival();
assert(!document.querySelector('#rift-me').classList.contains('is-absorbing'),'receiving light ends without waiting for a CSS animation');
// Inspection never selects, plays or buys a card; pile gestures browse first.
const rightClick=el=>{assert(el);const e=new dom.window.MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2});el.dispatchEvent(e);assert(e.defaultPrevented);};
const beforeInspect=JSON.stringify(g);
for(const id of ['pile-myDisc','pile-oppDisc','pile-myDeck','pile-oppDeck','rift-me','rift-opp']) {
 rightClick(document.getElementById(id));
 assert(document.querySelector('#overlayRoot .modal'),id+' opens a list');
 assert(!document.getElementById('zoomOverlay'),id+' does not enlarge the top card');
 const card=document.querySelector('#overlayRoot .picker-grid .card');
 if(card){card.click();assert(!document.getElementById('zoomOverlay'),id+' list primary click does not inspect');rightClick(card);assert(document.getElementById('zoomOverlay'));closeZoom();assert(card.isConnected,'list remains after zoom');}
 closeOverlay();
}
for(const selector of ['#hand .card','#meRow .zone-mon .card','#oppRow .zone-mon .card','#fixedMarket .card','#supplyMarket .card']) {
 rightClick(document.querySelector(selector));assert(document.getElementById('zoomOverlay'),selector);closeZoom();
}
assert.equal(JSON.stringify(g),beforeInspect);assert.equal(boughtFixed,-1);assert.equal(boughtSupply,-1);
// Primary clicks never inspect in-game cards, including an already opened hand
// and unaffordable market cards; secondary clicks still inspect the same cards.
v.setHandOpen(true);
for(const selector of ['#hand .card','#meRow .zone-mon .card','#oppRow .zone-mon .card','#meRow .zone-st .buff-icon:not(.buff-icon--trap)']) {
 const card=document.querySelector(selector);assert(card,selector);card.click();
 assert(!document.getElementById('zoomOverlay'),selector+' primary click does not inspect');
 rightClick(card);assert(document.getElementById('zoomOverlay'),selector+' secondary click inspects');closeZoom();
}
const savedMana=g.players[0].mana;g.players[0].mana=0;v.render(g);
for(const selector of ['#fixedMarket .card','#supplyMarket .card']) {
 const card=document.querySelector(selector);card.click();assert(!document.getElementById('zoomOverlay'),selector+' unavailable primary click');
 rightClick(card);assert(document.getElementById('zoomOverlay'));closeZoom();
}
g.players[0].mana=savedMana;
for(const lang of ['ko','ja','en']) {
 setLang(lang);v.render(g);
 assert.equal(document.querySelector('#endBtn').textContent,'END\nTURN',lang+' uses the fixed English turn label');
 const opponentTurn=structuredClone(g);opponentTurn.cur=1;v.render(opponentTurn);
 assert.equal(document.querySelector('#endBtn').textContent,'ENEMY\nTURN',lang+' uses the fixed English opponent label');
 assert.equal(document.querySelector('#endBtn').disabled,true);
 v.render(g);v.beginEndTurn();
 assert.equal(document.querySelector('#endBtn').textContent,'ENEMY\nTURN',lang+' uses the same label while ending the turn');
 v.syncTurn(g,true);
}
setLang('ja');v.render(g);

// Related-card context menus must not bubble to the enclosing zoom's close handler.
zoomCard({...DB.TSO2,uid:'related-parent'});
const related=document.querySelector('.ztc-grid .card');
assert(related);rightClick(related);assert(document.querySelector('.inspect-back'));
document.querySelector('.inspect-back').click();assert(!document.querySelector('.inspect-back'));closeZoom();
const clockMe=document.getElementById('clock-me');paintDuelClock(clockMe,41,90,true);
cardPickerMulti('捨てるカード',g.players[0].hand,2,()=>{},{exact:true});
assert.equal(document.querySelector('.dialog-clock').textContent,'41秒');
paintDuelClock(clockMe,39,90,true);assert.equal(document.querySelector('.dialog-clock').textContent,'39秒');
closeOverlay();assert(!document.querySelector('.dialog-clock'));
assert.equal(document.querySelectorAll('.mana-crystal').length,60);
assert.equal(document.querySelectorAll('#portraitMe .mana-crystal.is-lit').length,23);
assert.equal(document.querySelector('#hp-me').textContent,'20');
assert.equal(document.querySelector('#hpbar-me'),null,'current-health UI has no maximum-health bar');
assert.equal(document.querySelectorAll('#fixedMarket > .card').length,7);
assert.equal(document.querySelectorAll('#supplyMarket > .card').length,3);
assert.deepEqual([...document.querySelectorAll('#supplyMarket .mkt-stock')].map(e=>e.textContent),['×1','×1','×1']);
assert.equal(document.querySelectorAll('.side-rail').length,0);
assert.equal(document.querySelector('#oppRow [data-uid^="secret"]'),null,'hidden trap identity stays private');
assert.equal(findOriginTrap(g.players[1].traps[0].card.uid),document.querySelector('#oppRow .buff-icon--trap'),'private association locates only the actual visible face-down surface');
assert.equal(findOriginTrap('missing-trap'),null);
assert(!document.querySelector('#oppRow .zone-st').outerHTML.includes(g.players[1].traps[0].card.uid),'no hidden UID is serialized into markup');
const click=el=>el.dispatchEvent(new dom.window.MouseEvent('click',{bubbles:true}));
const fixed=document.querySelector('#fixedMarket > .card');click(fixed);click(fixed);click(fixed);assert.equal(boughtFixed,0);
const sup=document.querySelector('#supplyMarket > .card');const original=Number(sup.dataset.supIdx);click(sup);click(sup);click(sup);assert.equal(boughtSupply,original,'sorting keeps original supply index');
click(document.querySelector('#refreshBtn'));assert.equal(rerolls,1);
v.setHandOpen(true);assert(document.querySelector('.game.hand-open'));v.setHandOpen(false);assert(!document.querySelector('.game.hand-open'));
g.cur=1;v.render(g);assert(document.querySelector('#refreshBtn').disabled);assert(document.querySelector('#endBtn').disabled);
g.cur=0;g.players[0].supply[1]=null;v.render(g);assert.equal(document.querySelectorAll('#supplyMarket > *').length,3);assert.equal(document.querySelectorAll('#supplyMarket > .is-bought').length,1);
// Attack targeting is indicated on cards without blocking the end-turn control.
assert.equal(document.querySelector('.help-callout'),null);
g.pending={kind:'oppMon',reason:'attack',hint:'',hintJa:'',allowCancel:true,data:{attackerUid:g.players[0].field[0]?.uid}};
v.render(g);assert.equal(document.querySelector('#targetHint').style.display,'none');assert.equal(document.querySelector('#endBtn').disabled,false);
g.pending={kind:'myMon',reason:'buffTurn',hint:'',hintJa:'',allowCancel:false};v.render(g);assert.equal(document.querySelector('#endBtn').disabled,true);
g.pending=null;v.render(g);
assert.deepEqual(avatarPresets(),['SEEKER_HOODED']);for(const id of ['SEEKER_RED','SEEKER_BLUE','SEEKER_HOODED'])assert(avatarHtml(id,'A').includes('/art/seekers/daylight-v1/portrait.webp'));
for(const [w,h] of [[1920,1080],[1280,720],[1024,768],[390,844],[320,568],[844,390]]) {const m=solveBoard(w,h);assert(m.tile>=20&&m.mktH>=31);assert.equal(m.underPile,false);}
// Shared 13-01 faces and live numeric overlays survive rendering.
for (const card of document.querySelectorAll('.card[data-card-type]')) {
  const compact = card.matches('.card--field');
  assert(card.classList.contains('card--silver'));
  assert(card.querySelector('.card-frame').style.backgroundImage.includes(`/art/biblion/moon/${compact?'field-':''}${card.dataset.cardKind}.svg`));
  for (const seal of card.querySelectorAll('.card-cost,.ad-atk,.ad-def')) {
    const icon = seal.matches('.card-cost') ? 'cost' : seal.matches('.ad-atk') ? 'attack' : 'health';
    assert(seal.querySelector('.seal-value'));
    if (icon==='cost') assert(!seal.querySelector('.seal-face'), 'cost is printed inside the corner');
    else assert(seal.querySelector('.seal-face').style.backgroundImage.includes(`/art/biblion/moon/${icon}.svg`));
  }
}
// 13-01 uses distinct corner symbols even for cards sharing the spell type.
const marks = new Set();
for (const [kind,def] of Object.entries({
  mon, spell: DB.FLAME, quick: DB.QUICK_SURVIVAL, persistent: DB.E3,
  quest: DB.Q_WINTER, starter: STARTERS.STARTER_MANA, trap,
})) {
  for (const compactField of [false,true]) {
    const face = cardEl({...def,uid:'type-'+kind},{compactField});
    const printed = kind === 'starter' ? 'spell' : kind;
    assert.equal(face.dataset.cardKind,printed);
    assert(face.querySelector('.card-frame').style.backgroundImage.includes(`/moon/${compactField?'field-':''}${printed}.svg`));
    if (kind==='starter') assert.equal(face.querySelector('.card-kind').textContent,'魔法');
    const mark = face.querySelector('.card-type-mark');
    assert.equal(mark.getAttribute('aria-hidden'),'true');
    marks.add(mark.querySelector('svg path').getAttribute('d'));
    if (!compactField && kind !== 'mon') assert.equal(face.querySelectorAll('.card-kind,.card-status .kw').length,1);
  }
}
assert.equal(marks.size,6);
const damagedFace=cardEl({...mon,uid:'inspect-hurt'},{hpNow:1,hpMax:3});
assert.equal(damagedFace.querySelector('.ad-atk .seal-value').textContent,String(mon.atk));
assert.equal(damagedFace.querySelector('.ad-def--hurt .seal-value').textContent,'1');
// New basic and nameless faces never embed rules; the inspector always does.
for(const def of [mon,trap,spell]) {
 const inst={...def,uid:'inspect-'+def.id};
 const basic=cardEl(inst), field=cardEl(inst,{compactField:true});
 assert(basic.querySelector('.card-name'));assert(!field.querySelector('.card-name'));
 assert(!basic.querySelector('.card-eff'));assert(!field.querySelector('.card-eff'));
 zoomCard(inst);
 assert(document.querySelector('.zoom-card-stage > .card .card-name'));
 assert(document.querySelector('.zoom-details .card-rules'));
 assert.equal(document.querySelectorAll('.zoom-details').length,1);
 document.querySelector('.inspect-close').dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
 assert(!document.getElementById('zoomOverlay'));
}
const timed=Object.values(DB).find(c=>c.ench==='ancientCiv');
assert(timed);
g.turn=6;g.players[0].enchants=[{card:{...timed,uid:'elapsed-test'},turns:99,bornTurn:3}];
v.render(g);
const timedBuff=document.querySelector('[data-uid="elapsed-test"]');
assert.equal(timedBuff.querySelector('.enchant-time text').textContent,'6');
assert.equal(timedBuff.querySelector('.enchant-time').dataset.timeMode,'fill');
assert(timedBuff.getAttribute('aria-label').includes('発動まで 6ターン'));
click(timedBuff);assert(!document.getElementById('zoomOverlay'));rightClick(timedBuff);assert(document.querySelector('.inspect-state').textContent.includes('経過 3/9ターン'));
closeZoom();
assert([...document.querySelectorAll('.buff-icon--trap .buff-cost')].every(e=>e.textContent==='?'));
// UI classifies by definition, not a persisted 98/1-turn legacy value.
g.players[0].enchants=[{card:{...DB.NHEAL,uid:'permanent-ui'},turns:98}];v.render(g);
const permanent=document.querySelector('[data-uid="permanent-ui"]');
assert(permanent.querySelector('.buff-infinity').src.endsWith('/modular/infinity-print.webp'));
assert(!permanent.querySelector('.buff-duration'));assert(!permanent.getAttribute('aria-label').includes('98'));
const statusCard=cardEl({...mon,uid:'status-check',guts:2,decayCnt:1},{field:true,compactField:true,owner:g.players[0]});
assert(!/\p{Extended_Pictographic}/u.test(statusCard.querySelector('.card-status').textContent));
assert(statusCard.querySelector('.passive-icon[data-psv=guts]').getAttribute('aria-label').includes('気合 2'));
assert.equal(statusCard.querySelector('.moon-arc .passive-icon[data-psv=guts] img').getAttribute('src'),'/art/biblion/moon/passive-guts.svg');
assert(!statusCard.querySelector('.card-status').textContent.includes('気合'));
// Without WebGL, draws must never hide cards or create a blocking overlay.
const hand=document.getElementById('hand');
await animateDraw(hand,2);
assert(!document.querySelector('.paper-draw-canvas'));
assert([...hand.querySelectorAll('.card')].every(n=>n.style.visibility!=='hidden'));
await animateDraw(document.getElementById('oppHand'),2,'opp');
assert(!document.querySelector('.paper-draw-canvas'));
// An interrupted reveal must release its overlay, preserve the destination and never trap input.
const reveal=revealSpell({...spell,uid:'fx-cancel'},'me','discard');
await new Promise(r=>setTimeout(r,35));
assert(document.querySelector('.cast-reveal'));assert(document.querySelector('.cast-veil'));
setFxSkip(true);await reveal;setFxSkip(false);
assert(!document.querySelector('.cast-reveal'));assert(!document.querySelector('.cast-veil'));
assert(document.getElementById('pile-myDisc'));
// Public quest progress and conditional quick-buy affordances survive both PC layouts.
const qstate=structuredClone(g);qstate.cur=0;qstate.pending=null;
for (const [s,p] of qstate.players.entries()) {
 p.traps=[];p.enchants=[];p.quests=[{card:{...DB.Q_WINTER,uid:`quest-${s}`},progress:17,startedTurn:1}];
}
qstate.players[0].hp=16;qstate.market[0]={...DB.QUICK_SURVIVAL,uid:'quick-market'};
for (const [width,height] of [[1280,720],[1920,1080]]) {
 globalThis.innerWidth=width;globalThis.innerHeight=height;v.render(qstate);
 assert.equal(document.querySelectorAll('.buff-icon--quest').length,2);
 assert([...document.querySelectorAll('.buff-icon--quest')].every(n=>n.getAttribute('aria-label').includes('17/24')));
 assert(!document.querySelector('#fixedMarket .card[data-uid="quick-market"]').classList.contains('is-buyable'));
}
qstate.players[0].hp=15;v.render(qstate);
assert(document.querySelector('#fixedMarket .card[data-uid="quick-market"]').classList.contains('is-buyable'));
const questFace=cardEl({...DB.Q_WINTER,uid:'quest-face'});
assert(questFace.classList.contains('card--quest'));assert(questFace.querySelector('.card-frame').style.backgroundImage.includes('moon/quest.svg'));
// Spatial Rite is public, persistent state: mark only affected cards and clear on removal.
const spatial=createGame({mode:'bot',seed:19,starting:0,p0:{id:'a',name:'A'},p1:{id:'b',name:'B'}}).state;
spatial.turn=8;spatial.pending=null;spatial.cur=0;
spatial.players[0].mana=30;spatial.players[0].field=[];
spatial.players[0].hand=[{...DB.M1,uid:'sp-mon'},{...DB.VOID_RITE,uid:'sp-spell'},{...STARTERS.STARTER_MANA,uid:'sp-starter'},{...DB.Q_WINTER,uid:'sp-quest'}];
spatial.players[1].enchants=[{card:{...DB.SPACE_RITE,uid:'sp-source-1'},turns:1},{card:{...DB.SPACE_RITE,uid:'sp-source-2'},turns:3}];
for(const lang of ['ja','ko','en']) {
 setLang(lang);v.render(spatial);v.setHandOpen(true);
 assert.equal(document.querySelectorAll('#hand .space-rite-locked').length,3);
 assert(!document.querySelector('#hand [data-uid="sp-quest"]').classList.contains('space-rite-locked'));
 assert.equal(document.querySelectorAll('#oppHand .space-rite-locked').length,0);
 assert(document.querySelector('.space-rite-status').textContent.includes('3'));
 assert.equal(document.querySelector('.space-rite-status img').getAttribute('src'),'/art/cards/SPACE_RITE.webp');
 const lockedCard=document.querySelector('#hand [data-uid="sp-mon"]');lockedCard.click();assert(!document.getElementById('zoomOverlay'));rightClick(lockedCard);
 assert(document.querySelector('.inspect-state').textContent.includes({ja:'召喚',ko:'소환',en:'summoning'}[lang]));closeZoom();
}
setLang('ja');
spatial.players[0].mana=0;v.render(spatial);
assert(document.querySelector('#hand [data-uid="sp-spell"]').dataset.blockReason.includes('空間術式'),'persistent source stays readable even with insufficient mana');
spatial.players[1].enchants.shift();v.render(spatial);
assert.equal(document.querySelectorAll('#hand .space-rite-locked').length,3,'second source keeps the lock');
spatial.pending={kind:'discard',player:0,count:1,reason:'handCap'};v.render(spatial);
assert.equal(document.querySelectorAll('#hand .space-rite-locked').length,0,'discarding must remain selectable');
spatial.pending=null;v.render(spatial);
assert.equal(document.querySelectorAll('#hand .space-rite-locked').length,3);
spatial.players[1].enchants=[];v.render(spatial);
assert.equal(document.querySelectorAll('.space-rite-lock-badge,.space-rite-status,[data-space-rite-reason]').length,0,'all source UI clears even when mana still blocks play');
spatial.players[0].mana=30;v.render(spatial);
assert(document.querySelector('#hand [data-uid="sp-mon"]').classList.contains('is-playable'));
v.destroy();
document.getElementById('app').innerHTML='';
// Regression through the real controller: first banner follows the coin; next turn announces once.
class TestController extends BaseController { submit(){} feed(res,animate=false){this.applyResult(res,animate);} }
const control=new TestController(document.getElementById('app'),0,{onHome:noop,onRematch:noop});
const opening=createGame({mode:'bot',seed:29,starting:0,p0:{id:'a',name:'A'},p1:{id:'b',name:'B'}});
control.feed(opening);
await new Promise(r=>setTimeout(r,20));
assert(document.querySelector('.cointoss-ov'));
assert(!document.querySelector('.fx-turn-sigil'),'opening banner must not be obscured by coin');
assert(!document.querySelector('.mp-clock[data-remaining]'),'first turn clock must wait for opening');
assert.equal(document.querySelector('.opening-skip'),null);
for(let i=0;i<130&&!document.querySelector('.fx-turn-sigil');i++)await new Promise(r=>setTimeout(r,100));
assert.equal(document.querySelector('.fx-turn-sigil')?.getAttribute('aria-label'),'あなたのターンです ターン · 01');
const next=structuredClone(opening.state);next.cur=1;next.turn=2;next.pending=null;
control.feed({state:next,events:[]});
await new Promise(r=>setTimeout(r,20));
assert.equal(document.querySelector('.fx-turn-sigil')?.getAttribute('aria-label'),'相手のターンです ターン · 02');
const banner=document.querySelector('.fx-turn-sigil');
control.feed({state:structuredClone(next),events:[]});
await new Promise(r=>setTimeout(r,20));
assert.equal(document.querySelector('.fx-turn-sigil'),banner,'same-turn updates do not replay banner');
// The real blocked-drag path names the source rather than a generic condition.
spatial.cur=0;spatial.players[1].enchants=[{card:{...DB.SPACE_RITE,uid:'toast-source'},turns:2}];
control.feed({state:spatial,events:[]});control.onBlockedPlay('sp-mon');
assert(document.querySelector('.cant-toast').textContent.includes('空間術式'));
assert(document.querySelector('.cant-toast').textContent.includes('召喚'));
document.querySelector('.cant-toast').remove();
control.destroy();assert(!document.querySelector('.fx-turn-sigil'));
document.getElementById('app').innerHTML='';
let savedAvatar='SEEKER_BLUE';
const profile={self:true,id:'test',display:'Seeker',avatar:savedAvatar,created_at:Date.now(),wins:0,losses:0,recent:[],ranked_wins:0,ranked_losses:0,bot_wins:0,bot_losses:0};
api.profile=async()=>({...profile,avatar:savedAvatar});
api.updateMe=async(patch)=>{savedAvatar=patch.avatar;return {ok:true,display:'Seeker',avatar:savedAvatar,stats_public:true,sleeve:'default'};};
const app={root:document.getElementById('app'),user:{avatar:savedAvatar},home:noop};
const screen=mountProfile(app);
await new Promise(r=>setTimeout(r,10));
assert(document.querySelector('.pf-ava .hooded-seeker'),'profile keeps the fixed seeker portrait');
assert.equal(document.querySelector('#avaBtn, .pf-ava-edit, .pf-ava button'),null);
click(document.querySelector('.pf-ava'));
assert.equal(document.querySelector('.hooded-picker'),null);
click(document.querySelector('[data-tab="settings"]'));
assert.equal(document.querySelector('[data-character-settings]'),null);
assert(document.querySelector('#renderQuality'),'graphics settings remain available');
assert.equal(savedAvatar,'SEEKER_BLUE','viewing a fixed portrait does not mutate the account');
screen.destroy?.();
dom.window.close();await rm(temp,{recursive:true,force:true});
console.log('PASS: zones, secret traps, market stock/index/confirmation, turn restrictions, 30 mana, HP, avatars, hand states, viewport sizes');
process.exit(0);
