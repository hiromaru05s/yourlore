// The camera and hand-drawn details share the original 1000 x 562 layout.
import {icon} from '../client/icons.mjs';
import {C,COLOR,COLORS} from './catalog.mjs';
import {gateForecast,price,affordable,laterShop,rerollCost} from './engine.mjs';
import {cardHTML,baseCard} from './cards.mjs';

const paths=[
  '0,-49 44,-17 0,49 -44,-17','-31,-23 0,-51 34,-24 27,21 0,49 -30,20',
  '0,-54 34,7 25,32 0,47 -28,33 -35,7','0,-55 31,-10 0,52 -31,-10',
  '-32,-35 14,-50 40,-9 3,51 -36,22'
];
export function crystal(c){
  const p=paths[COLORS.indexOf(c)].split(' ');
  return `<svg class="prism" viewBox="-56 -60 112 120" aria-hidden="true">
    <polygon points="${p.join(' ')}" fill="${COLOR[c].hex}" stroke="#151e31" stroke-width="3"/>
    ${p.map((a,i)=>`<polygon class="facet" points="${a} ${p[(i+1)%p.length]} -8,0" fill="${Number(a.split(',')[1])>12?'#0a143c86':Number(a.split(',')[0])<0?'#fff9df66':'#101b3b29'}"/>`).join('')}
    <path d="M0 -41 L-17 -15 L-10 -16Z" fill="#fffce7" opacity=".8"/>
  </svg>`;
}
export const tools=(bag=false)=>`<div class="cel-tools">
  <button data-act="home">拠点</button>
  <button data-act="deck">${bag?'デッキ':'保存庫'}</button>
  ${bag?'<button data-act="shop-items">持ち物</button>':''}
  <button data-act="help" aria-label="遊び方">${icon("help")}</button><button data-act="settings" aria-label="設定">${icon("settings")}</button></div>`;

export function pack(deck,index,relics,cap){
  const id=deck[index], room=deck.length<cap.slots;
  return `<main class="cel packing" style="--cols:${Math.ceil((deck.length+Number(room))/2)}" data-scene="2">
    ${tools()}
    <div class="pack-head"><h1>旅支度</h1><span>${deck.length} 枚　 ／　 レリック　${relics.length} / ${cap.relic}</span></div>
    <div class="spread">
      ${deck.map((key,i)=>`<div class="folio" style="--order:${i}">
        ${cardHTML({...baseCard(key),uid:String(i)},{action:'loadout-slot',extra:'aria-pressed="'+(index===i)+'"'})}
        ${i===0?'<i class="bound" aria-label="固定"></i>':''}
      </div>`).join('')}
      ${room?'<button class="extra-slot" data-act="add-slot">＋ 追加</button>':''}
    </div>
    <button class="pack-copy" data-act="detail" data-uid="${id}">
      <strong>${C[id].name}</strong><span>${C[id].text}</span>
    </button>
    <div class="cel-bottom">
      <button data-act="swap-menu" ${!index?'disabled':''}>${index?'交換する':'固定枠'}</button>
      ${deck.length>6?`<button data-act="remove-loadout" ${!index?'disabled':''} data-index="${index}">外す</button>`:''}
      <button data-act="relic-menu">レリック</button>
      <span class="pack-stats">HP　35　　 100 G　　 無 × 3</span>
      <button class="commit" data-act="start">出発する</button>
    </div>
  </main>`;
}

