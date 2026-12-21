import {mountGiftInbox} from '../ui/giftInbox';
import { mountDailyRewards, rewardProgressHtml } from '../ui/dailyRewards';
import { type ProgressionState } from '../shared/progression';
// ============================================================
// LORE — post-login HOME. Choose Random Online or Bot match.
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
import { homeIcon } from "../ui/homeIcons";
import {scheduleGameWarmup} from './lazyGame';
import {mountHomeDuelButton} from '../ui/homeDuelButton';


const lastRank = new WeakMap<App,{account:string;rating:NonNullable<Awaited<ReturnType<typeof api.rankMe>>>}>();
export function mountHome(app: App, afterEntrance?: Promise<void>): Screen {
  const u = app.user;
  const wrap = document.createElement("div");
  wrap.className = "screen lounge-home-screen";
  const store=sanitizeDecks(u?.decks ?? null);
  wrap.innerHTML = `
    <section class="home-companion" aria-label="${esc(loungeText('シーカー','Seeker','시커'))}">
      <div class="home-standing-seeker"></div>
    </section>
    <section class="lounge-home-main">
      <button type="button" id="singlePlay" class="record-entrance">
        <small aria-hidden="true">01</small>
        <strong>${loungeText('シングル','Single','싱글')}</strong>
        <span>${loungeText('物語・対戦・修練','Story · Duel · Training','스토리 · 대전 · 수련')}</span>
      </button>
      <section class="lounge-play" aria-label="${esc(t("home.ranked.title"))}">
        <button class="gift-mail" id="homeGifts" type="button"></button>
        <div class="lounge-mode-tabs" role="group" aria-label="${esc(loungeText('対戦モード','Duel mode','대전 모드'))}">
          <button id="rankedMode" aria-pressed="true">${loungeText('ランク','Ranked','랭크')}</button>
          <button id="online" aria-pressed="false">${loungeText('ノーマル','Casual','일반')}</button>
        </div>
        <button type="button" class="mode-reward" popovertarget="dailyReward">
          <span class="quest-name">${loungeText('デイリークエスト','Daily quests','일일 퀘스트')} ›</span>
          <span id="modeReward"></span>
        </button>
        <button class="lounge-play-button home-duel-button" id="ranked"><small aria-hidden="true">DUEL</small><strong>${t("home.ranked.title")}</strong><span>${t("home.enterDuel")} →</span></button>
        <button id="myTier" class="lounge-rank-info" aria-live="polite" aria-label="${t("lb.title")}">${t("lb.title")}</button>
      </section>
      <button class="lounge-active-deck" id="deck" aria-label="${esc(t("home.deck.title"))}">
        <span class="lounge-deck-preview" aria-hidden="true">${["STARTER_MANA",...store.list[store.sel].cards].slice(0,3).map(id=>`<img src="${artUrl.sm(id)}" alt="" loading="lazy">`).join("")}</span>
        <span class="lounge-deck-label"><small>${t("deck.inuse")}</small><strong>${esc(store.list[store.sel].name || t("deck.slot").replace("{n}",String(store.sel+1)))}</strong><span>${t("home.deck.title")}</span></span>${homeIcon("arrow")}
      </button>
      <section class="home-daily-reward" id="dailyReward" popover="auto"></section>
    </section>`;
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
  const duelButton=mountHomeDuelButton(q('ranked'), afterEntrance);
  let mode: 'ranked'|'online'='ranked';
  let rewards:ProgressionState|undefined;
  const dailyPanel = wrap.querySelector<HTMLElement>('#dailyReward')!;
  // A native popover must leave the top layer before the existing replacement dialog opens.
  dailyPanel.addEventListener('click', e => {
    if ((e.target as Element).closest('[data-quest]:enabled')) dailyPanel.hidePopover?.();
  });
  const stopDaily=mountDailyRewards(app,dailyPanel,state=>{rewards=state;wrap.querySelector('#modeReward')!.innerHTML=rewardProgressHtml(rewards,mode);});
  const selectMode=(next:typeof mode)=>{
    mode=next;
    wrap.querySelector('#modeReward')!.innerHTML=rewardProgressHtml(rewards,mode);
    for(const [id,key] of [['rankedMode','ranked'],['online','online']])q(id).setAttribute('aria-pressed',String(mode===key));
    duelButton.setMode(mode);
    wrap.querySelector('.lounge-play')!.setAttribute('aria-label',t(`home.${mode}.title`));
  };
  selectMode('ranked');
  q('rankedMode').onclick=()=>selectMode('ranked');
  q('online').onclick=()=>selectMode('online');
  q('ranked').onclick=()=>mode==='ranked'?app.rankedLobby():app.onlineLobby();
  q('singlePlay').onclick=()=>app.single();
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
  return {destroy:()=>{disposed=true;duelButton.destroy();stopWarmup();unsub();document.removeEventListener('lore:user',syncCharacter);stopSeeker();stopDaily();stopGifts();}};
}

/** 문의 모달: 제목+본문 → /api/inquiry → 어드민 대시보드 '문의' 탭. */
export function showInquiryModal(): void {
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
  const close = () => ov.remove();
  const titleEl = ov.querySelector("#inqTitle") as HTMLInputElement;
  const bodyEl = ov.querySelector("#inqBody") as HTMLTextAreaElement;
  const msgEl = ov.querySelector("#inqMsg") as HTMLElement;
  const sendBtn = ov.querySelector("#inqSend") as HTMLButtonElement;
  (ov.querySelector("#inqCancel") as HTMLElement).onclick = close;
  ov.onclick = (e) => { if (e.target === ov) close(); };
  titleEl.focus();
  sendBtn.onclick = () => {
    const title = titleEl.value.trim();
    const body = bodyEl.value.trim();
    if (!title || !body) { msgEl.className = "inq-msg err"; msgEl.textContent = t("inquiry.need"); return; }
    sendBtn.disabled = true;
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
      sendBtn.disabled = false;
      sendBtn.textContent = t("inquiry.send");
      msgEl.className = "inq-msg err";
      msgEl.textContent = t("inquiry.fail");
    });
  };
}

/** Invite-campaign modal: share link + invitee progress (max 3). */
export async function showInviteModal(signal?:AbortSignal): Promise<void> {
  let data: Awaited<ReturnType<typeof api.inviteMe>>;
  try { data = await api.inviteMe(); } catch { return; }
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
  (ov.querySelector("#invClose") as HTMLElement).onclick = () => ov.remove();
  ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
  (ov.querySelector("#invCopy") as HTMLButtonElement).onclick = () => {
    const inp = ov.querySelector("#invLink") as HTMLInputElement;
    inp.select();
    void navigator.clipboard?.writeText(link).catch(() => document.execCommand("copy"));
    (ov.querySelector("#invCopy") as HTMLButtonElement).textContent = t("invite.copied");
  };
}
