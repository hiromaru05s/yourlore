import {setBusy,retryMessage} from '../ui/designSystem';
import {mountGiftInbox} from '../ui/giftInbox';
import { mountDailyRewards, rewardProgressHtml } from '../ui/dailyRewards';
// ============================================================
// LORE — post-login HOME. Direct ranked and casual matchmaking.
// ============================================================
import type { App, Screen } from "../router";
import { api } from "../net/api";
import { t, onLangChange, esc } from "../i18n";
import { homeRankHtml } from "../ui/rankPresentation";
import { loungeText } from "../ui/loungeText";
import { sanitizeDecks } from "../shared/cards";
import { artUrl } from "../ui/cardArt";
import {mountHomeSeeker} from '../ui/homeSeeker';
import '../styles/profileAppearance.css';
import '../styles/homeTutorial.css';
import '../styles/homeTier.css';
import { menuIcon as homeIcon } from "../ui/designSystem";
import {scheduleGameWarmup} from './lazyGame';


const lastRank = new WeakMap<App,{account:string;rating:NonNullable<Awaited<ReturnType<typeof api.rankMe>>>}>();
export function mountHome(app: App): Screen {
  const u = app.user;
  const wrap = document.createElement("div");
  wrap.className = "screen lounge-home-screen";
  const store=sanitizeDecks(u?.decks ?? null);
  wrap.innerHTML = `
    <section class="home-companion" aria-label="${esc(loungeText('シーカー','Seeker','시커'))}">
      <div class="home-standing-seeker"></div>
    </section>
    <section class="lounge-home-main">
      <button class="gift-mail" id="homeGifts" type="button"></button>
      <button type="button" id="myTier" aria-live="polite" title="${esc(t("lb.title"))}">${t("lb.title")}</button>
      <button type="button" id="ranked" class="match-start">
        <small aria-hidden="true">RANKED DUEL</small>
        <strong>${loungeText('ランクマッチ','Ranked Match','랭크 매치')}</strong>
        <span>${loungeText('対戦開始','Start duel','대전 시작')} <b aria-hidden="true">⟶</b></span>
      </button>
      <button type="button" id="online" class="match-start">
        <strong>${loungeText('ノーマルマッチ','Casual Match','일반 매치')}</strong>
        <b aria-hidden="true">⟶</b>
      </button>
      <div class="home-tools">
        <button class="home-deck" id="deck" title="${esc(t("home.deck.title"))}">
          <span class="lounge-deck-preview" aria-hidden="true">${["STARTER_MANA",...store.list[store.sel].cards].slice(0,3).map(id=>`<img src="${artUrl.sm(id)}" alt="" loading="lazy">`).join("")}</span>
          <span class="home-deck-name"><small>${t("deck.inuse")}</small><strong>${esc(store.list[store.sel].name || t("deck.slot").replace("{n}",String(store.sel+1)))}</strong></span>
          <b aria-hidden="true">›</b>
        </button>
        <button type="button" class="home-quests" title="${loungeText('本日のブルーシャード','Blue Shards today','오늘의 블루 샤드')}" popovertarget="dailyReward">
          <strong>${loungeText('デイリークエスト','Daily quests','일일 퀘스트')} ›</strong>
          <span id="modeReward"></span>
        </button>
      </div>
    </section>
    <section class="home-daily-reward" id="dailyReward" popover="auto"></section>`;
  app.root.appendChild(wrap);
  const stopGifts=mountGiftInbox(app,wrap.querySelector<HTMLButtonElement>('#homeGifts')!);
  const figure = wrap.querySelector<HTMLElement>('.home-standing-seeker')!;
  let avatar = u?.avatar;
  let stopSeeker = mountHomeSeeker(figure, avatar);
  const syncCharacter = () => {
    if (avatar === app.user?.avatar) return;
    stopSeeker();
    avatar = app.user?.avatar;
    stopSeeker = mountHomeSeeker(figure, avatar);
  };
  document.addEventListener('lore:user',syncCharacter);
  const q=(id:string)=>wrap.querySelector<HTMLButtonElement>('#'+id)!;
  const dailyPanel = wrap.querySelector<HTMLElement>('#dailyReward')!;
  // A native popover must leave the top layer before the existing replacement dialog opens.
  dailyPanel.addEventListener('click', e => {
    if ((e.target as Element).closest('[data-quest]:enabled')) dailyPanel.hidePopover?.();
  });
  const stopDaily=mountDailyRewards(app,dailyPanel,state=>{
    wrap.querySelector('#modeReward')!.innerHTML =
      rewardProgressHtml(state,'ranked',loungeText('ランク','Ranked','랭크')) +
      rewardProgressHtml(state,'online',loungeText('ノーマル','Casual','일반'));
  });
  q('ranked').onclick=()=>app.rankedLobby();
  q('online').onclick=()=>app.onlineLobby();
  q('deck').onclick=()=>app.deck();
  q('myTier').onclick=()=>app.leaderboard();
  let disposed=false;
  const rankButton=q('myTier');
  const previousRank=lastRank.get(app);
  if(previousRank && previousRank.account===u?.id) rankButton.innerHTML=homeRankHtml(previousRank.rating);
  else rankButton.setAttribute('data-home-pending','');
  const loadRank = () => void api.rankMe().then(r=>{
    if(disposed)return;
    const el=rankButton;
    el.removeAttribute('data-home-pending');
    if(r && u) lastRank.set(app,{account:u.id,rating:r});
    el.innerHTML=r?homeRankHtml(r):loungeText('ティアを取得できませんでした · クリックして再読み込み','Could not load rank · Click to retry','티어를 불러오지 못했습니다 · 눌러서 재시도');
    el.onclick=r?()=>app.leaderboard():loadRank;
  });
  loadRank();
  const stopWarmup=scheduleGameWarmup(wrap,store.list[store.sel].cards);
  if(u && u.id!=='local-guest-user') void api.me().then(fresh=>{if(!disposed&&fresh?.id===u.id&&app.user?.id===u.id) { app.user=fresh; document.dispatchEvent(new Event("lore:user")); }}).catch(()=>{});
  const unsub=onLangChange(()=>app.home());
  return {destroy:()=>{disposed=true;stopWarmup();unsub();document.removeEventListener('lore:user',syncCharacter);stopSeeker();stopDaily();stopGifts();}};
}

