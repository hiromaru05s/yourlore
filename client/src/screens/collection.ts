import type {App,Screen} from '../router';
import {api} from '../net/api';
import {onLangChange,cardName,esc} from '../i18n';
import {loungeText as l} from '../ui/loungeText';
import {enableMotionPrint} from '../ui/motionPrint';
import {artUrl} from '../ui/cardArt';
import {zoomCard} from '../ui/cardInspection';
import {DB,STARTERS} from '../shared/cards';
import {motionKey,baseId,scrapPrice,MOTION_PRICE,type ScrapLine,COLLECTIBLE_STARTERS,collectionProgress,STARTER_SHOP_TARGET as target,STARTER_PRICE,type CollectionState} from '../shared/collection';
import '../styles/collection.css';

export function mountCollection(app:App):Screen {
 const uid=app.user?.id,life=new AbortController();
 const root=document.createElement('section');
 root.className='starterArchive lore-design';
 enableMotionPrint();
 const edition=(animated:boolean)=>animated?l('動く版','Animated','움직이는 카드'):l('通常版','Standard','일반 카드');
 let animated=false,busy=false;
 const labels=[l('すべて','All','전체'),l('未所持','Missing','미보유'),l('不足','Under 8','부족'),l('8枚達成','Complete','완성'),l('本日の販売','On sale','오늘 판매'),l('保護中','Locked','보호 중')];
 const card=(id:string)=>({... (STARTERS[id]??DB[id]),uid:id});
 root.innerHTML=`
  <header><h1>${l('コレクション','Collection','컬렉션')}</h1>
    <button class="lds-button" data-action="bulk" disabled>${l('一括分解','Dismantle extras','일괄 분해')}</button>
    <button class="lds-button" data-action="cards">${l('全カードリスト','All cards','모든 카드')}</button>
    <button class="lds-button" data-action="deck">${l('デッキ編集','Edit deck','덱 편집')}</button>
    <button class="lds-button" data-action="shop" data-variant="primary">${l('ショップ','Shop','상점')}</button>
  </header>
  <div class="archiveStats" role="status"></div>
  <div class="archiveFilter">
    <div class="editionSwitch">${[false,true].map(m=>`<button class="lds-button" data-edition="${Number(m)}" aria-pressed="${!m}">${edition(m)}</button>`).join('')}</div>${labels.map((label,i)=>`<button class="lds-button" data-filter="${i}" aria-pressed="${i===0}">${label}</button>`).join('')}
    <input type="search" aria-label="${l('カード名','Card name','카드명')}" placeholder="${l('カード名で検索','Search cards','카드 검색')}">
  </div>
  <div class="archiveCards"></div>
  <dialog class="scrapSheet lore-design" aria-labelledby="scrapTitle"></dialog>`;
 app.root.append(root);
 const stats=root.querySelector<HTMLElement>('.archiveStats')!;
 const grid=root.querySelector<HTMLElement>('.archiveCards')!;
 const search=root.querySelector('input')!;
 let filter=0,state:CollectionState|undefined,version=0,timer=0;
 const sheet=root.querySelector('dialog')!;
 const bulkButton=root.querySelector<HTMLButtonElement>('[data-action=bulk]')!;
 const amount=(key:string)=>state?(key===baseId(key)?state.starterCards[key]:state.animated?.[baseId(key)])??0:0;
 const excess=()=>COLLECTIBLE_STARTERS.flatMap(id=>[id,motionKey(id)]).map(key=>{
  const before=amount(key);
  return {key,before,count:Math.min(state?.limits?.[key]??0,before-target)};
 }).filter(line=>line.count>0);
 function render(){
  if(!state)return;
  const owned=animated?state.animated??{}:state.starterCards,daily=animated?state.motionShop:state.dailyShop;
  const extra=excess().reduce((sum,line)=>sum+line.count,0);
  bulkButton.disabled=!extra||busy;
  bulkButton.textContent=l('一括分解','Dismantle extras','일괄 분해')+' ×'+extra;
  const p=collectionProgress(owned);
  stats.innerHTML=`<b>${animated?edition(true):l('通常スターター','Starters','일반 스타터')}</b>
    <span>${l('発見','Found','발견')} <b>${p.discovered} / ${p.total}</b></span>
    <span>${l('8枚達成','Complete','완성')} <b>${p.complete} / ${p.total}</b></span>
    <span>${l('残り','Needed','남은 수량')} <b>${p.missing}</b></span>`;
  const q=search.value.trim().toLocaleLowerCase();
  grid.innerHTML=COLLECTIBLE_STARTERS.map(id=>{
   const n=owned[id]??0,available=daily?.remaining[id]??0;
   const key=animated?motionKey(id):id,locked=state?.protectedCards?.includes(key),limit=state?.limits?.[key]??0;
   const name=cardName(card(id));
   if(![true,n===0,n<target,n>=target,available>0,locked][filter]||!name.toLocaleLowerCase().includes(q))return '';
   return `<article data-id="${id}" data-empty="${!n}">
     <button class="archiveFace" data-zoom="${id}"><span class="archiveArt"><img src="${artUrl.sm(id)}" loading="lazy" alt="">${animated&&n?`<lore-print data-print="${id}"></lore-print>`:''}</span><b>${esc(name)}</b></button>
     <div><span>${l('所持','Owned','보유')} <b>${n}</b></span><span>${n>=target?'✓ '+l('達成','Complete','완성'):l('残り','Need','남은 수량')+' '+(target-n)}</span></div>
     <progress max="${target}" value="${Math.min(target,n)}"></progress>
     <div class="scrapActions">${n?`<button class="lds-button" data-protect="${key}" aria-pressed="${!!locked}">${locked?l('保護中','Locked','보호 중'):l('保護','Lock','보호')}</button>
      <button class="lds-button" data-scrap="${key}" ${limit?'':'disabled'}>${l('分解','Dismantle','분해')}</button>`:''}</div>
     ${available>0?`<button class="lds-button" data-variant="primary" data-offer="${key}">${l('本日','Today','오늘')} ×${available}　<img src="/art/lounge/icons/shard-blue.svg" alt="">${animated?MOTION_PRICE:STARTER_PRICE}</button>`:
      `<small>${daily?.cards.includes(id)&&n<target?l('本日分売り切れ','Sold out today','오늘 품절'):n>=target?l('コンプリート','Complete','완성'):animated?l('日替わり','Daily shop','일일 상점'):l('ガチャ・日替わり','Gacha / Daily shop','뽑기 · 일일 상점')}</small>`}
    </article>`;
  }).join('')||`<p>${l('該当するカードはありません','No cards found','해당 카드 없음')}</p>`;
 }
 function apply(data:CollectionState){
  state=data;
  if(app.user)Object.assign(app.user,{starterCards:data.starterCards,animated:data.animated,credits:data.credits});
  document.dispatchEvent(new Event('lore:user'));
  render();
 }
 const cancel=()=>`<button class="lds-button" data-dismiss>${l('閉じる','Close','닫기')}</button>`;
 function present(html:string){
  sheet.innerHTML=html;
  if(!sheet.open)sheet.showModal();
  sheet.querySelector<HTMLButtonElement>('[data-dismiss]')!.onclick=()=>sheet.close();
 }
 async function change(run:()=>Promise<CollectionState>){
  if(busy)return;
  busy=true;++version;
  try{
   const data=await run();
   if(life.signal.aborted||app.user?.id!==uid)return;
   busy=false;apply(data);
   if('receipt' in data){
    const refund=(data.receipt as {refund:number}).refund;
    present(`<h2 id="scrapTitle">${l('分解しました','Dismantled','분해 완료')}</h2><p>+${refund} ${l('ブルーシャード','Blue Shards','블루 샤드')}</p>${cancel()}`);
   }
  }catch{
   if(!life.signal.aborted)present(`<h2 id="scrapTitle">${l('所持状況を再確認してください','Check your collection','보유 현황을 확인해 주세요')}</h2><p>${l('最新の所持数とショップの履歴を確認してください。','Check the latest counts and shop history.','현재 보유 수량과 상점 내역을 확인해 주세요.')}</p>${cancel()}`);
  }finally{
   busy=false;
   if(!life.signal.aborted)void refresh();
  }
 }
 function confirmScrap(lines:ScrapLine[],bulk:boolean){
  if(!lines.length||!state||busy)return;
  const max=state.limits?.[lines[0].key]??0;
  const requestId=crypto.randomUUID();
  present(`<h2 id="scrapTitle">${bulk?l('一括分解','Dismantle extras','일괄 분해'):l('カード分解','Dismantle','카드 분해')}</h2>
   <p>${bulk?l('両方の版が対象です。各版8枚を残し、保護中のカードを除外します。','Both editions. Keep 8 of each and skip locked cards.','두 버전 모두 8장씩 남기고 보호 카드를 제외합니다.'):l('最後の1枚、初期配布分、保存デッキで使用中の枚数を残します。','Keep the last copy, starting grants and cards used by saved decks.','마지막 1장, 초기 지급 카드와 저장된 덱 사용분을 남깁니다.')}</p>
   <section>${lines.map(({key,count,before})=>`<div><img src="${artUrl.sm(baseId(key))}" alt=""><span>${esc(cardName(card(baseId(key))))}<small>${edition(key!==baseId(key))} · ${scrapPrice(key)} × ${bulk?count:`<input type="number" aria-label="${l('枚数','Quantity','수량')}" min="1" max="${max}" value="1">`}</small></span><b>${before} → <output>${before-count}</output></b></div>`).join('')}</section>
   <strong></strong>
   <p>${l('分解すると元に戻せません。','This cannot be undone.','분해하면 되돌릴 수 없습니다.')}</p>
   <footer>${cancel()}<button class="lds-button" data-variant="primary" data-commit>${l('分解する','Dismantle','분해하기')}</button></footer>`);
  const quantity=sheet.querySelector('input'),commit=sheet.querySelector<HTMLButtonElement>('[data-commit]')!;
  function update(){
   if(quantity)lines[0].count=quantity.valueAsNumber;
   commit.disabled=!!quantity&&(!quantity.value||!quantity.checkValidity());
   if(quantity)sheet.querySelector('output')!.textContent=commit.disabled?'—':String(lines[0].before-lines[0].count);
   const total=lines.reduce((n,x)=>n+x.count*scrapPrice(x.key),0);
   sheet.querySelector('strong')!.textContent=commit.disabled?'—':l('受取額','Receive','획득')+'　+'+total+' '+l('ブルーシャード','Blue Shards','블루 샤드');
  }
  if(quantity)quantity.oninput=update;
  update();
  commit.onclick=()=>{
   update();if(commit.disabled||busy)return;
   commit.disabled=true;
   void change(()=>api.scrapStarters(requestId,lines,bulk));
  };
 }
 async function refresh(){
  if(busy)return;
  const v=++version;
  clearTimeout(timer);
  try{
   const data=await api.collection();
   if(life.signal.aborted||v!==version||app.user?.id!==uid)return;
   apply(data);
   const day=data.dailyShop;
   if(day)timer=window.setTimeout(refresh,Math.max(1000,day.resetsAt-day.serverNow+100));
  }catch{
   if(life.signal.aborted||v!==version)return;
   state=undefined;bulkButton.disabled=true;grid.replaceChildren();
   stats.innerHTML=`<button class="lds-button" data-action="retry">${l('読み込みに失敗しました。再試行','Refresh failed. Retry','불러오기 실패. 재시도')}</button>`;
  }
 }
 root.onclick=e=>{
  const b=(e.target as Element).closest('button');if(!b)return;
  if(busy||sheet.contains(b))return;
  const {action,offer,zoom,filter:f,edition:mode,protect,scrap}=b.dataset;
  if(mode!==undefined){
   animated=mode==='1';
   root.querySelectorAll('[data-edition]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
   render();grid.scrollTop=0;
  }
  if(protect)void change(()=>api.protectStarter(protect,!state?.protectedCards?.includes(protect)));
  if(scrap)confirmScrap([{key:scrap,count:1,before:amount(scrap)}],false);
  if(action==='bulk')confirmScrap(excess(),true);
  if(action==='retry')void refresh();
  if(action==='cards')app.cards();
  if(action==='deck')app.deck();
  if(action==='shop')app.shop();
  if(offer)app.starterOffer(offer);
  if(zoom)zoomCard({...card(zoom),animated});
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
