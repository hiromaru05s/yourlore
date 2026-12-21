import {LOGIN_GIFT_NO_EXPIRY,dailyLoginGiftCopy} from '../shared/dailyLoginGift';
import type {App} from '../router';
import {api} from '../net/api';
import {esc,getLang} from '../i18n';
import {loungeText as L} from './loungeText';
import type {GiftInbox,GiftItem} from '../shared/gifts';
import '../styles/giftInbox.css';
import '../styles/notificationBadges.css';
import {icon} from '../../expedition/client/icons.mjs';
import {wallet} from './designSystem';
const mail=icon('mail');
const title=()=>L('プレゼント','Gifts','선물');
const shard=()=>L('ブルーシャード','Blue Shards','블루 샤드');
const giftCopy=(g:GiftItem)=>g.kind==='daily-login'&&g.day?dailyLoginGiftCopy(g.day,g.amount,getLang()):g;
const date=(ms:number)=>new Date(ms).toLocaleString(getLang()==='ja'?'ja-JP':getLang()==='ko'?'ko-KR':'en-US',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Tokyo'});
export function mountGiftInbox(app:App,button:HTMLButtonElement):()=>void {
 const account=app.user?.id,guest=!account||account==='local-guest-user';
 let data:GiftInbox|undefined,dead=false,failed=false,serial=0,controller:AbortController|undefined;
 let resetTimer:ReturnType<typeof setTimeout>|undefined;
 let dialog:HTMLDialogElement|null=null,selected='',history=false,busy=false,message='',error='';
 const pending=(g:GiftItem)=>!g.claimedAt&&g.expiresAt>(data?.now??Date.now());
 const paintButton=()=>{
  if(dead)return;const n=data?(data.unreadCount??data.items.filter(g=>pending(g)&&!g.readAt).length):0;
  const status=guest?L('ログインして確認','Log in to view','로그인 후 확인'):data?L(`新着 ${n}件`,`${n} new`,`새 알림 ${n}개`):failed?L('開いて再読み込み','Open to retry','열어서 다시 시도'):L('確認中…','Checking…','확인 중…');
  const label=`${title()}、${status}`;
  button.setAttribute('aria-label',label);button.title=label;
  button.setAttribute('aria-haspopup','dialog');
  button.innerHTML=`<span class="gift-mail-art">${mail}${n?`<span class="gift-mail-count" aria-hidden="true">${n>99?'99+':n}</span>`:''}</span>`;
 };
 const close=()=>{dialog?.close();dialog?.remove();dialog=null;if(button.isConnected)button.focus();};
 const scheduleReset=()=>{
  clearTimeout(resetTimer);if(data?.resetsAt)resetTimer=setTimeout(()=>void load(),Math.max(100,data.resetsAt-data.now+100));
 };
 const load=async()=>{
  if(dead||guest||busy)return;const request=++serial;controller?.abort();controller=new AbortController();
  try{const next=await api.gifts(controller.signal);if(dead||request!==serial||app.user?.id!==account)return;data=next;failed=false;error='';
   scheduleReset();
   paintButton();if(dialog)paintDialog();}
  catch{if(dead||request!==serial)return;failed=true;error=L('取得できませんでした。再読み込みしてください。','Could not load gifts. Please retry.','선물을 불러오지 못했습니다. 다시 시도해 주세요.');paintButton();if(dialog)paintDialog();}
 };
 const reading=new Set<string>();
 const select=async(id:string)=>{
  selected=id;const g=data?.items.find(g=>g.id===id);paintDialog();
  if(!g||g.readAt||reading.has(id))return;
  reading.add(id);
  try{await api.readGift(id);if(!dead&&app.user?.id===account)void load();}
  catch{/* Keep the unread count until the server confirms the read. */}
  finally{reading.delete(id);}
 };
 const claim=async(all:boolean)=>{
  if(busy||!data)return;busy=true;error='';message='';controller?.abort();++serial;paintDialog();
  try{
   const receipt=await api.claimGifts(all?undefined:selected);
   if(dead||app.user?.id!==account)return;
   if(app.user){app.user.credits=receipt.credits;document.dispatchEvent(new Event('lore:user'));document.dispatchEvent(new Event('lore:rewards'));}
   message=receipt.amount?L(`${receipt.amount.toLocaleString()} ブルーシャードを受け取りました`,`${receipt.amount.toLocaleString()} Blue Shards received`,`${receipt.amount.toLocaleString()} 블루 샤드를 받았습니다`):L('受取済み、または期限切れです','Already claimed or expired','이미 수령했거나 기간이 만료되었습니다');
   data=await api.gifts();failed=false;scheduleReset();
  }catch{error=L('受取結果を確認できませんでした。再読み込みして確認してください。','Could not confirm receipt. Reload to check its status.','수령 결과를 확인하지 못했습니다. 새로고침하여 확인해 주세요.');failed=true;}
  finally{busy=false;if(!dead&&app.user?.id===account){paintButton();if(dialog){paintDialog();dialog.querySelector<HTMLButtonElement>('[data-claim]:not(:disabled),[data-close]')?.focus();}}}
 };
 const paintDialog=()=>{
  if(!dialog)return;const previous=dialog.querySelector<HTMLElement>(':focus'),focusKey=previous?.getAttribute('data-letter'),focusTab=previous?.getAttribute('data-tab');
  const items=data?.items.filter(g=>history?!pending(g):pending(g))??[];
  if(!items.some(g=>g.id===selected))selected=items[0]?.id??'';
  const g=items.find(g=>g.id===selected);
  dialog.innerHTML=`<header class="gift-heading">${mail}<div><small>${L('ビブリオンより','FROM BIBLION','비블리온에서')}</small><h2 id="giftInboxTitle">${title()}</h2></div><button data-close aria-label="${esc(L('閉じる','Close','닫기'))}">×</button></header><div class="gift-tabs" role="group" aria-label="${title()}"><button data-tab="pending" aria-pressed="${!history}">${L('未受取','Unclaimed','미수령')} <span>${data?.pendingCount??'—'}</span></button><button data-tab="history" aria-pressed="${history}">${L('履歴','History','내역')}</button><button data-reload aria-label="${esc(L('再読み込み','Refresh','새로고침'))}" ${busy?'disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 7v5h-5M4 17v-5h5M6.1 6.1A8 8 0 0 1 19.5 9M4.5 15a8 8 0 0 0 13.4 2.9"/></svg></button></div><div class="gift-content ${g?'':'gift-no-items'}">${!data?`<p class="gift-loading lds-notice" role="status" data-tone="${failed?'error':'info'}">${failed?esc(error):L('読み込み中…','Loading…','불러오는 중…')}</p>`:g?`<div class="gift-list">${items.map(item=>`<button data-letter="${esc(item.id)}" aria-pressed="${selected===item.id}" ${busy?'disabled':''}><small>${date(item.createdAt)} ${!item.readAt&&!item.claimedAt?'<b>NEW</b>':''}</small><strong>${esc(giftCopy(item).title)}</strong><span><img class="lds-shard" data-shard="blue" src="/art/lounge/icons/shard-simple-v1.png" alt="">${item.amount.toLocaleString()}<small>${item.claimedAt?L('受取済み','Received','수령 완료'):!pending(item)?L('期限切れ','Expired','기간 만료'):shard()}</small></span></button>`).join('')}</div><section class="gift-detail"><small>${L('差出人 · LORE運営','From · LORE team','보낸 사람 · LORE 운영팀')}</small><h3>${esc(giftCopy(g).title)}</h3><p>${esc(giftCopy(g).body)}</p><div class="gift-reward"><img class="lds-shard" data-shard="blue" src="/art/lounge/icons/shard-simple-v1.png" alt=""><div><small>${shard()}</small><strong>${g.amount.toLocaleString()}</strong></div></div><p class="gift-expiry">${L('受取期限','Claim by','수령 기한')} ${g.expiresAt===LOGIN_GIFT_NO_EXPIRY?L('なし','No expiry','없음'):date(g.expiresAt)+' (JST/KST)'}</p><button class="lds-button" data-variant="primary" aria-busy="${busy}" data-claim ${busy||!pending(g)?'disabled':''}>${busy?L('確認中…','Please wait…','확인 중…'):g.claimedAt?L('受取済み','Received','수령 완료'):!pending(g)?L('期限切れ','Expired','기간 만료'):L('受け取る','Receive','받기')} <span>→</span></button></section>`:`<div class="gift-empty" role="status">${mail}<h3>${history?L('履歴はまだありません','No history yet','아직 내역이 없습니다'):L('届けものはありません','No new gifts','새 선물이 없습니다')}</h3><p>${history?L('受け取ったプレゼントはこちらに表示されます。','Received gifts appear here.','받은 선물이 여기에 표시됩니다.'):L('次の届けものをお待ちください。','Your next delivery will appear here.','다음 선물을 기다려 주세요.')}</p></div>`}</div><footer class="gift-footer"><span role="status" aria-live="polite" class="${error?'gift-error':''}">${esc(error||message)}</span><button class="lds-button" aria-busy="${busy}" data-all ${busy||!data?.pendingCount||history?'disabled':''}>${L('一括で受け取る','Receive all','모두 받기')} ${wallet(data?.pendingAmount??0,'blue')}</button></footer>`;
  dialog.querySelector<HTMLButtonElement>('[data-close]')!.onclick=close;
  dialog.querySelector<HTMLButtonElement>('[data-reload]')!.onclick=()=>void load();
  dialog.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b=>b.onclick=()=>{history=b.dataset.tab==='history';paintDialog();dialog?.querySelector<HTMLButtonElement>(`[data-tab="${b.dataset.tab}"]`)?.focus();});
  dialog.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach(b=>b.onclick=()=>{void select(b.dataset.letter!);dialog?.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach(x=>{if(x.dataset.letter===selected)x.focus();});});
  dialog.querySelector<HTMLButtonElement>('[data-claim]')?.addEventListener('click',()=>void claim(false));
  dialog.querySelector<HTMLButtonElement>('[data-all]')!.onclick=()=>void claim(true);
  if(focusKey)dialog.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach(x=>{if(x.dataset.letter===focusKey)x.focus();});
  else if(focusTab)dialog.querySelector<HTMLButtonElement>(`[data-tab="${focusTab}"]`)?.focus();
 };
 button.onclick=()=>{
  if(guest){app.login();return;}if(dialog)return;
  history=false;message='';dialog=document.createElement('dialog');dialog.className='gift-inbox';dialog.setAttribute('aria-labelledby','giftInboxTitle');document.body.append(dialog);paintDialog();dialog.showModal();dialog.querySelector<HTMLButtonElement>('[data-close]')?.focus();
  dialog.oncancel=e=>{e.preventDefault();close();};dialog.onclick=e=>{if(e.target===dialog){const r=dialog!.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}};void load();
 };
 const refresh=()=>{if(!document.hidden)void load();};
 window.addEventListener('focus',refresh);document.addEventListener('lore:gifts',refresh);
 const timer=window.setInterval(refresh,60000);paintButton();void load();
 return()=>{dead=true;controller?.abort();clearInterval(timer);clearTimeout(resetTimer);window.removeEventListener('focus',refresh);document.removeEventListener('lore:gifts',refresh);dialog?.close();dialog?.remove();dialog=null;button.onclick=null;};
}
