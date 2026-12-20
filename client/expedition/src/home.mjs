import {mountHomeAtmosphere} from '../source-reference/home/homeAtmosphere.mjs';
import {mountHomeSeeker} from '../source-reference/home/homeSeeker.mjs';
import {loungeNavGlyph,duelUtilityGlyph,loungeUtilityGlyph} from '../source-reference/home/loungeNavGlyphs.mjs';
import {caps} from './engine.mjs';

const star = '<path d="M0-11 2-2 8 0 2 2 0 11 -2 2 -8 0 -2-2Z"/>';
const crest = `<svg class="chronicle-crest" viewBox="-210 -51 420 106" aria-hidden="true">
  <g stroke="currentColor" stroke-width="1.1">
   <path d="M-205 0H-50L-36 -6M205 0H50L36 -6M-149 4H-65L-53 9H-41M149 4H65L53 9H41"/>
   <path d="M-100 0l10 -4 10 4 -10 4Z M100 0l-10 -4 -10 4 10 4Z"/>
   <circle r="33"/><circle r="29" stroke-dasharray="1 4"/><circle r="24"/>
   <path d="M-41 0Q0 -41 41 0Q0 41 -41 0ZM-32 -31 0 -18 32 -31 18 0 32 31 0 18 -32 31 -18 0Z"/>
   <circle r="14" fill="#12304b" stroke-width="2.4"/>
  </g>
  <g fill="currentColor" stroke="none">
   <path d="M0 -51 5 -26 0 -19 -5 -26Z M0 51 5 26 0 19 -5 26Z M-67 0 -36 -4 -30 0 -36 4Z M67 0 36 -4 30 0 36 4Z"/>
   <g transform="translate(-160 0) scale(.5)">${star}</g><g transform="translate(160 0) scale(.5)">${star}</g>
   <g fill="#eeffff" class="crest-core">${star}</g>
  </g>
</svg>`;

// The armillary's divisions stay sharp at every screen size.
function armillary(){
  const ring=Array.from({length:24},(_,i)=>`<g transform="rotate(${i*15})">
    <path d="M0 -433V-412M-7 -427V-418M7 -427V-418"/>
    ${i%3?'':'<path d="M0 -450L9 -422 0 -392 -9 -422Z M-43 -412L0 -393 43 -412"/><circle cy="-422" r="3" fill="currentColor"/>'}
  </g>`).join('');
  return `<svg class="armillary" viewBox="-480 -480 960 960" aria-hidden="true">
    <circle r="460"/><circle r="449" stroke-dasharray="2 9"/><circle r="437"/>
    <g class="orbit">${ring}<circle r="408"/><circle r="401" stroke-dasharray="1 6" stroke-width="4"/></g>
    <g opacity=".7"><circle r="365"/><circle r="344"/>
      <path d="M-347 -144 144 -347 347 144 -144 347ZM-144 -347 347 -144 144 347 -347 144Z"/>
      <ellipse rx="270" ry="450" transform="rotate(48)"/><ellipse rx="270" ry="450" transform="rotate(-48)"/>
    </g>
  </svg>`;
}

function pathChoice(act,label,detail,disabled) {
  return `<button class="journey-choice" data-act="${act}" aria-label="${label}" ${disabled?'disabled':''}>
    <span class="choice-surface"></span><i></i>
    <span class="choice-copy"><b>${label}</b><small ${act==='resume'?'class="save-summary"':''}>${detail}</small></span>
    <i></i></button>`;
}
const sleeve='./source-reference/home/sleeve-astral.webp';
function leaf(pos){
  return `<div class="drift-card ${pos}"><span><img src="${sleeve}" alt="" draggable="false"></span></div>`;
}

export function titleScreen(p,progress,owner){
  const start=pathChoice('prepare','最初から','第一境域　灯の消えた街道',!owner);
  const resume=pathChoice('resume','続きから',progress||'中断中の旅なし',!progress);
  return `<main class="camp chronicle" data-choice="${progress?'resume':'prepare'}">
    <div class="reading-room" aria-hidden="true"></div>
    <div class="ink-shadow"></div>
    <div class="sky-orbit">${armillary()}</div>
    <div class="figure-plane">
      ${leaf('far-page')}${leaf('high-page')}
      <div class="seeker-live"></div>
      ${leaf('near-page')}${leaf('edge-page')}
    </div>
    <div class="room-falloff"></div>
    <header class="title-top">
      <img src="/art/brand/lore-logo-transparent.webp" alt="LORE" class="home-wordmark">
      <div class="title-tools">
        <button data-act="help" aria-label="遊び方" title="遊び方">${duelUtilityGlyph('help')}</button>
        <button data-act="settings" aria-label="設定" title="設定">${loungeUtilityGlyph('settings')}</button>
      </div>
    </header>
    <section class="title-play">
      <div class="game-title">
        ${crest}
        <h1>回帰遊戯</h1>
        <p><span>人間の旅</span></p>
      </div>
      <nav class="home-actions" aria-label="旅を選ぶ">${progress?resume+start:start+resume}</nav>
    </section>
    <nav class="chronicle-nav" aria-label="旅の記録">
      <button data-act="traveler">${loungeNavGlyph(6)}<span>旅の記録</span></button>
      <button data-act="collection">${loungeNavGlyph(2)}<span>保存庫</span></button>
      <button data-act="unlocks">${loungeNavGlyph(3)}<span>人間の解禁</span><small>${p.points} pt</small></button>
    </nav>
  </main>`;
}

