import type {App, Screen} from '../router';
import {deckRepresentative, deckStoreForUser} from '../shared/cards';
import {onLangChange} from '../i18n';
import {artUrl} from '../ui/cardArt';
import {loungeText as L} from '../ui/loungeText';
import '../styles/cardHub.css';
import {playCardHubEntrance} from '../ui/cardHubEntrance';

// The outer silver line and the hit area share the same slanted contour.
const outline = [
  [32,0],[192,0],[207,15],[311,15],[326,0],[486,0],[518,32],[518,408],
  [486,440],[297,440],[283,426],[235,426],[221,440],[32,440],[0,408],[0,32],
];
const tileShape = 'polygon(' + outline.map(([x,y]) =>
  ((x + 57 * (1 - y / 440)) / 575 * 100) + '% ' + (y / 440 * 100) + '%'
).join(',') + ')';

const tileFrame = `
  <svg class="card-hub-frame" aria-hidden="true" viewBox="0 0 575 440" preserveAspectRatio="none" fill="none">
    <g transform="matrix(1 0 -.129545 1 57 0)" stroke="currentColor">
      <polygon class="card-hub-edge" points="${outline.join(' ')}"/>
      <path d="M12 107V44L44 12H186L201 27H317L332 12H472L506 46V106M12 357V396L44 428H217L232 413H286L301 428H474L506 396V357" opacity=".9"/>
      <path d="M39 17L17 39L20 20Z M479 17L501 39L498 20Z M17 401L39 423L20 420Z M479 423L501 401L498 420Z" fill="currentColor" stroke="none"/>
    </g>
  </svg>
  <svg class="card-hub-star" aria-hidden="true" viewBox="-18 -18 36 36">
    <path d="M-17 0L0 -17L17 0L0 17Z" fill="var(--lore-action)" stroke="currentColor" stroke-width="1.6"/>
    <path d="M0 -11Q2 -2 11 0Q2 2 0 11Q-2 2 -11 0Q-2 -2 0 -11Z" fill="currentColor"/>
  </svg>`;

export function mountCardHub(app:App):Screen {
  const store=deckStoreForUser(app.user);
  const root=document.createElement('section');
  let stopEntrance=()=>{};
  root.className='card-hub';
  root.style.setProperty('--hub-shape',tileShape);
  const paint=()=>{
    stopEntrance();
    root.setAttribute('aria-label',L('カード','Cards','카드'));
    root.replaceChildren();
    const choices=[
      {label:L('カードリスト','Card List','카드 목록'), caption:'COLLECTION', art:'ELF_HAVEN', go:()=>app.cards()},
      {label:L('デッキ編集','Deck Editor','덱 편집'), caption:'DECK BUILDER', art:deckRepresentative(store.list[store.sel]), go:()=>app.deck()},
    ];
    choices.forEach(({label,caption,art,go})=>{
      const button=document.createElement('button');
      button.className='card-hub-tile'; button.type='button';
      button.innerHTML=`<img src="${artUrl.full(art)}" alt="">
        <span class="card-hub-label"><small aria-hidden="true">${caption}</small><strong>${label}</strong></span>
        ${tileFrame}
        <svg class="card-hub-arrow" aria-hidden="true" viewBox="0 0 32 24" fill="none">
          <path d="M1 12H30M21 3L30 12L21 21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
      button.onclick=go; root.append(button);
    });
  };
  paint(); app.root.append(root);
  stopEntrance=playCardHubEntrance(root);
  const unsubscribe=onLangChange(paint);
  return {destroy:()=>{stopEntrance();unsubscribe();}};
}
