import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {icon} from '../client/expedition/client/icons.mjs';
const dom=new JSDOM('<body><div id="app"></div></body>',{url:'http://localhost',pretendToBeVisual:true});
Object.assign(globalThis,{window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,HTMLElement:dom.window.HTMLElement,Event:dom.window.Event});
const base={t:key=>key,esc:s=>String(s).replaceAll('<','&lt;'),onLangChange:()=>()=>{},loungeText:ja=>ja,homeIcon:()=>'<i></i>'};
async function load(name,deps){const source=(await fs.readFile(new URL(`../client/src/screens/${name}.ts`,import.meta.url),'utf8')).replace(/^import .*;\s*$/gm,'');const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;const exports={};new Function('exports',...Object.keys(deps),js)(exports,...Object.values(deps));return exports;}
const root=document.querySelector('#app');const calls=[];
const app={root,user:{id:'local-guest-user',decks:null,botClears:['easy','normal','hard','hell']},prepareMatch:rank=>calls.push(rank?'prepare-ranked':'prepare-online'),rankedLobby:()=>calls.push('ranked'),onlineLobby:()=>calls.push('online'),botGame:d=>calls.push(d),storyGame:s=>calls.push('story:'+s),single:loc=>calls.push('single:'+loc.tab),deck:()=>calls.push('deck'),leaderboard:()=>calls.push('rank'),home(){}};
const npcBundle=await build({stdin:{contents:"export {profileBackground, starterBackgrounds} from './client/src/shared/profileAppearance';export * from './client/src/shared/botNpcs';export {ARIES_ROUTE} from './client/src/shared/ariesStory';export {BOT_FIRST_CLEAR_EXP, BOT_REWARDS} from './client/src/shared/progression';export {STARTERS, DB, deckStoreForUser} from './client/src/shared/cards';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false});
const npcModule={exports:{}};new Function('module','exports',npcBundle.outputFiles[0].text)(npcModule,npcModule.exports);const npcs=npcModule.exports;
let finishPortraits;
const portraitsReady = new Promise(resolve=>{finishPortraits=resolve;});
let warmups=0,cancelledWarmups=0,giftMounts=0,giftDisposals=0;
const inkInstances=[];
class HomeDuelInk {constructor(button,mode){this.button=button;this.canvas=document.createElement('canvas');this.mode=mode;this.disposed=false;inkInstances.push(this);}setMode(mode){this.mode=mode;}destroy(){this.disposed=true;}}
const buttonSource=(await fs.readFile(new URL('../client/src/ui/homeDuelButton.ts',import.meta.url),'utf8')).replace(/^import .*;\s*$/gm,'');
const buttonJS=ts.transpileModule(buttonSource,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
const buttonDeps={HomeDuelInk,esc:base.esc,loungeText:base.loungeText,assetHints:new WeakMap(),homeDuelFrame:'/frame.webp',homeDuelImage:mode=>'/'+mode+'.webp',loadHomeDuelImage:async()=>{}};
const buttonModule={};new Function('exports',...Object.keys(buttonDeps),buttonJS)(buttonModule,...Object.values(buttonDeps));
const {mountHomeDuelButton}=buttonModule;
const {action}=await load('../ui/designSystem',{icon});
const {starFrame,starArrow}=await load('../ui/starFrame',{});
const {mountHome}=await load('home',{...base,matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),MutationObserver:dom.window.MutationObserver,mountFeatures:()=>({sync(){},step(){},destroy(){}}),starFrame,starArrow,action,mountHomeSeeker:()=>()=>{},decodeAsset:()=>portraitsReady,rosterPortraits:Object.fromEntries(npcs.BOT_NPCS.map(npc=>[npc.difficulty,'/roster/'+npc.id])),storyPortraits:['/luca','/rena','/aries'],ARIES_COMPLETED_KEY:'lore.story.aries.cleared.v1',ARIES_STARTER_NAMES:{ja:['アチューン','精鋭ゴブリン ×3','ゴブリンの起源','ゴブリンパーティー','ゴブリン鍛冶屋','イカロスの靴','イカロスの翼'],en:[],ko:[]},mountHomeDuelButton,BOT_FIRST_CLEAR_EXP:{easy:20,normal:35,hard:60,hell:120},mountDailyRewards:()=>()=>{},rewardProgressHtml:()=>'',mountGiftInbox:(receivedApp,button)=>{assert.equal(receivedApp,app);assert.equal(button.id,'homeGifts');assert.equal(button.parentElement,root.querySelector('#ranked').parentElement,'Courier shares the mode controls column');giftMounts++;return()=>{giftDisposals++;}},firstClearLabel:n=>String(n),BOT_REWARDS:{easy:1500,normal:3000,hard:5000,hell:15000},scheduleGameWarmup:()=>{warmups++;return()=>{cancelledWarmups++;}},warmGame:async()=>{warmups++;},...npcs,getLang:()=> 'ja',icon:()=>'<svg></svg>',artUrl:{sm:id=>id}});
const home=mountHome(app);
assert.deepEqual(Array.from(document.querySelectorAll('.home-shortcuts .lds-button'),b=>[b.id,b.dataset.variant]),[
  ['homeSeasonPass','primary'],['openQuests','secondary']
]);
assert.equal(document.querySelectorAll('#openQuests').length,1);
assert.deepEqual(Array.from(document.querySelectorAll('.home-shortcuts button'),button=>[
  button.textContent, button.getAttribute('aria-label'), button.title
]),[
  ['パス','シーズンパス','シーズンパス'],
  ['デイリー','デイリークエスト','デイリークエスト']
]);
const plate=root.querySelector('.home-portrait-plate');
assert.equal(plate.dataset.background,'plain','Legacy accounts default to white');
app.user.background='rose';
app.user.decks={sel:1,list:[{background:'navy',name:'A'},{name:'B'}]};
document.dispatchEvent(new Event('lore:user'));
assert.equal(plate.dataset.background,'rose','An unset active deck inherits the profile color');
app.user.decks.sel=0;
document.dispatchEvent(new Event('lore:user'));
assert.equal(plate.dataset.background,'navy');
assert.equal(root.querySelector('.home-deck'),null);assert.equal(root.querySelectorAll('#homeNews .feature-slide').length,2);
for(const color of npcs.starterBackgrounds){
  app.user.decks.list[0].background=color;
  document.dispatchEvent(new Event('lore:user'));
  assert.equal(plate.dataset.background,color,'Explicit deck colors including white override the profile');
}
app.user.decks=null;
delete app.user.background;
const startButton=root.querySelector('#ranked');
assert.equal(root.querySelector('#singlePlay, #bot, #rankedMode, .lounge-mode-tabs'),null);
assert.equal(root.querySelectorAll('.match-start').length,2);
for(const tile of root.querySelectorAll('.match-start, #homeNews')){
  assert.equal(tile.querySelectorAll('.card-hub-star').length,1);
  assert.equal(tile.querySelectorAll('.card-hub-arrow').length,1);
}
assert.equal(root.querySelector('#myTier, .home-rank'),null);
assert.deepEqual([...root.querySelectorAll('.match-start, #homeNews')].map(b=>b.id),['ranked','online','homeNews']);
assert(root.querySelector('#dailyReward #modeReward'));
assert.equal(inkInstances.length,0,'The two illustrated queues do not start an invisible WebGL renderer');
assert.equal(giftMounts,1,'HOME mounts one gift inbox');
assert.equal(root.querySelector('.home-spirit-touch, .home-spirit-host, .home-companion-caption, .home-spirit-speech, #spiritTutorial'),null);
assert.deepEqual(calls,[]);
startButton.querySelector('strong').click();assert.deepEqual(calls,['prepare-ranked']);
root.querySelector('#online').click();assert.deepEqual(calls,['prepare-ranked','prepare-online']);
startButton.click();assert.deepEqual(calls,['prepare-ranked','prepare-online','prepare-ranked']);
assert.equal(warmups,1,'HOME prepares duel assets');
home.destroy();assert.equal(document.querySelector('.home-shortcuts'),null);assert.equal(giftDisposals,1);assert.equal(cancelledWarmups,1);root.innerHTML='';

// The reusable circular control is still used on the Single battle page.
const duel=document.createElement('button');
const control=mountHomeDuelButton(duel);control.setMode('ranked');
const rankedFrame=duel.querySelector('.home-duel-frame').getAttribute('viewBox');
control.setMode('online');const normalFrame=duel.querySelector('.home-duel-frame').outerHTML;
assert.equal(inkInstances[0].disposed,false,'Mode changes preserve the ink renderer');assert.equal(inkInstances.length,1);assert.equal(inkInstances[0].mode,'normal');
const singleButton=document.createElement('button');
const singleDuel=mountHomeDuelButton(singleButton);singleDuel.setMode('bot');
assert.equal(singleButton.querySelector('.home-duel-frame').outerHTML,normalFrame,'Single and normal reuse the same frame asset and geometry');singleDuel.destroy();
assert.notEqual(duel.querySelector('.home-duel-frame').getAttribute('viewBox'),rankedFrame,'Ranked uses its distinct crimson inlay');
assert.equal(duel.querySelectorAll('.home-duel-fallback').length,1,'Static pigment is available before WebGL and on unsupported devices');
const beforeRepeat=inkInstances.length;control.setMode('online');assert.equal(inkInstances.length,beforeRepeat,'Reselecting a mode does not allocate another renderer');
control.destroy();assert(inkInstances.every(i=>i.disposed));
let idleMounts=0,idleDisposals=0;
const {mountSingleBattle:mountSingle}=await load('singleBattle',{
 ...base,...npcs,L:ja=>ja,getLang:()=> 'ja',cardName:card=>card.id,
 pageArrow:'/page-arrow.svg',ARIES_COMPLETED_KEY:'lore.story.aries.cleared.v1',
 mountHomeDuelButton,mountSingleIdle:()=>{idleMounts++;return()=>{idleDisposals++;};},
 storyPortraits:['/luca','/rena','/aries'],artUrl:{sm:id=>id},deckName:()=> 'Deck',
});
const single=mountSingle(app,{page:0});
for(const [index,difficulty] of npcs.SINGLE_DIFFICULTIES.entries()){
 assert.equal(root.querySelector('.sp-identity h1').textContent,npcs.botNpc(difficulty).name.ja);
 const before=calls.length;
 root.querySelector('.single-battle').click();assert.equal(calls.at(-1),difficulty);
 assert.equal(root.querySelector('button[data-story]').disabled,false);
 root.querySelector('[data-next]').click();
 assert.equal(calls.slice(before).filter(c=>npcs.SINGLE_DIFFICULTIES.includes(c)).length,1,'Page turns never launch another duel');
}
assert.equal(calls.at(-1),'single:story','the last NPC page returns to the chapter hub');
assert.equal(root.querySelector('.single-page').dataset.story,'false');
assert(root.querySelector('.sp-standing'));
root.querySelector('[data-training]').click();assert.equal(calls.at(-1),'single:training');
single.destroy();assert.equal(idleDisposals,idleMounts);
app.user.botClears=['hell'];
const locked=mountSingle(app);
assert.equal(root.querySelector('[data-next]').disabled,true);
assert.equal(root.querySelector('button[data-story]').disabled,false,'the story starts before NPC qualification');
assert(root.querySelector('#sp-unlock').textContent.includes('ルミ'));
root.querySelector('button[data-story]').click();assert.equal(calls.at(-1),'single:story');assert.equal(root.querySelector('.single-page').dataset.story,'false');
locked.destroy();assert(inkInstances.every(i=>i.disposed));assert.equal(idleDisposals,idleMounts);root.innerHTML='';
let resolveCollection;
const {mountShop}=await load('shop',{...base,starterCollection:()=>({}),renderShopStarters:host=>{host.textContent='daily starters';},pendingPurchase:()=>null,purchaseCollection:async()=>({}),isCardFrame:()=>false,mountShopFrames:host=>{host.textContent='frame accessories';return {update(){},dispose(){host.replaceChildren();}};},mountShopGacha:host=>{host.textContent='gacha scene';return Object.assign(()=>host.replaceChildren(),{update(){}});},api:{collection:()=>new Promise(r=>resolveCollection=r)}});
const shop=mountShop(app);
assert.deepEqual([...root.querySelectorAll('[data-category]')].map(b=>b.dataset.category),['gacha','starter','accessories']);
root.querySelector('[data-category="starter"]').click();assert.equal(root.querySelector('#shopStarters').textContent,'daily starters');assert(root.querySelector('.shop-gacha-active'));assert(root.querySelector('#shopGacha').hasAttribute('inert'));
root.querySelector('[data-category="accessories"]').click();assert.equal(root.querySelector('#shopFrames').textContent,'frame accessories');assert.equal(root.querySelector('[data-buy],#grid,[data-board-preview]'),null);
root.querySelector('[data-category="gacha"]').click();assert(!root.querySelector('#shopGacha').hasAttribute('inert'));
shop.destroy();root.innerHTML='';resolveCollection({credits:10,starterCards:{}});await Promise.resolve();await Promise.resolve();assert.equal(root.innerHTML,'','Late collection must not repaint a destroyed screen');dom.window.close();console.log('PASS: HOME match preparation routes, separate Single pages and progression, three shop tabs, inert hidden gacha, and late-response teardown');
