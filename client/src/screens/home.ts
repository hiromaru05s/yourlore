import { hasQuestXP } from '../shared/seasonPass';
import {action,setBusy,retryMessage} from '../ui/designSystem';
import {mountGiftInbox} from '../ui/giftInbox';
import { claimable } from '../ui/marketPass';
import { hasClaimableDaily, mountDailyRewards, rewardProgressHtml } from '../ui/dailyRewards';
// ============================================================
// LORE — post-login HOME. Choose a duel before preparing a deck.
// ============================================================
import type { App, Screen } from "../router";
import { api } from "../net/api";
import { t, onLangChange, esc } from "../i18n";
import { icon } from '../../expedition/client/icons.mjs';
import { loungeText } from "../ui/loungeText";
import { deckStoreForUser } from "../shared/cards";
import {collectionProgress,starterCollection} from '../shared/collection';
import {mountFeatures} from '../../expedition/client/features.mjs';
import '../styles/homeGallery.css';
import '../styles/profileAppearance.css';
import '../styles/homeTutorial.css';

import {scheduleGameWarmup} from './lazyGame';
import {starFrame,starArrow} from '../ui/starFrame';

// Landscape versions of the card menu contour keep the slant and the star proportional to height.
const bannerFrame = starFrame(628,102,14, [
  [14,0],[249,0],[255,6],[359,6],[365,0],[600,0],[614,14],[614,88],
  [600,102],[329,102],[323,96],[291,96],[285,102],[14,102],[0,88],[0,14],
], 'M5 31V19L19 5H247L253 11H361L367 5H595L609 19V31M5 71V83L19 97H283L289 91H325L331 97H595L609 83V71',
   'M16 7L7 16L8 8Z M598 7L607 16L606 8Z M7 86L16 95L8 94Z M598 95L607 86L606 94Z');

