import {stageBoard,startBoard,connectBoard,discardBoard} from './battleFrame.mjs';
import {playSilverFan} from './silverFan.mjs';
import {playSilverSlash} from './silverSlash.mjs';
import {titleScreen, mountTitle, travelerPage, enterJourney} from './home.mjs';
import {journey,bindRoad,advanceRoad} from './route.mjs';
import {duelStep,migrateCombat,apply,migrateShops,migrateGatherTiles,gateForecast,laterShop,rerollCost,clone,caps,stats,textFor,routes,price,affordable,region,lastRow,connected,encounter,intent} from './engine.mjs';
import {C,COLORS,COLOR,R,ITEMS,NODES,STAGES,STARTER,UPGRADES,UNLOCKS} from './catalog.mjs';
import {cardHTML as card,baseCard,esc,compositing} from './cards.mjs';import {readProgress,saveState,acquire} from './storage.mjs';import {sound} from './sound.mjs';import {PASSIVES} from './lore-rules.mjs';
const app=document.querySelector('#app'),overlay=document.querySelector('#overlay');let s,unmountTitle,owner=false,busy=false,modal=null,target=null,selected=null,gather=[],view='map',loadout=[...STARTER],equipped=[],swap=1,muted=localStorage.getItem('human-muted')==='true';compositing();
const btn=(text,act,attrs='',cls='')=>`<button class="btn ${cls}" data-act="${act}" ${attrs}>${text}</button>`;
const art=(id,cls='')=>`<img class="${cls}" src="/art/cards/${id}.webp" alt="">`;
const icon=(name)=>{const shapes={swords:'M6 3L20 17 17 20 3 6 3 3ZM4 17L7 20M17 4L20 7M14 8L19 3 21 3 21 5 16 10M3 21L9 15',elite:'M12 2L21 7 19 17 12 22 5 17 3 7ZM12 6V15M12 18V19',camp:'M3 19L12 4 21 19ZM7 19L12 11 17 19M9 22H15',heal:'M9 3H15V9H21V15H15V21H9V15H3V9H9Z',forge:'M3 7H21L17 12H13V17H18V21H6V17H10V12H7Z',eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12',rune:'M12 2V22M12 2L20 8 12 13 4 8ZM4 17L12 22 20 17',town:'M3 21V9L12 3 21 9V21ZM9 21V14H15V21M6 10H8M16 10H18',dice:'M4 4H20V20H4ZM8 8H9M15 8H16M11 12H13M8 16H9M15 16H16',chest:'M3 10V21H21V10ZM3 10V5Q12 0 21 5V10M10 10V14H14V10',crown:'M3 6L7 12 12 3 17 12 21 6 19 20H5ZM6 17H18',gem:'M12 2L21 9 12 22 3 9ZM3 9H21M12 2L8 9 12 22 16 9Z',map:'M3 5L9 2 15 5 21 2V19L15 22 9 19 3 22ZM9 2V19M15 5V22',book:'M3 3Q8 1 12 5Q16 1 21 3V20Q16 18 12 22Q8 18 3 20ZM12 5V22',bag:'M5 7H19L22 21H2ZM8 7V4Q12 0 16 4V7'};return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[name]||shapes.gem}"/></svg>`;};
const gem=(c,n,permanent=false)=>`<span class="gem ${c} ${permanent?'permanent':''}" title="${COLOR[c].name}${permanent?'・永続割引':''}" style="--gem:${COLOR[c].hex}">${icon('gem')}<b>${n}</b>${permanent?'<small>∞</small>':''}</span>`;
function priceLabel(p){
 if(p.gold)return `<b>${p.gold}G</b>`;
 const color=COLORS.find(c=>p.elements[c]>0);
 return color?`<span>${COLOR[color].name}</span>${gem(color,p.elements[color])}`:'<b>無料</b>';
}
const live=()=>s.run&&s.run.phase!=='closed';
function toast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('show');clearTimeout(el.timer);el.timer=setTimeout(()=>el.classList.remove('show'),3300);}
function storageError(error) {
  discardBoard();
  owner=false;
  s=null;
  document.body.classList.remove('in-battle');
  close();
  unmountTitle?.();
  unmountTitle=undefined;
  app.innerHTML=`<main class="loading sync-error" role="alert"><strong>旅の記録を同期できませんでした</strong>
    <p>${esc(error.message)}</p><button type="button" class="btn">${[401,403].includes(error.status)?'HOMEへ戻る':'最新の記録を読み込む'}</button></main>`;
  app.querySelector('button').onclick=()=> ([401,403].includes(error.status)?window.top:window).location.reload();
}
async function persist(next) {
  try {
    await saveState(next,s.revision);
    s=next;
  } catch(error) {
    storageError(error);
    throw error;
  }
}
function header(){const r=s.run;return `<header><a class="brand" href="#" data-act="home" aria-label="ホームへ"><img src="/art/brand/lore-logo-transparent.webp" alt="LORE"></a><div class="brand-sub">回帰遊戯<small>HUMAN EXPEDITION</small></div>${live()&&view==='run'?`<div class="header-hp"><span>♥</span> ${Math.max(0,r.hp)}<small>/ ${r.maxHp}</small><i style="--fill:${r.hp/r.maxHp*100}%"></i></div><div class="gold">◉ ${r.gold}<small>G</small></div><div class="wallet">${COLORS.map(c=>gem(c,r.elements[c])).join('')}</div>`:`<div class="header-caption">記録は、次の旅へ。</div><span class="points">✧ ${s.profile.points} pt</span>`}<div class="header-tools">${btn(icon('book'),'deck','aria-label="デッキ"','icon-btn')}${btn('？','help','','icon-btn')}${btn('≡','settings','','icon-btn')}</div></header>`;}
function progressLabel(r){
 const phase={map:'探索中',gather:'採取中',merchant:'商人',battle:'戦闘中',reward:'報酬選択',result:'帰還の手続き',event:NODES[r.event?.type]?.name};
 return `${region(r).name}　${r.row}/${lastRow(r)}段　${phase[r.phase]||'探索中'}`;
}
function confirmRestart(r){
 const saved=[...(r.selection||[]).map(id=>C[id].name),...(r.relicSelection||[]).map(id=>R[id].name)];
 const note=saved.length?'選択済みの記録も保存します。<br>'+saved.join('、'):'今回の旅でまだ保存していないカードやレリックは持ち越せません。';
 show('最初から始めますか？',`<div class="restart-check">
   <strong>${progressLabel(r)}</strong>
   <p>今の旅を終了し、第一境域の3段マップから出発します。今の旅には戻れません。</p>
   <p>人間ポイントと解禁済みの記録は残ります。${note}</p>
   <div>${btn('キャンセル','close','','secondary')}${btn('最初から出発する','confirm-start','','primary')}</div>
 </div>`);
}
function camp(){return titleScreen(s.profile,live()?progressLabel(s.run):null,owner);}
function prepare(){const cap=caps(s.profile);return `<main class="prepare"><div class="page-title"><p class="eyebrow">CHOOSE YOUR BEGINNING</p><h1>始まりの6枚。</h1><p>アチューンは必須。6〜${cap.slots}枚、同名2枚まで。枠を選び、下の候補で交換。</p></div><div class="loadout">${loadout.map((id,i)=>`<div>${card({...baseCard(id),uid:String(i)},{action:'loadout-slot',selected:swap===i,width:133,caption:i===0?'必須':`枠 ${i+1}`})}${i>0&&loadout.length>6?btn('外す','remove-loadout',`data-index="${i}"`,'quiet'):''}</div>`).join('')}${loadout.length<cap.slots?btn('＋ 枠を追加','add-slot','','empty-slot'):''}</div><div class="prepare-bottom"><section><div class="section-head"><h2>交換できる記録</h2><small>保存されたカードは初期性能で登場</small></div><div class="collection-row">${s.profile.cards.filter(x=>x!=='attune').map(id=>btn(art(C[id].art)+`<span>${C[id].name}<small>${C[id].cost}マナ · ${COLOR[C[id].color].name}</small></span>`,'replace-loadout',`data-id="${id}"`,'mini-card')).join('')}</div><h3>開始レリック ${equipped.length}/${cap.relic}</h3><div class="relic-choices">${s.profile.relics.map(id=>btn(art(R[id].art)+`<span>${R[id].name}<small>${R[id].text}</small></span>`,'equip-start',`data-id="${id}" aria-pressed="${equipped.includes(id)}"`,equipped.includes(id)?'selected':'')).join('')||'<p class="muted">旅の終わりにレリックを持ち帰ると、ここで装備できる。</p>'}</div></section><aside><p>無属性3個・100G・HP35<br>${live()?'出発を確定するまで、今の旅に戻れます。':'戦闘中に市場は出現しない。'}</p>${btn('この構築で出発する →','start','','primary big')}${btn('戻る','home','','quiet')}</aside></div></main>`;}
function mapMarkup(){const r=s.run,next=routes(r);const end=lastRow(r),links=[];for(let row=0;row<end;row++)for(const a of r.map[row])for(const b of r.map[row+1])if(connected(a,b))links.push(`<line x1="${10+a.col*20}" y1="${100-a.row*100/end}" x2="${10+b.col*20}" y2="${100-b.row*100/end}" class="${r.visited.includes(a.id)&&r.visited.includes(b.id)?'traversed':''}"/>`);return `<div class="route-map" style="--rows:${end}"><svg class="route-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${links.join('')}</svg>${[...r.map].reverse().map(row=>`<div class="map-row">${[0,1,2,3,4].map(col=>{const n=row.find(n=>n.col===col);if(!n)return'<span></span>';const current=n.id===r.row+':'+r.col,available=next.some(x=>x.id===n.id),visited=r.visited.includes(n.id);return `<button class="map-node ${n.type} ${current?'current':''} ${available?'available':''} ${visited?'visited':''} ${n.id===r.blocked?'blocked':''}" data-act="node-info" data-id="${n.id}" aria-label="${n.row}段目 ${NODES[n.type]?.name||'出発'}${available?' 選択可能':''}" title="${NODES[n.type]?.name||'出発'}">${icon(n.type==='start'?'gem':NODES[n.type].glyph)}${current?'<i></i>':''}<span>${n.type==='start'?'出発':n.type==='boss'?'BOSS':NODES[n.type].name}</span></button>`;}).join('')}</div>`).join('')}</div>`;}
function mapScreen(){return journey(s.run,{btn,icon,art,reservationNote});}
function overview(r) {
  show('全体マップ',`<div class="atlas">${mapMarkup()}</div>
    <div class="atlas-key"><span>◆ 現在地</span><span>青白い光が次の道</span>${btn('マスの一覧','legend','','quiet')}</div>
    <div class="atlas-info" aria-live="polite">マスを選んで内容を確認できます。</div>`);
}
function inspectNode(r,id) {
  const n=r.map.flat().find(node=>node.id===id), d=NODES[n?.type];
  const detail=overlay.querySelector('.atlas-info');
  if(!n||!detail)return;
  const enemy=encounter(r,n);
  detail.innerHTML=`<div><b>${enemy?enemy.name+'　HP '+enemy.hp:d?.name||'出発'}　${n.row}段目・${n.col+1}列</b><p>${n.type==='boss'?'デッキは公開済みのカードのみ確認可能。'+enemy.pattern.map(p=>p.name).join(' → '):n.type==='elite'?'配下を率いる精鋭。戦闘開始時から敵の山札を選ぶと全構成を確認できる。':d?.desc||region(r).title}</p></div>
    ${n.id===r.blocked?'封鎖中':routes(r).some(x=>x.id===id)?btn('この道を進む','move',`data-id="${id}"`,'primary'):''}`;
}
function belongings(r) {
  return inventory(r)+elementStock(r)+`<div class="visit-items"><h3>ルーン研究 Lv.${r.runeLevel}</h3>
    <p>経験 ${r.runeXP}/${(r.runeLevel+1)*4}　最大マナ ${4+r.runeLevel}</p>
    <h3>レリック　${r.relics.length}</h3>
    ${r.relics.map(id=>`<div>${art(R[id].art)}<span>${R[id].name}<small>${R[id].text}</small></span></div>`).join('')||'<p>遺物庫や商人から入手できます。</p>'}
  </div>`;
}
function reservationNote(r){
 const o=r.hold,p=price(r,o);
 return `<div class="held-note"><span>予約中　${offerInfo(o).name}</span>${priceLabel(p)}</div>`;
}
function offerInfo(o){if(o.kind==='card')return {name:C[o.id].name,art:C[o.id].art,text:C[o.id].text,tag:'カード'};if(o.kind==='permanent')return{name:COLOR[o.id].name+'の永続エレメンタル',art:'ATTUNE_MANAFLOW',text:'この旅の間、同色のエレメンタルで払う個数を毎回1個減らす。',tag:'永続割引'};if(o.kind==='relic')return {...R[o.id],tag:'遺物（レリック）'};if(o.kind==='item')return {...ITEMS[o.id],tag:'道具'};return{name:'記録の整理',art:'ATTUNE_DISSECTION',text:'アチューン以外の1枚を除去。6枚未満にはできない。',tag:'カード除去'};}
function market(){const r=s.run,cost=rerollCost(r);return `<aside class="market"><div class="market-title">${art('MERCH1')}<div><p class="eyebrow">WANDERING MERCHANT</p><h2>境界の商人</h2><small>${region(r).name}・${r.row}段目　訪問 ${r.visits} 回目</small></div></div><div class="market-status"><span>購入 ${r.buys}/2</span><span>${r.reservedThisTurn?'予約済み・今回は購入不可':'買い物で探索時間は進まない'}</span></div><div class="stock">${r.shop.map(o=>{const d=offerInfo(o),p=price(r,o);return `<button class="offer ${o.sold?'sold':''} ${affordable(r,o)?'affordable':''} ${o.held?'reserved':''}" data-act="offer" data-uid="${o.uid}" ${o.sold?'disabled':''}><div class="offer-art">${art(d.art)}${o.kind==='permanent'?gem(o.id,1,true):''}</div><div class="offer-copy"><small>${o.sold?'SOLD':o.held?'予約品':d.tag}</small><strong>${d.name}</strong><div class="offer-price">${priceLabel(p)}</div></div>${affordable(r,o)&&!o.sold&&!r.reservedThisTurn&&r.buys<2?'<span class="canbuy">購入可</span>':''}</button>`;}).join('')}</div>${btn('品ぞろえを変える · '+(cost?cost+'G':'無料'),'reroll',cost&&r.gold<cost?'disabled':'','secondary reroll')}<p class="market-tip">${laterShop(r)?'購入前なら1品を次の商人まで予約できる。予約料20G、足りない場合は30Gを支払う。':'この旅で最後の商人。予約はできない。'}</p></aside>`;}
function inventory(r,selling=false){
 return `<div class="visit-items"><h3>道具　${r.items.length}/2</h3>${r.items.map(it=>`<div>${art(ITEMS[it.id].art)}<span>${ITEMS[it.id].name}<small>${ITEMS[it.id].text}</small></span>${it.id==='potion'?btn('使う','use-item',`data-uid="${it.uid}"`,'quiet'):''}${selling?btn('売る 5G','sell-item',`data-uid="${it.uid}"`,'secondary'):''}</div>`).join('')||'<p>道具はまだない。</p>'}<h3>永続エレメンタル</h3><div class="discounts">${COLORS.map(c=>gem(c,r.permanent[c],true)).join('')}</div></div>`;
}
function merchantScreen(){
 const r=s.run;
 return `<main class="shop-visit"><div class="shop-counter">${art('MERCH1','merchant-portrait')}<div class="counter-copy"><p class="eyebrow">TRAVELLING MERCHANT</p><h1>旅の支度</h1><p>${r.reservedThisTurn?'予約を受け付けた。次に商人を訪れたときに購入できる。':r.shop.some(o=>o.held&&!o.sold)?'予約品の取り置きは今回まで。店を出る前に購入しよう。':r.stage<=4?'カードはゴールド、遺物はエレメンタルで購入できる。':'一部のカードはエレメンタル、一部の遺物はゴールドで購入できる。'}</p></div>${inventory(r,true)}</div>${market()}<footer>${btn('デッキを見る','deck','','quiet')}${btn('店を出て探索へ →','leave-shop','','primary big')}</footer></main>`;
}
function eventScreen(){const r=s.run,e=r.event,d=NODES[e.type];let body='';if(e.type==='forge')body=`<p>1枚につき今回の旅で2回まで。持ち帰ると初期性能に戻る。</p><div class="forge-deck">${r.deck.map(c=>card(c,{width:108,action:'forge-card',selected:selected===c.uid,dim:c.up>=2,caption:C[c.id].name})).join('')}</div>${selected?`<div class="event-actions">${Object.entries(UPGRADES).map(([k,v])=>btn(`<b>${v.name}</b><small>${v.text}</small>`,'event-upgrade',`data-kind="${k}" ${k==='power'&&!C[r.deck.find(c=>c.uid===selected).id].polishable?'disabled':''}`,'option')).join('')}</div>`:'<p class="hint">強化するカードを選ぶ</p>'}${btn('今回は見送る','event', 'data-choice="skip"','quiet')}`;
else if(e.type==='observe')body=`<p>再現する記録を一つ選ぶ。選んだカードはデッキに加わる。</p><div class="event-card-row">${e.options.map(id=>`<article>${card(baseCard(id),{width:140,action:'event-card'})}<h3>${C[id].name}</h3><p>${C[id].text}</p></article>`).join('')}</div>`;
else if(e.type==='treasure')body=`<p>今回の旅で働く遺物を、一つ選ぶ。</p><div class="event-actions">${e.options.map(id=>btn(art(R[id].art)+`<b>${R[id].name}</b><small>${R[id].text}</small>`,'event-relic',`data-id="${id}"`,'option relic-option')).join('')||btn('25Gを受け取る','event','','primary')}</div>`;
else if(e.type==='town')body=`<p>${{festival:'灯りの下に人が集まる。旅の話が、次の機会を連れてくる。',caravan:'商隊が広げた布の上で、五色の結晶が静かに光る。',alliance:'言葉も育ちも違う旅人たち。共に歩く理由は、ひとつあればいい。'}[e.town]}</p><div class="event-actions">${btn('<b>仕事を手伝う</b><small>25Gを得る</small>','event','data-choice="work"','option')}${btn('<b>祭りの食卓</b><small>HPを8回復</small>','event','data-choice="rest"','option')}${e.town==='alliance'?['goblin','elf','mage'].map(id=>btn(`<b>${C[id].name}と同行</b><small>15G・カードを1枚追加</small>`,'event','data-choice="ally" data-id="'+id+'"','option')).join(''):COLORS.map(c=>btn(gem(c,1,true)+`<b>${COLOR[c].name}の結晶を譲り受ける</b><small>20G・永続エレメンタル+1</small>`,'event',`data-choice="trade" data-color="${c}"`,'option')).join('')}</div>`;
else if(e.type==='rest')body=`<p>火を囲み、傷を休める。HPを15回復する。</p><div class="event-value">♥ ${r.hp} → ${Math.min(r.maxHp,r.hp+15)}</div>${btn('休む','event','','primary big')}`;
else if(e.type==='heal')body=`<p>30Gを支払い、HPを50回復する。</p><div class="event-value">♥ ${r.hp} → ${r.maxHp}</div>${btn('治癒を受ける · 30G','event',r.gold<30?'disabled':'','primary big')}${btn('立ち去る','event','data-choice="skip"','quiet')}`;
else if(e.type==='rune')body=`<p>古い文字の組み合わせに、新しい読み方を見つけた。</p><div class="event-value">RUNE Lv.${r.runeLevel}</div><p>経験+2。25%で+3。次のレベルまで ${Math.max(0,(r.runeLevel+1)*4-r.runeXP)}。<br>レベルごとに最大マナ+1。上限Lv.3。</p>${btn('記録を読み解く','event','','primary big')}`;
else if(e.type==='casino')body=`<p>10Gを賭けて六面ダイスを振る。</p><div class="dice-table">${[0,0,10,20,30,50].map((n,i)=>`<span>${i+1}<b>${n}G</b></span>`).join('')}</div><p>表示額を受け取る。参加費10Gは先に支払う。</p>${btn('賽を振る · 10G','event',r.gold<10?'disabled':'','primary big')}${btn('立ち去る','event','data-choice="skip"','quiet')}`;
return `<main class="event-stage"><div class="event-backdrop">${art(d.art)}</div><section class="event-panel"><p class="eyebrow">ENCOUNTER · ${r.stage}-${r.row}</p><h1>${d.name}</h1>${body}</section></main>`;}
function prepareNextBoard(){
  const upcoming=['map','reward'].includes(s.run?.phase)
    &&routes(s.run).some(n=>['battle','elite','boss'].includes(n.type));
  if(view==='prepare'||upcoming||s.run?.phase==='battle')return stageBoard();
  discardBoard();
}
// Bind the inert board while the save is in flight. Only its two read
// methods can see the provisional run. Inputs and the reveal wait for both.
let pendingRun;
async function prepareEncounter(next){
  pendingRun=next.run;
  const saved=persist(next);
  try{
    const [reveal]=await Promise.all([startBoard(),saved]);
    return reveal;
  }finally{
    pendingRun=undefined;
    // A renderer failure must not enable Resume before the write settles.
    await saved;
  }
}
async function enterBattle(transition,ready=startBoard()){
  try{
    const [reveal,animated]=await Promise.all([ready,transition]);
    view='run';
    render();
    reveal(animated===true);
  }catch(error){
    if(!s)return; // persist() already replaced the route with the sync error.
    view='camp';
    render();
    toast(error.message);
  }
}
// The isolated multiplayer view owns its DOM and WebGL resources. Only this
// window is allowed to advance the run or commit a save.
window.expeditionDuel={
 connect:connectBoard,
 snapshot:()=>clone((pendingRun??s.run).battle.game),
 info(){
   const r=pendingRun??s.run,b=r.battle,move=intent(r);
   const forecast=[move.name,move.damage?'本体攻撃 '+move.damage:'',move.shield?'防壁 '+move.shield:'',move.spawn?'増援を試みる':''].filter(Boolean).join('　');
   return {owner,kind:b.kind,attack:move.damage,
     relics:r.relics.map(id=>({...R[id],count:b.triggers?.[id]||0})),stage:({battle:'通常戦',elite:'精鋭戦',boss:'BOSS'})[b.kind]+'　 第'+b.round+'ラウンド',
     forecast:'予告　'+forecast,items:r.items.map(item=>({...ITEMS[item.id],uid:item.uid}))};
 },
 async submit(action){
   if(!owner||busy||view!=='run')throw Error('この画面では操作できません');
   busy=true;
   try{
     const {next,result}=duelStep(s,structuredClone(action));
     if(next.run.phase==='reward'){
       // Fetch the three prints during the save and final attack playback.
       for(const id of next.run.reward.cards)new Image().src='/art/cards/'+C[id].art+'.webp';
     }
     await persist(next);
     return clone(result);
   }finally{busy=false;}
 },
 leave(){if(!busy){view='camp';render();}},
 async finish(){
   if(busy||view!=='run'||!s||s.run.phase==='battle')return;
   if(s.run.phase!=='reward'){sound('defeat',muted);render();return}
   const board=document.querySelector('.expedition-duel:not([inert])');
   if(!board){render();return}
   busy=true;
   try{
     render({keepBoard:true});
     await playSilverFan(app,board,muted).catch(error=>console.warn('銀扇の演出を省略',error));
   }finally{
     busy=false;
     prepareNextBoard();
   }
 }
};
function rewardScreen(){
 const r=s.run, kind=r.reward.kind, clear=kind==='boss', stage=region(r), next=STAGES[r.stage];
 const recovery=Math.min(12,r.maxHp-r.hp);
 const subtitle=next?`次は${next.name}「${next.title}」 · 最短${next.rows.length+1}手${recovery?' · HP＋'+recovery+'回復':''}`:'最後の報酬を選んで、旅の記録を持ち帰ろう。';
 const extra=[r.reward.bonusGold&&`${R.bounty.name} ＋${r.reward.bonusGold}G`,r.reward.recovery&&`${R.moss.name} HP＋${r.reward.recovery}`].filter(Boolean);
 const skipHeal=r.relics.includes('ration')?Math.min(5,r.maxHp-r.hp):0;
 const prizes=`${clear?70:kind==='elite'?50:25}G　${COLOR[r.reward.element].name}${kind==='elite'?'の永続エレメンタル ＋1':'エレメンタル ＋2（所持上限12）'}`;
 return `<main class="reward${clear?' gate-reward':''}">
   ${clear?`<div class="gate-banner" style="--scene:url('/art/cards/${r.battle.enemy.art}.webp')">
     <div class="gate-seals" aria-label="全5境域のうち${r.bosses}つ踏破">${STAGES.map((x,i)=>`<i class="${i<r.bosses?'won':''}" title="${x.title}">${i===r.stage-1?icon('crown'):''}</i>`).join('')}</div>
     <h1>${stage.name}　踏破</h1>
     <p>${stage.title}　·　探索 ${r.turn}手${r.stageSpeed!=null?'　·　速攻 ＋'+r.stageSpeed+'pt':''}</p>
     <strong>${subtitle}</strong>
   </div>`:`<p class="eyebrow">VICTORY · ${r.battle.round} ROUNDS</p><h1>次の一手を、手に入れた。</h1>`}
   <p>${prizes}</p>
   ${extra.length?`<p>${extra.join('　')}</p>`:''}
   <div class="reward-cards">${r.reward.cards.map(id=>`<article>${card(baseCard(id),{width:164,action:'reward',caption:C[id].name})}<p>${C[id].text}</p></article>`).join('')}</div>
   ${btn(`カードを取らず、10Gを得る${skipHeal?'・HP＋'+skipHeal:''} →`,'reward-skip','','secondary')}
   <p class="small muted">${clear?'カード1枚か10Gを選んで'+(next?'次の境域へ。':'結果へ。'):'デッキを厚くするか、今の組み合わせを保つか。'}</p>
 </main>`;
}
function resultScreen(){const r=s.run,cap=caps(s.profile),available=[...new Set(r.deck.map(c=>c.id))].filter(id=>!s.profile.cards.includes(id)),relics=r.relics.filter(id=>!s.profile.relics.includes(id));return `<main class="result"><div class="result-title"><p class="eyebrow">${r.reason==='clear'?'EXPEDITION COMPLETE':'RETURN TO THE BEGINNING'}</p><h1>${r.reason==='clear'?'全'+r.bosses+'境域を踏破した。':r.reason==='death'?'命は尽きても、記録は残る。':'旅の記録を、次の始まりへ。'}</h1><div class="result-stats"><span>人間ポイント<b>+${r.result.points}</b></span><span>探索ターン<b>${r.totalTurns}</b></span><span>勝利<b>${r.wins}</b></span><span>ボス踏破<b>${r.bosses}/${r.campaign||2}</b></span></div></div><section><h2>カードを持ち帰る <small>${r.selection.length}/${cap.save}</small></h2><p>強化を外した初期性能で、次回の編成候補になる。既存の保存記録は消えない。</p><div class="save-cards">${available.map(id=>card(baseCard(id),{width:126,action:'save-card',selected:r.selection.includes(id),caption:C[id].name})).join('')||'<p class="muted">新しいカードはありません。人間ポイントは受け取れます。</p>'}</div><h2>レリックを持ち帰る <small>${r.relicSelection.length}/1</small></h2><div class="relic-choices">${relics.map(id=>btn(art(R[id].art)+`<span>${R[id].name}<small>${R[id].text}</small></span>`,'save-relic',`data-id="${id}"`,r.relicSelection.includes(id)?'selected':'')).join('')||'<p class="muted">新しいレリックはありません。</p>'}</div>${btn('選んだ記録を残して帰還 →','return','','primary big')}</section></main>`;}
function render({keepBoard=false}={}){if(!s)return;document.body.classList.toggle('in-battle',s.run?.phase==='battle'&&view==='run');let body;if(view==='camp')body=camp();else if(view==='prepare')body=prepare();else if(!live()){view='camp';body=camp();}else{const phase=s.run.phase;if(phase==='map')body=mapScreen();else if(phase==='gather')body=gatherScreen();else if(phase==='merchant')body=merchantScreen();else if(phase==='battle')body='';else if(phase==='event')body=eventScreen();else if(phase==='reward')body=rewardScreen();else body=resultScreen();}unmountTitle?.();
unmountTitle=undefined;
app.innerHTML=(view==='camp'||(view==='run'&&s.run?.phase==='battle')?'':header())+body;
if(view==='camp')unmountTitle=mountTitle(app.querySelector('.chronicle'));
if(!keepBoard&&(view!=='run'||s.run?.phase!=='battle'))prepareNextBoard();
app.dataset.phase=s.run?.phase||'camp';app.dataset.view=view;bindRoad(app.querySelector('.road-table'));if(!owner)app.insertAdjacentHTML('afterbegin','<div class="readonly">ほかのタブで開いています。このタブは閲覧専用です。</div>');}
async function cmd(type,a={}){if(busy||!owner)return false;busy=true;const old=s;try{const next=apply(s,type,a);
if(type==='MOVE'&&next.run.phase==='battle'){
  close();gather=[];target=null;selected=null;
  sound('draw',muted);
  const {frame}=stageBoard();
  const ready=prepareEncounter(next);
  const transition=playSilverSlash(a.id,frame,ready,muted)
    .catch(error=>console.warn('銀閃の演出を省略',error));
  await enterBattle(transition,ready);
  return true;
}
await persist(next);target=null;selected=null;close();
if(type==='MOVE'){
  gather=[];
  sound('draw',muted);
  try{await advanceRoad(s.run,a.id,{art,icon});}catch(error){console.warn('進路の演出を省略',error);}
}
if(['START','MOVE','REWARD','EVENT','LEAVE_SHOP','LEAVE_GATHER','GATHER'].includes(type)){view='run';window.scrollTo(0,0);}if(type==='COMMIT_RETURN')view='camp';render();if(['BUY','EVENT','GATHER'].includes(type))sound(type==='BUY'?'buy':'click',muted);if(s.run?.phase==='reward'&&old.run?.phase!=='reward')sound('victory',muted);if(s.run?.phase==='result'&&old.run?.phase!=='result')sound(s.run.reason==='clear'?'victory':'defeat',muted);if(type==='GATHER'&&s.run.relics.includes('spring'))toast(`${R.spring.name}　＋6G　HP＋${s.run.hp-old.run.hp}`);if(type==='BUY'){const o=old.run.shop.find(o=>o.uid===a.uid);toast(o.kind==='permanent'?COLOR[o.id].name+'の永続エレメンタルを獲得。同色の購入費用−1。':offerInfo(o).name+'を獲得した');}if(s.run?.notice&&s.run.notice!==old.run?.notice)toast(s.run.notice);return true;}catch(e){toast(e.message);return false;}finally{busy=false;}}
let focusBefore;function show(title,html){focusBefore=document.activeElement;modal=title;overlay.innerHTML=`<div class="modal-scrim"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${title}</h2>${btn('×','close','','close')}</div>${html}</section></div>`;overlay.querySelector('button')?.focus();}
function close(){modal=null;overlay.innerHTML='';focusBefore?.isConnected&&focusBefore.focus();}
function findCard(id){return s.run?.deck.find(c=>c.uid===id)||baseCard(id);}
function detail(id){
 const c=findCard(id),d=C[c.id];if(!d)return;
 const type={monster:'モンスター',spell:'魔法',trap:'罠',quest:'クエスト',starter:'初期カード'}[d.kind];
 const passives=d.passives.map(key=>`<p><b>${PASSIVES[key].ja.name}</b>　${PASSIVES[key].ja.desc}</p>`).join('');
 show(d.name,`<div class="card-detail">${card(c,{width:210,action:'noop'})}<div><p class="eyebrow">${COLOR[d.color].name} · ${type}</p><p>${textFor(c)}</p>${passives}<p>使用 ${stats(c).cost} マナ<br>強化 ${c.up||0}/2</p></div></div>`);
}
function deckModal(){const current=live()&&view==='run';const deck=current?s.run.deck:s.profile.cards.map(baseCard);show(current?'今回のデッキ · '+deck.length+'枚':'保存された記録',`<div class="deck-modal">${deck.map(c=>`<article>${card(c,{width:113})}<p>${textFor(c)}</p></article>`).join('')}</div>`);}
function elementStock(r){
 return `<div class="visit-items"><h3>エレメンタル　${Object.values(r.elements).reduce((a,b)=>a+b,0)}/12</h3>
 <div class="element-stock">${COLORS.map(c=>`<span>${gem(c,r.elements[c])}${discardButton(r,c)}</span>`).join('')}</div></div>`;
}
function discardButton(r,c){
 return btn('所持−1','discard-element',`aria-label="${COLOR[c].name}を1個手放す" data-color="${c}" ${r.elements[c]?'':'disabled'}`,'quiet discard-element');
}
function gatherScreen(){
 const r=s.run,stage=region(r),total=Object.values(r.elements).reduce((a,b)=>a+b,0);
 const gate=gateForecast(r),after=gateForecast(r,1),stronger=after.level>gate.level;
 const shortage=Math.max(0,total+3-12);
 const note=shortage?`「所持−1」であと${shortage}個分の空きを作ってください。`:
   gather.length===3?'3色を選択しました。採取すると探索に戻ります。':
   `あと${3-gather.length}色選択　・　選んだ色はもう一度押すと外せます`;
 return `<main class="spring">
   ${art(NODES.gather.art,'spring-landscape')}
   <section class="spring-panel" aria-label="エレメンタルの採取">
     <div class="spring-meta">${stage.name}　${stage.title}<span>探索 ${r.turn}手</span></div>
     <h1>エレメンタルの泉</h1>
     <p>採取はこの泉で1回だけ。異なる3色を1個ずつ集めます。${r.relics.includes('spring')?'泉守の水筒でHPを4回復し、6Gを得ます。':''}</p>
     ${r.hold?reservationNote(r):''}
     <div class="gather-picks">${COLORS.map(c=>{
       const picked=gather.includes(c);
       return `<div style="--tone:${COLOR[c].hex}">
        ${btn(`${icon('gem')}<b>${COLOR[c].name}</b><small>所持 ${r.elements[c]}</small>`,'gather-add',
          `data-color="${c}" aria-pressed="${picked}" ${!picked&&gather.length===3?'disabled':''}`)}
        ${discardButton(r,c)}</div>`;
     }).join('')}</div>
     <div class="spring-selection">
       <span>所持 ${total}/12</span>
       ${Array.from({length:3},(_,i)=>gather[i]?btn(icon('gem'),'gather-remove',`style="--tone:${COLOR[gather[i]].hex}" aria-label="${COLOR[gather[i]].name}を選択から外す" data-index="${i}"`):'<i></i>').join('')}
       <span>＋${gather.length} 個</span>
     </div>
     <p aria-live="polite" class="${shortage?'warning':''}">${note}</p>
     <div class="spring-boss${stronger?' warning':''}">
       ${icon('crown')}<div><b>${stronger?'今回の採取でBOSS強化':(gate.turn+gate.untilNext)+'手目でBOSS強化'}</b>
       <small>到達予想 ${gate.turn} → ${after.turn}手</small></div>
       <div>HP ${gate.hp}${stronger?' → '+after.hp:''}<small>攻撃 ＋${gate.level}${stronger?' → ＋'+after.level:''}</small></div>
     </div>
     <footer>${btn('採取せずに離れる','leave-gather','','secondary')}
     ${btn('採取する　＋1手','gather-confirm',gather.length===3&&!shortage?'':'disabled','primary big')}</footer>
   </section></main>`;
}
function refreshGather(){
 const focus=document.activeElement?.dataset;
 render();
 if(focus?.color)app.querySelector(`[data-act="${focus.act}"][data-color="${focus.color}"]`)?.focus({preventScroll:true});
}
function offerModal(uid){const r=s.run,o=r.shop.find(o=>o.uid===uid);if(!o)return;const d=offerInfo(o),p=price(r,o),reduced=COLORS.reduce((n,c)=>n+(o.elements[c]||0)-p.elements[c],0);show(d.name,`<div class="offer-detail">${o.kind==='card'?card(baseCard(o.id),{width:174,action:'noop'}):art(d.art)}<div><p class="eyebrow">${d.tag}</p><p>${d.text}</p><div class="price-large">${priceLabel(p)}</div>${reduced?`<p class="discount">永続エレメンタルで ${reduced}個軽減</p>`:''}${btn('購入する','buy',`data-uid="${uid}" ${!affordable(r,o)||r.buys>=2||r.reservedThisTurn?'disabled':''}`,'primary')}${btn('次の商人まで予約 · '+(r.gold>=20?'20':'30')+'G','reserve',`data-uid="${uid}" ${!laterShop(r)||r.gold<0||r.buys||r.reservedThisTurn||r.shop.some(x=>x.held&&!x.sold)?'disabled':''}`,'secondary')}<small>1回の訪問で2点まで。予約すると今回は購入できない。</small></div></div>`);}
const battleHelp=`<p>戦闘ではLOREと同じカード効果とパッシブが働く。手札のカードを盤面へドラッグして使う。攻撃は味方から敵へドラッグ。対象を選ぶ効果は盤面の案内に従う。</p><p>基本の初手は5枚。ターン終了時は7枚まで持ち越し、次のターンに2枚引く。通常戦は敵本体のみ。精鋭の山札からはデッキの全構成、BOSSの山札からは公開済みのカードを確認できる。6ラウンド目から敵の本体攻撃が毎回＋2ずつ増す。戦闘中は探索時計が止まる。</p>`;
async function action(act,a){if(busy&& !['close','detail'].includes(act))return;const r=s.run;switch(act){case'noop':break;case'home':view='camp';target=null;selected=null;render();window.scrollTo(0,0);break;
case'resume':case'prepare':{
  if(view!=='camp'||(act==='resume'?!live():!owner))break;
  busy=true;
  try{
    sound(act==='prepare'?'draw':'click',muted);
    if(act==='resume'&&r.phase==='battle'){
      await enterBattle(enterJourney(app.querySelector('.chronicle'),act,()=>{}));
      break;
    }
    await enterJourney(app.querySelector('.chronicle'),act,()=>{
      if(act==='prepare'){
        loadout=[...s.profile.lastLoadout];equipped=[...s.profile.lastRelics];swap=1;
      }
      view=act==='prepare'?'prepare':'run';render();window.scrollTo(0,0);
    });
  }finally{busy=false;}
  break;
}
case'loadout-slot':swap=Number(a.uid);render();break;case'replace-loadout':if(swap===0)return toast('アチューンは必須です');loadout[swap]=a.id;render();break;case'add-slot':swap=loadout.length;loadout.push('scout');render();break;case'remove-loadout':loadout.splice(Number(a.index),1);swap=Math.min(swap,loadout.length-1);render();break;case'equip-start':if(equipped.includes(a.id))equipped=equipped.filter(x=>x!==a.id);else if(equipped.length<caps(s.profile).relic)equipped.push(a.id);else return toast('開始レリック枠がいっぱいです');render();break;case'start':case'confirm-start':{
 if(view!=='prepare')break;
 if(live()&&act==='start'){confirmRestart(r);break;}
 if(act==='confirm-start'&&modal!=='最初から始めますか？')break;
 await cmd('START',{replace:act==='confirm-start',deck:loadout,relics:equipped});break;}case'traveler':show('旅の記録',travelerPage(s.profile));break;case'deck':case'collection':deckModal();break;case'detail':detail(a.uid);break;case'close':close();break;case'overview':overview(r);break;case'inventory':show('持ち物',belongings(r));break;case'leave-shop':await cmd('LEAVE_SHOP');break;case'node-info':inspectNode(r,a.id);break;
case'move':await cmd('MOVE',{id:a.id});break;case'gather-add':{
 const i=gather.indexOf(a.color);
 if(i!==-1)gather.splice(i,1);
 else if(gather.length<3)gather.push(a.color);
 refreshGather();break;
}
case'gather-remove':gather.splice(Number(a.index),1);refreshGather();break;
case'gather-confirm':{
 const colors=gather;
 gather=[];
 if(!await cmd('GATHER',{colors}))gather=colors;
 break;
}
case'leave-gather':await cmd('LEAVE_GATHER');break;
case'discard-element':if(await cmd('DISCARD_ELEMENT',{color:a.color})&&r.phase==='map')show('持ち物',belongings(s.run));break;
case'offer':offerModal(a.uid);break;case'buy':{const o=r.shop.find(x=>x.uid===a.uid);if(o?.kind==='remove')show('除去する記録を選ぶ',`<p>6枚未満にはできない。アチューンは除去不可。</p><div class="deck-modal">${r.deck.filter(c=>c.id!=='attune').map(c=>card(c,{action:'remove-card',width:116,extra:`data-offer="${o.uid}"`})).join('')}</div>`);else await cmd('BUY',{uid:a.uid});break;}case'remove-card':await cmd('BUY',{uid:a.offer,card:a.uid});break;case'reserve':await cmd('RESERVE',{uid:a.uid});break;case'reroll':await cmd('REROLL');break;case'forge-card':selected=a.uid;render();break;case'event-upgrade':await cmd('EVENT',{uid:selected,kind:a.kind});break;case'event-card':show(C[a.uid].name,`<div class="card-detail">${card(baseCard(a.uid),{width:180,action:'noop'})}<div><p>${C[a.uid].text}</p>${btn('この記録を再現する','event',`data-id="${a.uid}"`,'primary')}</div></div>`);break;case'event-relic':await cmd('EVENT',{id:a.id});break;case'event':await cmd('EVENT',a);break;case'use-item':await cmd('ITEM',{uid:a.uid});break;case'sell-item':await cmd('SELL_ITEM',{uid:a.uid});break;case'relic-detail':show(R[a.id].name,`<div class="offer-detail">${art(R[a.id].art)}<p>${R[a.id].text}</p></div>`);break;
case'reward':await cmd('REWARD',{id:a.uid});break;case'reward-skip':await cmd('REWARD',{});break;
case'save-card':{const id=a.uid,ids=r.selection.includes(id)?r.selection.filter(x=>x!==id):[...r.selection,id].slice(-caps(s.profile).save);await cmd('SELECT_SAVE',{cards:ids,relics:r.relicSelection});break;}case'save-relic':await cmd('SELECT_SAVE',{cards:r.selection,relics:r.relicSelection.includes(a.id)?[]:[a.id]});break;case'return':await cmd('COMMIT_RETURN');break;
case'unlocks':show('人間の可能性をひらく',`<p>所持 ${s.profile.points} pt。強さを固定せず、開始時の選択肢を増やす。</p><div class="unlock-list">${UNLOCKS.map(u=>`<div><span>${u.name}<small>${u.requires?'前提：'+UNLOCKS.find(x=>x.id===u.requires).name:'条件なし'}</small></span>${btn(s.profile.unlocks.includes(u.id)?'解禁済み':u.price+' pt','unlock',`data-id="${u.id}" ${s.profile.unlocks.includes(u.id)||s.profile.points<u.price||live()||u.requires&&!s.profile.unlocks.includes(u.requires)?'disabled':''}`,'secondary')}</div>`).join('')}</div>`);break;case'unlock':if(await cmd('UNLOCK',{id:a.id}))action('unlocks',{});break;
case'help':show('探索 → 構築 → 戦闘 → 帰還',`<ol><li>手前の明るい札を1枚選んで進む。奥は2列先までの予告。「全体マップ」で経路と各マスの詳細を確認できる。</li><li>商人ではカードはゴールド、遺物（レリック）はエレメンタルで購入する。第5境域からは一部の商品で支払いが入れ替わる。永続エレメンタルは同色の支払いを毎回軽減する。</li><li>水色の宝石が目印の採取マスでエレメンタルを集める。各マス1回限り。1手で異なる3色を1個ずつ獲得し、探索に戻る。所持上限は12個。「持ち物」でも手放せる。</li><li>移動も採取も1手。戦闘中は探索時計が止まる。各境域のボスは順に7・8・8・10・11手目から強化され、以降2手ごとにボスHP＋5、毎ラウンドの攻撃＋1。</li><li>HPは持ち越し。0で死に戻り。境域を越えるとHPが最大12回復。ボスを5体倒すと踏破。</li><li>帰還時、新しいカードとレリックを選んで保存。カードは初期性能で次の開始デッキへ。</li></ol>${battleHelp}`);break;case'battle-help':show('戦闘の手引き',battleHelp);break;case'legend':show('運命のマス',`<div class="legend-list">${Object.values(NODES).map(n=>`<div>${icon(n.glyph)}<b>${n.name}</b><span>${n.desc}</span></div>`).join('')}</div>`);break;case'settings':show('旅の設定',`${btn(muted?'音を入れる':'音を消す','mute','','secondary')}${btn('保存データを書き出す','export','','secondary')}<p>自動保存。ほかのタブは閲覧専用。旧デモのデータとは別。</p>${live()&&r.phase!=='result'?btn('今回の旅から帰還する','retreat','','danger-btn'):''}`);break;case'mute':muted=!muted;localStorage.setItem('human-muted',String(muted));action('settings',{});break;case'retreat':show('今回の旅を終える',`<p>ここまでの成果を精算して、記録を持ち帰る。進行中の旅は終了する。</p>${btn('帰還して精算する','confirm-retreat','','primary')}`);break;case'confirm-retreat':await cmd('ABANDON');view='run';render();break;case'export':{const blob=new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='lore-human-expedition.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;}}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;e.preventDefault();action(b.dataset.act,b.dataset).catch(err=>toast(err.message));});document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(busy)return;if(modal)close();else if(view!=='camp'){target=null;render();}return;}if(modal){if(e.key==='Tab'){const ns=[...overlay.querySelectorAll('button:not(:disabled),a,input,select')];if(!ns.length)return;const i=ns.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();ns.at(-1).focus();}else if(!e.shiftKey&&i===ns.length-1){e.preventDefault();ns[0].focus();}}return;}});
try{s=migrateCombat(migrateGatherTiles(migrateShops(await readProgress())));owner=await acquire();view='camp';render();window.expeditionStatus={get busy(){return busy;}};}catch(e){storageError(e);}
