import {menuIcon as homeIcon, retryMessage} from './designSystem';
import {AVAILABLE_GACHA_COSMETICS} from '../shared/cosmetics';
import {mountRewardGallery} from './gachaRewardStage';
import {loungeText as l} from './loungeText';
import {openGachaCinematic,prepareGachaCinematic} from './gachaCinematic';
import {COLLECTIBLE_STARTERS,GACHA_PRICE,type CollectionResult,type CollectionReceipt} from '../shared/collection';
import {FRAME_BACK} from '../shared/cards';
import {esc} from '../i18n';
import {sample,shopLineup,shopRewardCategoryName,mountShopRewardPreviews,type ShopRewardCategory} from './shopRewardPreview';
import {artUrl} from './cardArt';
import {api} from '../net/api';
import '../styles/shopGacha.css';
import '../styles/shopGachaTable.css';
export type GachaVariant=1|2|3;
const label=()=>l('ビブリオンのコレクション','Biblion Collection','비블리온 컬렉션');
const rewardList=(receipt:CollectionReceipt)=>`<div class="reward-results-summary"><span>${l('消費','Spent','사용')} <strong>${receipt.cost}</strong> ${l('ブルーシャード','Blue Shards','블루 샤드')}</span><span>${l('重複還元','Duplicate refund','중복 환급')} <strong>+${receipt.refund}</strong></span><span>${receipt.rewards.length} ${l('個の結果','results','개 결과')}</span></div><div data-receipt="${esc(receipt.requestId)}"></div>`;
const cosmeticRate=()=>String(7/AVAILABLE_GACHA_COSMETICS.length);
const furnitureCount=()=>AVAILABLE_GACHA_COSMETICS.filter(c=>c.kind==='furniture').length;
const rateDetails=()=>`<table><tbody><tr><th>${l('スターター','Starter','스타터')}</th><td>92.5%</td></tr><tr><th>${l('デッキ置き場＆墓地','Deck holder / graveyard','덱 받침 & 묘지')}</th><td>7%</td></tr><tr><th>${l('エフェクト3種（均等）','3 effects (equal odds)','이펙트 3종 (동일 확률)')}</th><td>0.5%</td></tr></tbody></table><p>${l(`デッキ置き場＆墓地${furnitureCount()}種は各${cosmeticRate()}%。スターターは各種類均等、エフェクトは各1/600（約0.1667%）。10回も1回ずつ同じ抽選です。`,`${furnitureCount()} deck holder/graveyard items drop at ${cosmeticRate()}% each. Starters have equal per-type odds. Each effect: 1/600 (about 0.1667%). Ten draws use the same independent odds.`,`덱 받침·묘지 ${furnitureCount()}종은 각각 ${cosmeticRate()}%. 스타터는 종류별 동일 확률, 각 이펙트는 1/600 (약 0.1667%). 10회도 매회 같은 추첨입니다.`)}</p><p>${l('スターターは9枚目以降も所持品に追加されます。重複した家具は100、エフェクトは500ブルーシャードを還元します。','Keep every starter copy. Duplicate furniture refunds 100 Blue Shards and duplicate effects refund 500.','스타터는 9장부터도 계속 보유합니다. 중복 가구는 100, 이펙트는 500 블루 샤드를 환급합니다.')}</p>`;
export interface ShopGachaMount { ():void; update(credits:number,draw?: (count:number)=>Promise<CollectionResult>):void; }
export function mountShopGacha(host:HTMLElement,options:{variant?:GachaVariant;credits:number;tutorial?:boolean;onResultsClosed?:()=>void;draw?:(count:number)=>Promise<CollectionResult>}):ShopGachaMount {
 const warmTimer=setTimeout(()=>{if(host.isConnected)void prepareGachaCinematic().catch(()=>{});},350);
 let visualCleanups:Array<()=>void>=[],stopSamples=()=>{};
 let closeConfirmation:(()=>void)|undefined;
 let resultOpen=false;
 let dead=false,busy=false,balance=options.credits,dialog:HTMLDialogElement|undefined,stopCinematic:(()=>void)|undefined,focus:HTMLElement|null=null;
 const close=()=>{const finished=resultOpen;resultOpen=false;closeConfirmation?.();visualCleanups.splice(0).forEach(f=>f());stopCinematic?.();stopCinematic=undefined;dialog?.close();dialog?.remove();dialog=undefined;const restore=focus?.isConnected?focus:focus?.dataset.pull?host.querySelector<HTMLButtonElement>(`[data-pull="${focus.dataset.pull}"]`):null;restore?.focus();if(finished&&!dead)options.onResultsClosed?.();};
 function show(title:string,body:string,receipts:CollectionReceipt[]=[]){
  const opener=(stopCinematic||dialog?.contains(document.activeElement))?focus:document.activeElement as HTMLElement;close();focus=opener;dialog=document.createElement('dialog');dialog.className='gacha-dialog';dialog.setAttribute('aria-labelledby','gacha-dialog-title');
  dialog.innerHTML=`<header><small>${l('ビブリオン / ガチャ','BIBLION / GACHA','비블리온 / 뽑기')}</small><button data-close aria-label="${l('閉じる','Close','닫기')}">${homeIcon('close')}</button><h2 id="gacha-dialog-title">${title}</h2></header><div class="gacha-dialog-body">${body}</div><footer><button data-close>${l('閉じる','Close','닫기')}</button></footer>`;
  document.body.append(dialog);dialog.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.showModal();hydrate(receipts);
 }
 function hydrate(receipts:CollectionReceipt[]){
  for(const host of dialog?.querySelectorAll<HTMLElement>('[data-receipt]')??[]){const receipt=receipts.find(r=>r.requestId===host.dataset.receipt);if(!receipt)continue;dialog!.classList.add('reward-results-dialog');visualCleanups.push(mountRewardGallery(host,receipt.rewards));}
 }
 function confirmRedraw(count:number){
  if(dead||busy||closeConfirmation)return;
  const previous=document.activeElement as HTMLElement|null,confirm=document.createElement('dialog');confirm.className='starter-purchase-dialog gacha-redraw-confirm';confirm.setAttribute('aria-labelledby','gacha-redraw-title');
  const cost=count*GACHA_PRICE;
  confirm.innerHTML=`<h2 id="gacha-redraw-title">${l(count===10?'もう一度10連ガチャを引きますか？':'もう一度ガチャを引きますか？',`Draw ${count} again?`,count===10?'10회 뽑기를 다시 하시겠습니까?':'다시 뽑으시겠습니까?')}</h2><p>${l('消費','Cost','소모')} <strong>${cost.toLocaleString()} ${l('ブルーシャード','Blue Shards','블루 샤드')}</strong></p><div class="gacha-balance-preview" aria-label="${l('ブルーシャード残高','Shard balance','블루 샤드 잔액')}"><div><small>${l('現在','Current','현재')}</small><strong data-balance-before>${balance.toLocaleString()}</strong></div><span class="gacha-balance-arrow" aria-hidden="true">→</span><div><small>${l('消費後','After draw','사용 후')}</small><strong data-balance-after>${(balance-cost).toLocaleString()}</strong></div></div><p class="gacha-balance-note">${l('重複アイテムの還元分は、抽選後に加算されます。','Duplicate refunds are added after the draw.','중복 아이템 환급은 추첨 후 더해집니다.')}</p><div class="modal-row"><button class="btn btn-ghost" data-redraw-no>${l('キャンセル','Cancel','취소')}</button><button class="btn btn-gold" data-redraw-yes ${balance<cost?'disabled':''}>${l('もう一度引く','Draw again','다시 뽑기')}</button></div>`;
  let closed=false;const dismiss=()=>{if(closed)return;closed=true;confirm.close();confirm.remove();closeConfirmation=undefined;if(previous?.isConnected)previous.focus({preventScroll:true});};closeConfirmation=dismiss;
  confirm.querySelector<HTMLButtonElement>('[data-redraw-no]')!.onclick=dismiss;
  confirm.querySelector<HTMLButtonElement>('[data-redraw-yes]')!.onclick=()=>{if(closed||busy)return;dismiss();void draw(count);};
  confirm.addEventListener('cancel',e=>{e.preventDefault();dismiss();});document.body.append(confirm);confirm.showModal();confirm.querySelector<HTMLButtonElement>('[data-redraw-no]')!.focus();
 }
 function showResults(receipt:CollectionReceipt){
  show(l('獲得結果','Draw results','획득 결과'),rewardList(receipt),[receipt]);
  if(options.tutorial){resultOpen=true;dialog!.querySelector('footer')!.innerHTML=`<button class="lore-button-primary" data-tutorial-result-next>${l('スターターショップへ','Continue to Starter Shop','스타터 상점으로')}</button>`;const next=dialog!.querySelector<HTMLButtonElement>('[data-tutorial-result-next]')!;next.onclick=close;next.focus({preventScroll:true});return;}
  const count=receipt.rewards.length===10?10:1;
  dialog!.querySelector('footer')!.innerHTML=`<button class="lore-button-primary" data-redraw="${count}">${l('もう一度引く','Draw again','다시 뽑기')}</button>`;
  dialog!.querySelector<HTMLButtonElement>('[data-redraw]')!.onclick=()=>confirmRedraw(count);updateControls();
 }
 function updateControls(){
  host.querySelectorAll<HTMLButtonElement>('[data-pull]').forEach(button=>{button.setAttribute('aria-busy',String(busy));button.disabled=busy||!options.draw||balance<Number(button.dataset.pull)*GACHA_PRICE;});
  const status=host.querySelector<HTMLElement>('.gacha-table-status p');if(status)status.textContent=busy?l('抽選結果を確認しています…','Confirming your draw…','추첨 결과를 확인하고 있습니다…'):!options.draw?l('残高を確認しています…','Checking your balance…','잔액을 확인하고 있습니다…'):balance<GACHA_PRICE?l('ブルーシャードが不足しています','Not enough Blue Shards','블루 샤드가 부족합니다'):'';
  const redraw=dialog?.querySelector<HTMLButtonElement>('[data-redraw]');if(redraw){redraw.setAttribute('aria-busy',String(busy));redraw.disabled=busy||!options.draw||balance<Number(redraw.dataset.redraw)*GACHA_PRICE;redraw.title=balance<Number(redraw.dataset.redraw)*GACHA_PRICE?l('ブルーシャードが不足しています','Not enough Blue Shards','블루 샤드가 부족합니다'):'';}
 }
 function rates(){show(l('提供割合','Drop rates','제공 확률'),rateDetails());}
 async function draw(count:number){
  if(dead||busy||!options.draw||balance<count*GACHA_PRICE)return;void prepareGachaCinematic().catch(()=>{});busy=true;updateControls();
  try{
   const result=await options.draw(count);if(dead)return;balance=result.credits;
   close();focus=host.querySelector(`[data-pull="${count}"]`);
   const showResult=()=>showResults(result.receipt);
   stopCinematic=openGachaCinematic({count,tutorial:options.tutorial,edition:'ivory',rewards:result.receipt.rewards,onClose:showResult});
  }catch(e){if(!dead)show(l('購入結果を確認してください','Check purchase result','구매 결과를 확인해 주세요'),`<p>${esc((e as Error).message)}</p>`);}
  finally{busy=false;if(!dead)updateControls();}
 }
 function render(){
  stopSamples();
  host.innerHTML=`<section class="gacha-page gacha-table" aria-label="${l('ガチャ','Gacha','뽑기')}">
   <header class="gacha-table-heading"><h2>${label()}</h2></header>
   <div class="gacha-table-fan" aria-hidden="true">${Array.from({length:9},(_,i)=>`<img class="gacha-table-card" src="${FRAME_BACK}" alt="" draggable="false" style="--card-x:${9+i*8.1}%;--card-y:${44-Math.sin(i/8*Math.PI)*19}%;--card-angle:${-24+i*4.5}deg;z-index:${i}">`).join('')}<div class="gacha-table-featured"><img src="${artUrl.full('STARTER_CHEST')}" alt="" draggable="false"></div></div>
   <div class="gacha-table-bottom">
    <section class="gacha-table-prizes" aria-label="${l('主な獲得アイテム','Featured rewards','주요 획득 아이템')}"><small>${l('主な獲得アイテム','Featured rewards','주요 획득 아이템')}</small><div class="gacha-table-prize-list">
     <button data-info="starter"><span class="gacha-prize-art gacha-prize-hand">${COLLECTIBLE_STARTERS.slice(0,3).map(sample).join('')}</span><span>${shopRewardCategoryName('starter')}</span></button>
     <button data-info="cosmetic"><span class="gacha-prize-art gacha-prize-hand">${['furniture:gacha-goldfault','furniture:gacha-amethyst-cleft','furniture:gacha-elfweave'].map(sample).join('')}</span><span>${shopRewardCategoryName('cosmetic')}</span></button>
     <button data-info="effect"><span class="gacha-prize-art gacha-prize-effect">${sample('effect:prism-veil')}</span><span>${shopRewardCategoryName('effect')}</span></button>
    </div></section>
    <section class="gacha-table-controls" aria-label="${l('ガチャを回す','Draw from the collection','뽑기')}">
     <div class="gacha-table-links"><button class="lore-button-quiet" data-info="rates">${l('提供割合','Drop rates','제공 확률')} ›</button><button class="lore-button-quiet" data-info="items">${l('ラインナップ','Lineup','라인업')} ›</button><button class="lore-button-quiet" data-info="history">${l('履歴','History','기록')} ›</button></div>
     <div class="gacha-actions">${[1,10].map(n=>`<button data-pull="${n}" class="gacha-draw gacha-draw-rich ${n===10?'gacha-draw-ten':''}" ${busy||!options.draw||balance<n*GACHA_PRICE?'disabled':''}><svg class="gacha-draw-emblem" viewBox="0 0 52 64" aria-hidden="true" focusable="false"><path d="M15 8 6 14l8 42 30-6-8-42"/><path d="M19 5h24l4 4v44l-4 5H19l-4-5V9Z"/><path d="M20 11h22v40H20Z"/><path d="m31 21 6 10-6 10-6-10Z"/><path d="M31 15v7m0 18v7M23 31h4m8 0h4"/></svg><span class="gacha-draw-title"><strong>${n}</strong><span>${l('回引く',n===1?'draw':'draws','회 뽑기')}</span></span><b>${homeIcon('shard')}${(n*GACHA_PRICE).toLocaleString()} <small>${l('ブルーシャード','Blue Shards','블루 샤드')}</small></b></button>`).join('')}</div>
     <div class="gacha-table-status"><p role="status">${busy?l('抽選結果を確認しています…','Confirming your draw…','추첨 결과를 확인하고 있습니다…'):!options.draw?l('残高を確認しています…','Checking your balance…','잔액을 확인하고 있습니다…'):balance<GACHA_PRICE?l('ブルーシャードが不足しています','Not enough Blue Shards','블루 샤드가 부족합니다'):''}</p></div>
    </section>
   </div>
  </section>`;
  host.querySelector<HTMLButtonElement>('[data-info="rates"]')!.onclick=rates;
  host.querySelectorAll<HTMLButtonElement>('[data-info="items"],[data-info="starter"],[data-info="cosmetic"],[data-info="effect"]').forEach(b=>b.onclick=()=>{
   const category=b.dataset.info==='items'?undefined:b.dataset.info as ShopRewardCategory;
   show(category?shopRewardCategoryName(category):l('ラインナップ','Lineup','라인업'),shopLineup(category));dialog!.classList.add('shop-lineup-dialog');visualCleanups.push(mountShopRewardPreviews(dialog!));
  });
  stopSamples=mountShopRewardPreviews(host);
  const history=host.querySelector<HTMLButtonElement>('[data-info="history"]')!;
  history.onclick=()=>{
   show(l('履歴','History','기록'),`<p role="status">${l('読み込み中…','Loading…','불러오는 중…')}</p>`);const target=dialog;
   void api.collectionHistory().then(({receipts})=>{if(dead||dialog!==target)return;receipts=receipts.filter(r=>r.kind==='draw');target!.querySelector('.gacha-dialog-body')!.innerHTML=receipts.length?receipts.map(r=>`<section><h3>${esc(new Date(r.createdAt).toLocaleString())} · ${r.kind==='draw'?l('ガチャ','Gacha','뽑기'):l('購入','Purchase','구매')}</h3>${rewardList(r)}</section>`).join(''):`<p>${l('まだ履歴はありません。','No history yet.','아직 기록이 없습니다.')}</p>`;hydrate(receipts);}).catch(e=>{if(!dead&&dialog===target)retryMessage(target!.querySelector<HTMLElement>('.gacha-dialog-body')!, (e as Error).message,()=>history.click());});
  };
  host.querySelectorAll<HTMLButtonElement>('[data-pull]').forEach(b=>b.onclick=()=>void draw(Number(b.dataset.pull)));
 }
 render();return Object.assign(()=>{dead=true;clearTimeout(warmTimer);stopSamples();close();host.replaceChildren();}, {
  update(credits:number,draw?: (count:number)=>Promise<CollectionResult>){
   if(dead)return;balance=credits;options.draw=draw;updateControls();
  },
 });
}