export function travelerPage(p){
  const cp=caps(p);
  const last=p.lastResult;
  return `<div class="traveler-index">
    <h3>人間　·　異色の連携</h3>
    <p>戦闘ごとに、初めて使う色のカードで本体の防壁＋2。</p>
    <dl>
      <dt>出発時</dt><dd>HP 35　100 G　無属性 ×3</dd>
      <dt>カードの記録</dt><dd>${p.cards.length}枚</dd>
      <dt>レリック</dt><dd>${p.relics.length}個</dd>
      <dt>開始デッキ</dt><dd>最大${cp.slots}枚</dd>
      <dt>帰還した旅</dt><dd>${p.runs}回</dd>
      <dt>最高踏破数</dt><dd>${p.best} / 5 境域</dd>
    </dl>
    <p>${last?'前回の旅　'+({clear:'全境域踏破',death:'死に戻り',retreat:'帰還'}[last.reason])+'　＋'+last.points+' pt':'最初のボスまで最短3手。旅の進行は自動保存されます。'}</p>
  </div>`;
}

export function mountTitle(host){
  const stopAtmosphere=mountHomeAtmosphere(host.querySelector('.reading-room'));
  const stopSeeker=mountHomeSeeker(host.querySelector('.seeker-live'));
  const actions=host.querySelector('.home-actions');
  const choices=[...actions.querySelectorAll('button:enabled')];
  const current=host.dataset.choice;
  const lifetime=new AbortController();
  const options={signal:lifetime.signal};
  for(const option of choices){
    const select=()=>{host.dataset.choice=option.dataset.act;};
    option.addEventListener('pointerenter',select,options);
    option.addEventListener('focus',select,options);
  }
  actions.addEventListener('pointerleave',()=>{
    host.dataset.choice=actions.querySelector(':focus-visible')?.dataset.act||current;
  },options);
  actions.addEventListener('focusout',()=>{host.dataset.choice=current},options);
  document.addEventListener('keydown',e=>{
    if(document.querySelector('#overlay .modal') || !choices.length || e.altKey || e.metaKey || e.ctrlKey)return;
    const idx=choices.indexOf(document.activeElement);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      choices[idx===-1?0:(idx+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length].focus();
    }
    if(e.key==='Enter'&&document.activeElement===document.body&&!e.repeat){
      e.preventDefault();choices.find(n=>n.dataset.act===host.dataset.choice)?.click();
    }
  },options);
  return ()=>{lifetime.abort();stopSeeker();stopAtmosphere();};
}

// Turn the illustrated sleeve edge-on, then complete the half turn with
// the real Attune card. Both faces pivot on the same screen-space axis.
export async function enterJourney(host,act,open){
  if(!host || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches){
    open();return;
  }
  const start=act==='prepare';
  const page=host.querySelector('.near-page');
  const rect=page.getBoundingClientRect();
  const px=innerWidth*.48,py=innerHeight*.47;
  const outgoing=start?295:150;
  host.classList.add('leaving');
  const fade={duration:outgoing,fill:'forwards',easing:'ease-in'};
  for(const el of host.querySelectorAll('.title-top,.title-play,.chronicle-nav')){
    el.animate([{opacity:1},{opacity:0}],fade);
  }
  if(start){
    page.style.zIndex=4;
    const dx=px-(rect.left+rect.width/2),dy=py-(rect.top+rect.height/2);
    page.animate([
      {transform:getComputedStyle(page).transform},
      {transform:'translate('+dx*.66+'px,'+dy*.66+'px) rotate(-7deg) rotateY(35deg) scale(1.24)',offset:.57},
      {transform:'translate('+dx+'px,'+dy+'px) rotateY(90deg) scale(1.6)'}
    ],{duration:outgoing,fill:'forwards',easing:'ease-in-out'});
  }
  await host.animate([{filter:'brightness(1)'},{filter:'brightness(.35)'}],fade).finished.catch(()=>{});
  open();
  const main=document.querySelector('#app > main');
  main?.animate([{opacity:.22},{opacity:1}],{duration:225,easing:'ease-out'});
  if(!start)return;
  const front=document.querySelector('.loadout [data-act=loadout-slot] .card');
  if(!front)return;
  const target=front.getBoundingClientRect();
  const dx=px-target.left-target.width/2,dy=py-target.top-target.height/2;
  // The horizontal deck scroller clips its children. Fly a copy over the
  // scroller, with the exact same dimensions and printed frame, until landing.
  const flight=document.createElement('div');
  flight.className='cardwrap arrival-face';
  flight.setAttribute('aria-hidden','true');
  flight.style.cssText='--card-w:'+target.width+'px;--card-h:'+target.height+
    'px;left:'+target.x+'px;top:'+target.y+'px';
  flight.append(front.cloneNode(true));
  document.body.append(flight);
  front.style.visibility='hidden';
  try {
    const turn=flight.animate([
    {transform:'translate('+dx+'px,'+dy+'px) perspective(900px) rotateY(-90deg) scale(1.3)',filter:'brightness(1.9)'},
    {transform:'translate('+(dx*.55)+'px,'+(dy*.55)+'px) perspective(900px) rotateY(-24deg) scale(1.14)',filter:'brightness(1.16)',offset:.46},
    {transform:'translate(0,0) perspective(900px) rotateY(0deg) scale(1)',filter:'brightness(1)'}
  ],{duration:360,easing:'cubic-bezier(.23,.46,.35,1)'});
    await turn.finished.catch(()=>{});
  } finally {
    front.style.visibility='';
    flight.remove();
  }
}