/** 문의 모달: 제목+본문 → /api/inquiry → 어드민 대시보드 '문의' 탭. */
export function showInquiryModal(onClose?:()=>void): void {
  const ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = `
    <div class="modal support-dialog inquiry-box">
      <header class="support-dialog-heading"><span class="menu-eyebrow">SUPPORT</span><h2>${t("inquiry.modal.title")}</h2></header>
      <label class="field-label" for="inqTitle">${t("inquiry.field.title")}</label>
      <input class="input" id="inqTitle" maxlength="100" placeholder="${t("inquiry.ph.title")}">
      <label class="field-label" for="inqBody">${t("inquiry.field.body")}</label>
      <textarea class="input inq-textarea" id="inqBody" maxlength="2000" rows="6" placeholder="${t("inquiry.ph.body")}"></textarea>
      <div class="inq-msg" id="inqMsg" role="status"></div>
      <div class="modal-row">
        <button class="btn btn-ghost" id="inqCancel">${t("common.cancel")}</button>
        <button class="btn btn-gold" id="inqSend">${t("inquiry.send")}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);
  const close = () => { ov.remove();onClose?.(); };
  const titleEl = ov.querySelector("#inqTitle") as HTMLInputElement;
  const bodyEl = ov.querySelector("#inqBody") as HTMLTextAreaElement;
  const msgEl = ov.querySelector("#inqMsg") as HTMLElement;
  const sendBtn = ov.querySelector("#inqSend") as HTMLButtonElement;
  (ov.querySelector("#inqCancel") as HTMLElement).onclick = close;
  ov.onclick = (e) => { if (e.target === ov) close(); };
  for (const field of [titleEl,bodyEl]) {
    field.setAttribute('aria-describedby','inqMsg');
    field.required=true;
    field.oninput=()=>{field.removeAttribute('aria-invalid');if(titleEl.value.trim()&&bodyEl.value.trim())msgEl.textContent='';};
  }
  titleEl.focus();
  sendBtn.onclick = () => {
    const title = titleEl.value.trim();
    const body = bodyEl.value.trim();
    if (!title || !body) {
      if(!title)titleEl.setAttribute('aria-invalid','true');
      if(!body)bodyEl.setAttribute('aria-invalid','true');
      (!title?titleEl:bodyEl).focus();
      msgEl.className = "inq-msg err"; msgEl.textContent = t("inquiry.need"); return; }
    setBusy(sendBtn,true);
    msgEl.textContent='';
    sendBtn.textContent = t("inquiry.sending");
    void api.sendInquiry(title, body).then(() => {
      const box = ov.querySelector(".inquiry-box") as HTMLElement;
      box.innerHTML = `
        <header class="support-dialog-heading"><span class="menu-eyebrow">SUPPORT</span><h2>${t("inquiry.modal.title")}</h2></header>
        <div class="inq-done" role="status">${homeIcon("check")} ${t("inquiry.sent")}</div>
        <div class="modal-row"><button class="btn btn-gold btn-block" id="inqOk">${t("common.confirm")}</button></div>`;
      (box.querySelector("#inqOk") as HTMLElement).onclick = close;
      (box.querySelector("#inqOk") as HTMLElement).focus();
    }).catch(() => {
      setBusy(sendBtn,false);
      sendBtn.textContent = t("inquiry.send");
      msgEl.className = "inq-msg err";
      msgEl.textContent = t("inquiry.fail");
    });
  };
}

/** Invite-campaign modal: share link + invitee progress (max 3). */
export async function showInviteModal(signal?:AbortSignal,onClose?:()=>void): Promise<void> {
  let data: Awaited<ReturnType<typeof api.inviteMe>>;
  try { data = await api.inviteMe(); } catch {
    if(signal?.aborted)return;
    const overlay=document.createElement('div');
    overlay.className='overlay';
    overlay.innerHTML=`<div class="modal"><h2>${t('invite.title')}</h2><div data-feedback></div><button class="btn" data-cancel>${t('common.cancel')}</button></div>`;
    retryMessage(overlay.querySelector('[data-feedback]')!,t('lobby.connerr'),()=>{
      overlay.remove();void showInviteModal(signal,onClose);
    });
    overlay.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>{overlay.remove();onClose?.();};
    document.body.append(overlay);return;
  }
  if(signal?.aborted)return;
  const link = `${location.origin}/?ref=${data.code}`;

  const ov = document.createElement("div");
  ov.className = "overlay";
  const stLabel = (s: string) => s === "earned" ? t("invite.status.earned") : s === "paid" ? t("invite.status.paid") : t("invite.status.pending");
  ov.innerHTML = `
    <div class="modal support-dialog invite-box">
      <header class="support-dialog-heading"><span class="menu-eyebrow">INVITE A FRIEND</span><h2>${t("invite.title")}</h2></header>
      <div class="inv-desc">${t("invite.desc")}</div>
      <div class="invite-progress"><span>${loungeText("招待人数", "Friends invited", "초대한 친구")}</span><strong>${data.invites.length}<small> / ${data.limit}</small></strong></div><label class="field-label" for="invLink">${t("invite.link")}</label>
      <div class="invite-link-row">
        <input class="input" id="invLink" readonly value="${link}">
        <button class="btn btn-gold" id="invCopy">${t("invite.copy")}</button>
      </div>
      <div class="invite-list">
        ${data.invites.length === 0 ? `<div class="inv-row inv-empty">${t("invite.empty")}</div>`
          : data.invites.map((v) => `<div class="inv-row"><span>${v.display.replace(/[<>&]/g, "")}</span><span class="inv-st ${v.status}">${stLabel(v.status)}</span></div>`).join("")}
      </div>
      <div class="modal-row"><button class="btn btn-ghost btn-block" id="invClose">${t("common.confirm")}</button></div>
    </div>`;
  document.body.appendChild(ov);
  const close=()=>{ov.remove();onClose?.();};
  (ov.querySelector("#invClose") as HTMLElement).onclick = close;
  ov.onclick = (e) => { if (e.target === ov) close(); };
  const copy=ov.querySelector<HTMLButtonElement>('#invCopy')!;
  const feedback=document.createElement('p');feedback.setAttribute('role','status');copy.parentElement!.after(feedback);
  copy.onclick = async () => {
    const inp = ov.querySelector("#invLink") as HTMLInputElement;
    inp.select();
    try {
      await navigator.clipboard.writeText(link);
      feedback.textContent=t('invite.copied');
    } catch {
      feedback.textContent=loungeText('リンクを選択してコピーしてください。','Select the link and copy it.','링크를 선택해서 복사하세요.');
      inp.focus();inp.select();
    }
  };
}