export function mountHome(app: App): Screen {
  const u = app.user;
  const wrap = document.createElement("div");
  wrap.className = "screen lounge-home-screen";
  const store = deckStoreForUser(u);
  const active = store.list[store.sel];
  const l=loungeText;
  const modes=[
    {id:'ranked',glyph:'duel',en:'Ranked Duel',title:l('ランクマッチ','Ranked Match','랭크 매치'),art:'cards/CHOSEN_KNIGHT',go:()=>app.prepareMatch(true)},
    {id:'online',glyph:'play',en:'Casual Duel',title:l('ノーマルマッチ','Casual Match','일반 매치'),art:'cards/DRAGON_RIDER',go:()=>app.prepareMatch(false)},
    {id:'league',glyph:'lock',en:'League',title:l('リーグ戦','League','리그전'),art:'cards/TRUMPET',go:()=>wrap.querySelector<HTMLDialogElement>('#leagueNotice')!.showModal()},
    {id:'solo',glyph:'book',en:'Single',title:l('シングル','Single','싱글'),art:'single-story/chapters-v2/chapter-1',go:()=>app.single()},
    {id:'collection',glyph:'cards',en:'Collection',title:l('コレクション','Collection','컬렉션'),art:'cards/ELF_HAVEN',go:()=>app.collection()},
  ];
  wrap.innerHTML = `
    <section class="homeGallery">
      <nav class="modeList" aria-label="${l('モード選択','Play modes','모드 선택')}">
        ${modes.map(m=>`<button type="button" class="modeEntry" id="${m.id}">
          <i class="seal" aria-hidden="true">${icon(m.glyph)}</i><span class="legend"><small aria-hidden="true">${m.en}</small><strong>${m.title}</strong></span>
        </button>`).join('')}
      </nav>
      <div class="modeArt" aria-hidden="true"><div><small></small><strong></strong><span></span></div></div>
    </section>
    <dialog class="lds-dialog" id="leagueNotice" aria-labelledby="leagueTitle" closedby="any">
     <h2 id="leagueTitle">${modes[2].title}</h2><p>${l('準備中','Coming soon','준비 중')}</p>
     <form method="dialog"><button class="lds-button" data-variant="primary">${t('help.close')}</button></form>
    </dialog>
    <section class="lounge-home-main">
      <button class="gift-mail" id="homeGifts" type="button"></button>
      <div class="home-news" style="--frame-shape:${bannerFrame.shape}">
        <button type="button" id="homeNews" class="mode-feature" aria-haspopup="dialog" aria-controls="homePassInfo">
          <span class="feature-slide" data-dialog="homePassInfo">
            <small>${loungeText('プレミアムパス','Premium pass','프리미엄 패스')}</small>
            <strong>${loungeText('アチューンの願い','Attune’s Wish','어튠의 소원')}</strong>
          </span>
          <span class="feature-slide" data-dialog="dailyReward" hidden aria-hidden="true">
            <small>${loungeText('本日の報酬','Today’s rewards','오늘의 보상')}</small>
            <strong>${loungeText('デイリークエスト','Daily quests','일일 퀘스트')}</strong>
          </span>
          ${starArrow}${bannerFrame.frame}
        </button>
        <div class="news-controls">
          <button type="button" data-slide aria-pressed="true" aria-label="${loungeText('アチューンの願い','Attune’s Wish','어튠의 소원')}"></button>
          <button type="button" data-slide aria-pressed="false" aria-label="${loungeText('デイリークエスト','Daily quests','일일 퀘스트')}"></button>
          <button type="button" class="feature-pause"></button>
        </div>
      </div>
    </section>
    <dialog id="homePassInfo" class="lds-dialog" closedby="any">
      <img src="/art/market/attune-wish.webp" alt="">
      <h2>${loungeText('アチューンの願い','Attune’s Wish','어튠의 소원')}</h2>
      <p>${loungeText('デイリー・ウィークリークエストを達成して、プレミアムパスの追加XPを獲得しよう。','Complete daily and weekly quests for extra premium pass XP.','일일 및 주간 퀘스트를 완료하고 프리미엄 패스 추가 XP를 획득하세요.')}</p>
      <button class="lds-button" data-variant="primary" id="viewPass">${loungeText('プレミアムパスを開く','Open premium pass','프리미엄 패스 열기')}</button>
      <button class="lds-button" id="closePass">${t('help.close')}</button>
    </dialog>
    <dialog class="lds-dialog" id="dailyReward" aria-labelledby="dailyTitle" closedby="any">
      <header class="dq-heading">
        <strong id="dailyTitle">${icon('journal')}${loungeText('デイリークエスト','Daily quests','일일 퀘스트')}</strong>
        <span aria-hidden="true">${loungeText('DAILY QUESTS','','DAILY QUESTS')}</span>
        <div class="dq-reset" hidden>${icon('loop')}${loungeText('更新まで','Resets in','갱신까지')} <time></time></div>
        <button type="button" class="lds-button" data-variant="icon" id="closeQuests" aria-label="${esc(t('help.close'))}">${icon('close')}</button>
      </header>
      <div class="home-quest-list"></div>
      <div class="home-shards">
        <strong><img src="/art/lounge/icons/shard-blue.svg" alt="">${loungeText('本日の対戦報酬','Match rewards today','오늘의 대전 보상')}</strong>
        <div id="modeReward"></div>
      </div>
    </dialog>`;
  app.root.appendChild(wrap);
  const stopGifts=mountGiftInbox(app,wrap.querySelector<HTMLButtonElement>('#homeGifts')!);
  const art=wrap.querySelector<HTMLElement>('.modeArt')!;
  const entries=Array.from(wrap.querySelectorAll<HTMLButtonElement>('.modeEntry'));
  function highlight(i:number){
    const m=modes[i];
    entries.forEach((el,j)=>el.classList.toggle('lit',j===i));
    art.dataset.mode=m.id;
    art.style.setProperty('--back','url(/art/'+m.art+'.webp)');
    art.querySelector('small')!.textContent=m.en;
    art.querySelector('strong')!.textContent=m.title;
    const progress=collectionProgress(starterCollection(app.user?.starterCards));
    art.querySelector('span')!.textContent=[
      l('対戦準備へ','Prepare','대전 준비'),l('対戦準備へ','Prepare','대전 준비'),
      l('準備中','Coming soon','준비 중'),l('物語と修練','Story & Training','스토리와 수련'),
      l('スターター','Starters','스타터')+'　'+progress.discovered+' / '+progress.total,
    ][i];
    art.onclick=m.go;
  }
  entries.forEach((button,i)=>{
    button.onmouseenter=button.onfocus=()=>highlight(i);
    button.onclick=modes[i].go;
  });
  highlight(0);
  const q=(id:string)=>wrap.querySelector<HTMLButtonElement>('#'+id)!;
  const dailyPanel = wrap.querySelector<HTMLDialogElement>('#dailyReward')!;
  // Keep the short captions separate from the full accessible names.
  const shortcuts = document.createElement('div');
  shortcuts.className = 'home-shortcuts lore-design';
  const pass = action(loungeText('パス','Pass','패스'),'primary','book');
  pass.id = 'homeSeasonPass';
  pass.title = loungeText('プレミアムパス','Premium pass','프리미엄 패스');
  pass.setAttribute('aria-label',pass.title);
  pass.onclick = () => app.seasonPass();
  const quests = action(loungeText('デイリー','Daily','일일'),'secondary','journal');
  quests.id = 'openQuests';
  quests.classList.add('home-quests');
  quests.title = loungeText('デイリークエスト','Daily quests','일일 퀘스트');
  quests.setAttribute('aria-label',quests.title);
  quests.setAttribute('aria-haspopup','dialog');
  quests.setAttribute('aria-controls',dailyPanel.id);
  quests.onclick = () => dailyPanel.showModal();
  shortcuts.append(pass,quests);
  document.body.append(shortcuts);
  q('closeQuests').onclick=()=>dailyPanel.close();
  let disposed = false, passRequest = 0, dailyReset = 0;
  const resetClock=dailyPanel.querySelector<HTMLElement>('.dq-reset')!;
  const resetTime=resetClock.querySelector('time')!;
  let clock:ReturnType<typeof setInterval>|undefined;
  const updateClock=()=>{
    resetClock.hidden=!dailyReset;
    const seconds=Math.max(0,Math.ceil((dailyReset-Date.now())/1000));
    resetTime.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
      .map(n=>String(n).padStart(2,'0')).join(':');
  };
  dailyPanel.ontoggle=()=>{
    clearInterval(clock);
    if(dailyPanel.open&&!disposed){updateClock();clock=setInterval(updateClock,1000);}
  };
  const markReady = (button: HTMLButtonElement, ready: boolean) => {
    button.toggleAttribute('data-claimable', ready);
    const suffix = loungeText('、受け取れる報酬あり', ', rewards available', ', 수령 가능한 보상 있음');
    button.setAttribute('aria-label', button.title + (ready ? suffix : ''));
  };
  // Daily claims grant pass XP. Recheck the pass alongside each fresh daily
  // request (entry, focus, settlement, claim and reset), never from cached XP.
  const refreshPass = () => {
    if (dailyReset <= Date.now()) markReady(quests, false);
    if (!document.body.classList.contains('integrated')) return;
    const request = ++passRequest;
    void api.seasonPass().then(state => {
      if (disposed || request !== passRequest || app.user?.id !== u?.id) return;
      markReady(pass, claimable(state).length > 0 || hasQuestXP(state));
    }).catch(() => { /* Keep the last confirmed state until the next refresh. */ });
  };
  const stopDaily=mountDailyRewards(app,dailyPanel.querySelector<HTMLElement>('.home-quest-list')!,state=>{
    dailyReset = state.resetsAt;
    updateClock();
    markReady(quests, dailyReset > Date.now() && hasClaimableDaily(state));
    wrap.querySelector('#modeReward')!.innerHTML =
      rewardProgressHtml(state,'ranked',loungeText('ランク','Ranked','랭크')) +
      rewardProgressHtml(state,'online',loungeText('ノーマル','Casual','일반'));
  },refreshPass);
  const passInfo=wrap.querySelector<HTMLDialogElement>('#homePassInfo')!;
  q('closePass').onclick=()=>passInfo.close();
  q('viewPass').onclick=()=>{passInfo.close();app.seasonPass();};
  const rail=wrap.querySelector<HTMLElement>('.home-news')!;
  const slides=mountFeatures(rail,label=>label.includes('再開')?
    loungeText(label,'Resume slideshow','자동 전환 재개'):loungeText(label,'Pause slideshow','자동 전환 일시 정지'));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const syncNews=()=>slides.sync(!app.root.inert,!motion.matches);
  const visibility=new MutationObserver(syncNews);
  visibility.observe(app.root,{attributes:true,attributeFilter:['inert']});
  motion.addEventListener('change',syncNews);
  document.addEventListener('visibilitychange',syncNews);
  rail.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slides.step(e.key==='ArrowLeft'?-1:1);}
  };
  syncNews();
  const stopWarmup=scheduleGameWarmup(wrap,active.cards);
  if(u && u.id!=='local-guest-user') void api.me().then(fresh=>{if(!disposed&&fresh?.id===u.id&&app.user?.id===u.id) { app.user=fresh; document.dispatchEvent(new Event("lore:user")); }}).catch(()=>{});
  const unsub=onLangChange(()=>app.home());
  return {destroy:()=>{disposed=true;visibility.disconnect();motion.removeEventListener('change',syncNews);
    document.removeEventListener('visibilitychange',syncNews);slides.destroy();
    clearInterval(clock);shortcuts.remove();stopWarmup();unsub();stopDaily();stopGifts();}};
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
        <div class="inq-done" role="status">${icon("check")} ${t("inquiry.sent")}</div>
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
