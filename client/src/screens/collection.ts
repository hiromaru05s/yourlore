import type {App,Screen} from '../router';
import {api} from '../net/api';
import {onLangChange,cardName,esc} from '../i18n';
import {loungeText as l} from '../ui/loungeText';
import {artUrl} from '../ui/cardArt';
import {zoomCard} from '../ui/cardInspection';
import {DB,STARTERS} from '../shared/cards';
import {COLLECTIBLE_STARTERS,collectionProgress,STARTER_SHOP_TARGET as target,STARTER_PRICE,type CollectionState} from '../shared/collection';
import '../styles/collection.css';

export function mountCollection(app:App):Screen {
 const uid=app.user?.id,life=new AbortController();
 const root=document.createElement('section');
 root.className='starterArchive lore-design';
 const labels=[l('すべて','All','전체'),l('未所持','Missing','미보유'),l('不足','Under 8','부족'),l('8枚達成','Complete','완성'),l('本日の販売','On sale','오늘 판매')];
 const card=(id:string)=>({... (STARTERS[id]??DB[id]),uid:id});
 root.innerHTML=`
  <header><h1>${l('コレクション','Collection','컬렉션')}</h1>
    <button class="lds-button" data-action="cards">${l('全カードリスト','All cards','모든 카드')}</button>
    <button class="lds-button" data-action="deck">${l('デッキ編集','Edit deck','덱 편집')}</button>
    <button class="lds-button" data-action="shop" data-variant="primary">${l('ショップ','Shop','상점')}</button>
  </header>
  <div class="archiveStats" role="status"></div>
  <div class="archiveFilter">${labels.map((label,i)=>`<button class="lds-button" data-filter="${i}" aria-pressed="${i===0}">${label}</button>`).join('')}
    <input type="search" aria-label="${l('カード名','Card name','카드명')}" placeholder="${l('カード名で検索','Search cards','카드 검색')}">
  </div>
  <div class="archiveCards"></div>`;
 app.root.append(root);
 const stats=root.querySelector<HTMLElement>('.archiveStats')!;
 const grid=root.querySelector<HTMLElement>('.archiveCards')!;
 const search=root.querySelector('input')!;
 let filter=0,state:CollectionState|undefined,version=0,timer=0;
 function render(){
  if(!state)return;
  const {starterCards:owned,dailyShop:daily}=state;
  const p=collectionProgress(owned);
  stats.innerHTML=`<b>${l('通常スターター','Starters','일반 스타터')}</b>
    <span>${l('発見','Found','발견')} <b>${p.discovered} / ${p.total}</b></span>
    <span>${l('8枚達成','Complete','완성')} <b>${p.complete} / ${p.total}</b></span>
    <span>${l('残り','Needed','남은 수량')} <b>${p.missing}</b></span>`;
  const q=search.value.trim().toLocaleLowerCase();
  grid.innerHTML=COLLECTIBLE_STARTERS.map(id=>{
   const n=owned[id]??0,available=daily?.remaining[id]??0;
   const name=cardName(card(id));
   if(![true,n===0,n<target,n>=target,available>0][filter]||!name.toLocaleLowerCase().includes(q))return '';
   return `<article data-id="${id}" data-empty="${!n}">
     <button class="archiveFace" data-zoom="${id}"><img src="${artUrl.sm(id)}" loading="lazy" alt=""><b>${esc(name)}</b></button>
     <div><span>${l('所持','Owned','보유')} <b>${n}</b></span><span>${n>=target?'✓ '+l('達成','Complete','완성'):l('残り','Need','남은 수량')+' '+(target-n)}</span></div>
     <progress max="${target}" value="${Math.min(target,n)}"></progress>
     ${available>0?`<button class="lds-button" data-variant="primary" data-offer="${id}">${l('本日','Today','오늘')} ×${available}　<img src="/art/lounge/icons/shard-blue.svg" alt="">${STARTER_PRICE}</button>`:
      `<small>${daily?.cards.includes(id)&&n<target?l('本日分売り切れ','Sold out today','오늘 품절'):n>=target?l('コンプリート','Complete','완성'):l('ガチャ・日替わり','Gacha / Daily shop','뽑기 · 일일 상점')}</small>`}
    </article>`;
  }).join('')||`<p>${l('該当するカードはありません','No cards found','해당 카드 없음')}</p>`;
 }
 async function refresh(){
  const v=++version;
  clearTimeout(timer);
  try{
   const data=await api.collection();
   if(life.signal.aborted||v!==version||app.user?.id!==uid)return;
   state=data;
   if(app.user)app.user.starterCards=data.starterCards;
   render();
   const day=data.dailyShop;
   if(day)timer=window.setTimeout(refresh,Math.max(1000,day.resetsAt-day.serverNow+100));
  }catch{
   if(life.signal.aborted||v!==version)return;
   state=undefined;grid.replaceChildren();
   stats.innerHTML=`<button class="lds-button" data-action="retry">${l('読み込みに失敗しました。再試行','Refresh failed. Retry','불러오기 실패. 재시도')}</button>`;
  }
 }
 root.onclick=e=>{
  const b=(e.target as Element).closest('button');if(!b)return;
  const {action,offer,zoom,filter:f}=b.dataset;
  if(action==='retry')void refresh();
  if(action==='cards')app.cards();
  if(action==='deck')app.deck();
  if(action==='shop')app.shop();
  if(offer)app.starterOffer(offer);
  if(zoom)zoomCard(card(zoom));
  if(f!==undefined){
   filter=Number(f);
   root.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
   render();grid.scrollTop=0;
  }
 };
 search.oninput=()=>{render();grid.scrollTop=0};
 stats.textContent=l('読み込み中…','Loading…','불러오는 중…');
 window.addEventListener('focus',refresh,{signal:life.signal});
 const unsub=onLangChange(()=>app.collection());
 void refresh();
 return {destroy(){life.abort();clearTimeout(timer);unsub()}};
}
