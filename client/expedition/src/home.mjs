import {raceFor,COLOR} from './catalog.mjs';
import {caps} from './engine.mjs';
import {icon} from '../client/icons.mjs';

export function titleScreen(p,progress,owner){
  const start='<button data-act="prepare" '+(owner?'':'disabled')+'>最初から<small>第一境域　灯の消えた街道</small></button>';
  const resume='<button data-act="resume" '+(progress?'':'disabled')+'>続きから<small>'+(progress||'中断中の旅なし')+'</small></button>';
  return `<main class="cel chronicle" data-scene="1" data-choice="${progress?'resume':'prepare'}">
    <div class="cel-tools">
      <button data-act="help" aria-label="遊び方">${icon('help')}</button>
      <button data-act="settings" aria-label="設定">${icon('settings')}</button>
    </div>
    <div class="book-title">
      <h1><picture>
        <source media="(min-width: 850px) and (min-height: 480px)" srcset="/art/brand/return-of-lore-stars-light.png">
        <img src="/art/brand/return-of-lore-stars.png" alt="回帰遊戯" width="1440" height="680" draggable="false" />
      </picture></h1>
    </div>
    <nav class="home-actions" aria-label="旅を選ぶ">${progress?resume+start:start+resume}</nav>
    <nav class="cel-links" aria-label="記録">
      <button data-act="traveler">${icon('book')}<span>図鑑</span></button>
      <button data-act="collection">${icon('archive')}<span>保存庫</span></button>
      <button data-act="unlocks"><span class="unlock-icon">${icon('unlock')}${p.points?`<small>${p.points} pt</small>`:''}</span><span>アンロック</span></button>
    </nav>
  </main>`;
}

export function travelerPage(p){
  const cp=caps(p),race=raceFor(p.lastOrigin)??raceFor('human');
  const last=p.lastResult;
  return `<div class="traveler-index">
    <h3>${race.name}　·　${race.skill}</h3>
    <p>${race.text}</p>
    <dl>
      <dt>出発時</dt><dd>HP ${race.hp}　${race.gold} G　${COLOR[race.color].name}属性 ×${race.amount}</dd>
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
  return ()=>{lifetime.abort();};
}