export function spring(r,picks,held){
  const total=Object.values(r.elements).reduce((a,b)=>a+b,0), shortage=total+3-12;
  const gate=gateForecast(r), after=gateForecast(r,1),danger=after.level>gate.level;
  return `<main class="cel lake" data-scene="4">
    ${tools(true)}
    <div class="lake-head"><h1>エレメンタルの泉</h1>
      <p aria-live="polite">３色を選ぶ　　 <span id="picked-count">${picks.length}</span> / 3</p>
      ${r.relics.includes('spring')?'<p>泉守の水筒　HP＋4　＋6 G</p>':''}
      ${r.hold?'<p>'+held+'</p>':''}
    </div>
    <div class="stones">${COLORS.map((c,i)=>`<button data-act="gather-add" data-color="${c}" aria-pressed="${picks.includes(c)}"
      style="--tint:${COLOR[c].hex};--order:${i}" ${!picks.includes(c)&&picks.length===3?'disabled':''}>
      <span class="swell"></span><span class="stone">${crystal(c)}</span>
      <span class="hue">${COLOR[c].name}</span><small>所持 ${r.elements[c]}</small>
    </button>`).join('')}</div>
    <div class="cel-bottom">
      <button class="capacity" data-act="sort-elements">所持　${total} / 12</button>
      <span class="forecast ${danger?'warn':''}">到達　${gate.turn} → ${after.turn} 手　　
        ${danger?`ボス強化　HP ${gate.hp} → ${after.hp}　攻撃＋1`:`${gate.turn+gate.untilNext} 手目でボス強化`}</span>
      <button data-act="leave-gather">離れる</button>
      ${shortage>0?`<button class="commit" data-act="sort-elements">あと${shortage}個手放す</button>`:`<button class="commit" data-act="gather-confirm" ${picks.length!==3?'disabled':''}>採取する　＋1手</button>`}
    </div>
  </main>`;
}

function cost(p){
  if(p.gold)return p.gold+' G';
  const key=COLORS.find(k=>p.elements[k]);
  return key?COLOR[key].name+' × '+p.elements[key]:'無料';
}
function preview(r,o,data){
  if(!o)return '';
  const fee=rerollCost(r);
  const d=data(o),reduced=Object.values(o.elements).reduce((n,x)=>x+n,0)-Object.values(price(r,o).elements).reduce((n,x)=>x+n,0);
  const reason=r.reservedThisTurn?'予約済み':r.buys>=2?'購入上限（2点）':!affordable(r,o)?'購入条件不足':'購入する';
  return `<button class="sample"  data-act="offer" data-uid="${o.uid}">
    ${o.id==='compass'?'<span class="needle"></span>':`<img alt="" src="/art/cards/${d.art}.webp">`}
    <span>${reduced?'永続割引 −'+reduced+'　':''}${d.text}</span>
  </button>
  <div class="trade-actions">
    <button class="commit" data-act="buy" data-uid="${o.uid}" ${!affordable(r,o)||r.buys>=2||r.reservedThisTurn?'disabled':''}>${reason}</button>
    <button data-act="offer" data-uid="${o.uid}" ${!laterShop(r)||r.gold<0||r.buys||r.reservedThisTurn||r.shop.some(x=>x.held&&!x.sold)?'disabled':''}>予約</button>
    <button data-act="reroll" ${fee&&r.gold<fee?'disabled':''}>品替え　${fee?fee+' G':'無料'}</button>
    <button data-act="leave-shop">店を出る</button>
  </div>`;
}
export function market(r,data){
  const current=r.shop.find(o=>!o.sold&&o.held)||r.shop.find(o=>!o.sold&&o.kind==='relic')||r.shop.find(o=>!o.sold);
  const stock=COLORS.filter(c=>r.elements[c]).map(c=>COLOR[c].name+' × '+r.elements[c]).join('　');
  return `<main class="cel bazaar" data-scene="3">
    ${tools(true)}
    <div class="vendor">
      <h1>境界の商人</h1>
      <div class="purse">${r.gold} G　　${stock}　　購入 ${r.buys} / 2 ${r.reservedThisTurn?'　予約済み':''}</div>
      <div class="goods">${r.shop.map((o,i)=>`<button data-act="pick-ware" data-uid="${o.uid}" aria-pressed="${o===current}" style="--order:${i}" ${o.sold?'disabled':''}>
        <span>${o.held?(r.reservedThisTurn?'予約中　':'取り置き　'):''}${data(o).name}</span>
        <span>${o.sold?'売切':cost(price(r,o))}</span>
      </button>`).join('')}</div>
      <div class="trade" aria-live="polite">${preview(r,current,data)}</div>
    </div>
  </main>`;
}
export function pickWare(r,uid,data){
  const o=r.shop.find(x=>x.uid===uid&&!x.sold);
  if(!o)return;
  document.querySelectorAll('.goods button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.uid===uid)));
  document.querySelector('.trade').innerHTML=preview(r,o,data);
}
