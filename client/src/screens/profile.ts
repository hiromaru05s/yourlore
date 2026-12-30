import {icon} from '../../expedition/client/icons.mjs';
import {editEmotes} from '../ui/emoteMenu';
import {retryMessage,setBusy,shardLabel} from '../ui/designSystem';
import {renderProfileRecord,type RecordSession} from '../ui/profileRecord';
import {renderRankedProfile} from '../ui/rankedProfile';
import {appearanceTitle, openAppearancePicker} from '../ui/appearancePicker';
import {profileBackground} from '../shared/profileAppearance';
import {saveLocalAppearance} from '../dev/localAccount';
import {mountUsernameForm} from '../ui/usernameForm';
import {mountProfileMedals,type MedalView} from '../ui/profileMedals';
import {medalHtml} from '../ui/medal';
import {renderQuality,setRenderQuality} from '../ui/renderDensity';
import { menuIcon as homeIcon } from "../ui/designSystem";
import { loungeText, simulatedResultsNote } from "../ui/loungeText";
import { confirmDialog } from "../ui/modal";
// ============================================================
// LORE — profile screen. For the signed-in user it's TABBED:
//   · 프로필  — avatar / rename / badges / record / recent matches
//   · 설정    — SFX volume / privacy / coupon / Shards / language / logout
// Viewing ANOTHER player's profile shows the overview only (read-only,
// honoring their stats_public setting).
// ============================================================
import type { App, Screen } from "../router";
import { api, type Profile } from "../net/api";
import { t, onLangChange, getLang, setLang, type Lang } from "../i18n";
import { avatarHtml } from "../ui/social";
import { getSfxVolume, setSfxVolume, sfx } from "../ui/sound";

function esc(s: string): string { return s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]!)); }

function fmtDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

export type ProfileTab = "emotes" | "overview" | "owned" | "progress" | "h2h" | "settings";
type Tab = ProfileTab;

export function mountProfile(app: App, userId?: string, initialTab?: ProfileTab): Screen {
  const wrap = document.createElement("div");
  wrap.className = "screen tut-screen";
  app.root.appendChild(wrap);

  let dead = false;
  let closeAppearance: (()=>void)|undefined;
  let closeRename: (()=>void)|undefined;
  let logoutPending = false;
  let couponPending = false;
  let logoutError = "";
  const medalViews:Record<"owned"|"progress",MedalView>={owned:{},progress:{}};
  let disposeMedals: (()=>void)|undefined;
  let recordSession:RecordSession={};
  let h2hScroll=0;
  let leaveRecord:(()=>void)|undefined;
  let cached: Profile | null = null;
  let tab: Tab = initialTab ?? "overview";

  const isSelf = (): boolean => !!cached?.self;

  // ---- shell (head + optional tab bar + body) ----
  const build = (): void => {
    wrap.classList.toggle('self-profile', isSelf());
    wrap.innerHTML = `
      <div class="tut">
        <button type="button" class="btn btn-ghost lore-button-quiet profile-page-close" aria-label="${loungeText('閉じる','Close','닫기')}">×</button>
        <div class="tut-head">
          <button class="btn btn-ghost" id="back">← ${t("common.back")}</button>
          <div class="support-heading"><span class="menu-eyebrow">${tab === "settings" ? "PREFERENCES" : "SEEKER PROFILE"}</span><h2>${t(tab === "settings" ? "home.settings" : "profile.title")}</h2><p class="menu-subtitle">${tab === "settings" ? loungeText("音・言語・公開範囲を、あなたに合わせて。", "Make LORE your own.", "소리, 언어, 공개 범위를 설정하세요.") : loungeText("デュエルの記録と、シーカーの現在地。", "Your duels, your progress.", "듀얼 기록과 시커의 현재 위치.")}</p></div>
        </div>
        ${isSelf() ? `
        <div class="pf-tabs">
          <button class="pf-tab" data-tab="overview">${homeIcon("profile")} ${loungeText('戦績','Record','전적')}</button>
          <button class="pf-tab" data-tab="owned">${loungeText("獲得勲章","Honors","보유 훈장")}</button>
          <button class="pf-tab" data-tab="progress">${loungeText("勲章進捗","Progress","훈장 진행")}</button>
          <button class="pf-tab" data-tab="h2h">${homeIcon("duel")} ${loungeText('直接対決','Head-to-head','상대 전적')}</button>
          <button class="pf-tab" data-tab="emotes">${loungeText('エモート','Emotes','이모트')}</button>
          <button class="pf-tab" data-tab="settings">${homeIcon("settings")} ${t("profile.tab.settings")}</button>
        </div>` : ""}
        <div class="tut-body" id="pbody"><div class="pf-loading">…</div></div>
      </div>`;
    (wrap.querySelector("#back") as HTMLElement).onclick = () => app.home();
    wrap.querySelector<HTMLButtonElement>('.profile-page-close')!.onclick = () => app.home();
    wrap.querySelectorAll<HTMLButtonElement>(".pf-tab").forEach((b) => {
      b.onclick = () => {
        const next = b.dataset.tab as Tab;
        if (next === tab) return;
        tab = next; sfx("pop"); renderTab();
        b.focus({preventScroll:true});
      };
    });
  };

  const body = (): HTMLElement => wrap.querySelector("#pbody") as HTMLElement;

  const load = async (): Promise<void> => {
    let p: Profile;
    try {
      const guest = app.user;
      if (guest?.id === 'local-guest-user' && (!userId || userId === guest.id)) {
        p = {id:guest.id, display:guest.display, avatar:guest.avatar ?? null, background:guest.background,
          badge:null, created_at:0, self:true, credits:guest.credits, wins:guest.wins, losses:guest.losses};
      } else p = await api.profile(userId); } catch { if (dead) return; retryMessage(body(),t("login.err.generic"),()=>void load()); return; }
    if (dead) return;
    recordSession={};
    cached = p;
    build();      // rebuild so the tab bar appears once we know self/other
    renderTab();
  };

  const renderTab = (): void => {
    if (!cached) return;
    if(wrap.dataset.profileTab==='h2h')h2hScroll=body().scrollTop;
    leaveRecord?.();leaveRecord=undefined;
    disposeMedals?.();
    disposeMedals = undefined;
    const record = cached.self && tab === "overview";
    wrap.dataset.profileTab = tab;
    wrap.classList.toggle("record-screen", record);
    wrap.querySelectorAll<HTMLButtonElement>(".pf-tab").forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const selected=wrap.querySelector<HTMLElement>('.pf-tab.is-active');
    if(selected && selected.parentElement && selected.parentElement.scrollWidth>selected.parentElement.clientWidth){
      selected.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    const panel = body();
    panel.onscroll = null;
    panel.className = record ? "record-body" : "tut-body";
    panel.classList.toggle("pf-overview", tab === "overview" && !cached.self);
    panel.removeAttribute("aria-busy");
    panel.scrollTop = 0;
    if (!cached.self || tab === "overview") renderOverview(cached);
    else if(tab==='emotes')editEmotes(panel);
    else if (tab === "owned"  || tab === "progress") {
      const profile=cached;
      if(!profile.medals){body().innerHTML=`<p>${loungeText('勲章を読み込めませんでした。再読み込みしてください。','Could not load honors. Please reload.','훈장을 불러오지 못했습니다. 새로고침해 주세요.')}</p>`;return;}
      disposeMedals=mountProfileMedals(body(),profile.medals,tab==='owned',async id=>{
        const result=await api.updateMe({badge:id});profile.badge=result.badge;
        if(app.user?.id===profile.id){app.user.badge=result.badge;document.dispatchEvent(new Event('lore:user'));}
      },medalViews[tab]);
    }
    else if (tab === "h2h") renderH2H(cached);
    else renderSettings(cached);
  };

  // ============================================================
  // TAB: overview
  // ============================================================
  const renderOverview = (p: Profile): void => {
    if(p.self){
      const host=body();
      host.innerHTML=`
        <div class="record-id">
          <button type="button" class="pf-ava pf-edit-look lds-button" data-edit-look aria-label="${appearanceTitle()}" title="${appearanceTitle()}">${avatarHtml(p.avatar,p.display,44)}</button>
          <button type="button" class="lds-button" id="renameBtn" title="${t('profile.rename')}" aria-label="${t('profile.rename')}"><b id="pfName">${esc(p.display)}</b>${homeIcon('edit')}</button>
          ${medalHtml(p.medals?.equipped??p.badge)}
          ${p.created_at ? `<small class="pf-joined">${fmtDate(p.created_at)} 〜</small>` : ''}
        </div>
        <div data-profile-record></div>`;
      leaveRecord=renderProfileRecord(host.querySelector<HTMLElement>('[data-profile-record]')!,p,recordSession);
    }else{
      body().innerHTML='<div class="pf-ranked-content" data-ranked-profile></div>';
      renderRankedProfile(body().querySelector<HTMLElement>('[data-ranked-profile]')!,p);
      return;
    }

    body().querySelector<HTMLButtonElement>('[data-edit-look]')!.onclick = () => {
      closeAppearance = openAppearancePicker(p.avatar, p.background, async (avatar, background) => {
        const user = app.user;
        if (!user || user.id !== p.id) throw new Error(t('login.err.generic'));
        if (user.id === 'local-guest-user') saveLocalAppearance(avatar, background);
        else {
          const saved = await api.updateMe({...(avatar !== p.avatar && avatar ? {avatar} : {}), background});
          avatar = saved.avatar; background = profileBackground(saved.background);
        }
        if (app.user?.id === p.id) {
          Object.assign(app.user, {avatar, background});
          document.dispatchEvent(new Event('lore:user'));
        }
        Object.assign(p, {avatar, background});
        if (!dead && cached === p) renderTab();
      });
    };

    // ---- rename ----
    (body().querySelector("#renameBtn") as HTMLElement | null)?.addEventListener("click", () => {
      closeRename?.();
      const ov=document.createElement('div');ov.className='overlay';
      ov.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="rename-title"><h2 id="rename-title">${t('profile.rename')}</h2><div data-rename-form></div><button class="btn btn-ghost" data-cancel>${t('common.cancel')}</button></div>`;
      document.body.append(ov);
      const dispose=mountUsernameForm(ov.querySelector('[data-rename-form]')!,app,p.display,()=>{closeRename?.();if(!dead)void load();});
      closeRename=()=>{
        dispose();ov.remove();closeRename=undefined;
        if(!dead)body().querySelector<HTMLButtonElement>('#renameBtn')?.focus();
      };
      ov.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>closeRename?.();
    });

  };

  // ============================================================
  // TAB: head-to-head (self only)
  // ============================================================
  const renderH2H = (p: Profile): void => {
    const rows = p.h2h ?? [];
    body().innerHTML = `
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("duel")}</span>${t("profile.h2h.title")}</h3><p class="set-desc">${loungeText("2回以上対戦した相手を表示します。", "Opponents you have played at least twice.", "2번 이상 대전한 상대를 표시합니다.")}</p>
        ${p.byMode?.ranked?.simulated || p.byMode?.online?.simulated ? `<p class="set-desc">${simulatedResultsNote()}</p>` : ''}
        ${!rows.length ? `<p>${t("profile.h2h.empty")}</p>` : `
        <div class="pf-h2h">
          ${rows.map((r) => {
            const draws=r.games-r.wins-r.losses;
            const rate=r.games?Math.round(r.wins*100/r.games):0;
            return `
              <div class="h2h-pair">
              <button type="button" class="h2h-row" data-id="${esc(r.oppId)}" aria-haspopup="dialog" title="${loungeText('プロフィールを見る','View profile','프로필 보기')}">
                <span class="h2h-opp">${esc(r.oppName || "?")}</span>
                <span class="h2h-rec"><b class="h2h-w">${r.wins}</b>−<b class="h2h-l">${r.losses}</b>${draws?loungeText(' '+draws+'分',' '+draws+'D',' '+draws+'무'):''}</span>
                <span class="h2h-rate">${rate}%</span>
                <span class="h2h-games">${r.games}${t("profile.h2h.games")}</span>
              </button>
              <button type="button" class="h2h-history" data-rival="${esc(r.oppId)}">${loungeText('履歴','History','기록')} ›</button>
              </div>`;
          }).join("")}
        </div>`}
      </section>`;
    body().scrollTop=h2hScroll;
    body().querySelectorAll<HTMLButtonElement>(".h2h-row").forEach(el=>{
      el.onclick=()=>{if(el.dataset.id)void showProfileModal(el.dataset.id,{
        ids:rows.map(r=>r.oppId),title:loungeText('直接対決','Head-to-head','상대 전적')
      });};
    });
    body().querySelectorAll<HTMLButtonElement>("[data-rival]").forEach(el=>{
      el.onclick=()=>{
        recordSession.previous??=recordSession.mode??'all';
        recordSession.mode='all';
        recordSession.filter={opponentId:el.dataset.rival!};
        recordSession.filtered=undefined;
        tab='overview';
        renderTab();
        body().querySelector<HTMLElement>('[data-clear]')?.focus({preventScroll:true});
      };
    });
  };

  // ============================================================
  // TAB: settings
  // ============================================================
  const renderSettings = (p: Profile): void => {
    const credits = p.credits ?? app.user?.credits ?? 0;
    body().innerHTML = `
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("sound")}</span>${t("settings.sound")}</h3>
        <div class="set-row">
          <label class="set-label" for="vol">${t("settings.sound.volume")}</label>
          <input type="range" id="vol" min="0" max="100" step="1" value="${Math.round(getSfxVolume() * 100)}">
          <span class="set-val" id="volVal">${Math.round(getSfxVolume() * 100)}%</span>
          <button class="btn btn-mini btn-ghost" id="volTest">${t("settings.sound.test")}</button>
        </div>
      </section>
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("language")}</span>${t("settings.language")}</h3>
        <div class="set-row">
          <label class="set-label" for="langSel">${t("settings.language")}</label>
          <div class="lang-select"><select id="langSel">
            <option value="ko"${getLang() === "ko" ? " selected" : ""}>한국어</option>
            <option value="ja"${getLang() === "ja" ? " selected" : ""}>日本語</option>
            <option value="en"${getLang() === "en" ? " selected" : ""}>English</option>
          </select></div>
        </div>
        <p class="set-desc">${t("settings.language.desc")}</p>
      </section>
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("home")}</span>${t("settings.privacy")}</h3>
        <div class="set-row">
          <label class="set-label" for="pub">${t("settings.privacy.public")}</label>
          <label class="switch"><input type="checkbox" id="pub" ${p.stats_public !== false ? "checked" : ""}><span class="slider"></span></label>
        </div>
        <p class="set-desc">${t("settings.privacy.desc")}</p>
      </section>
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("gift")}</span>${t("settings.coupon")}</h3>
        <div class="set-row fr-add">
          <input class="input" id="coupon" aria-describedby="couponMsg" aria-label="${t("settings.coupon")}" placeholder="${t("settings.coupon.ph")}" maxlength="32" style="text-transform:uppercase">
          <button class="btn btn-gold" id="couponGo" ${couponPending ? 'disabled' : ''}>${t("settings.coupon.apply")}</button>
        </div>
        <div class="fr-add-msg" id="couponMsg" role="status"></div>
      </section>
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("shard")}</span>${shardLabel('blue')}</h3>
        <div class="set-row"><span class="set-label">${shardLabel('blue')}</span><span class="set-val">${homeIcon("shard")} <b id="credits">${credits.toLocaleString(getLang())}</b></span></div>
      </section>
      <section class="tut-sec">
        <h3><span class="tut-ico">${homeIcon("profile")}</span>${t("settings.account")}</h3>
        ${p.self && app.user?.id === p.id && app.user.email ? `<div class="set-row"><span class="set-label">${t("login.email")}</span><span class="set-val" style="overflow-wrap:anywhere;min-width:0" data-account-email>${esc(app.user.email)}</span></div>` : ""}
        <div class="set-row"><span class="set-label">${p.self ? esc(p.display) : ""}</span>
          <button class="btn btn-ghost" id="logout" ${logoutPending ? 'disabled' : ''}>${t("home.logout")}</button>
        </div>
        <p id="logoutMsg" role="alert">${esc(logoutError)}</p>
      </section>`;

    const qualitySection=document.createElement('section');qualitySection.className='tut-sec';qualitySection.innerHTML=`<h3>${loungeText('描画品質','Graphics','그래픽')}</h3><div class="set-row"><label class="set-label" for="renderQuality">${loungeText('盤面の精細さ','Board detail','보드 선명도')}</label><select id="renderQuality"><option value="balanced">${loungeText('高精細（推奨）','Crisp (recommended)','고해상도 (권장)')}</option><option value="economy">${loungeText('軽量','Economy','경량')}</option><option value="ultra">${loungeText('最高（最大4K）','Ultra (up to 4K)','최고 (최대 4K)')}</option></select></div><p class="set-desc">${loungeText('この端末に保存し、次の対戦から適用します。','Saved on this device. Applies to the next match.','이 기기에 저장되며 다음 대전부터 적용됩니다.')}</p>`;body().children[0].after(qualitySection);const quality=qualitySection.querySelector<HTMLSelectElement>('select')!;quality.value=renderQuality();quality.onchange=()=>setRenderQuality(quality.value);
    // volume
    const vol = body().querySelector("#vol") as HTMLInputElement;
    const volVal = body().querySelector("#volVal") as HTMLElement;
    const updateVolume = () => {
      vol.style.setProperty('--range-fill', vol.value + '%');
      volVal.textContent = vol.value + '%';
    };
    updateVolume();
    vol.oninput = () => { setSfxVolume(Number(vol.value) / 100); updateVolume(); };
    vol.onchange = () => sfx("pop");
    (body().querySelector("#volTest") as HTMLElement).onclick = () => sfx("impact");

    // language (persists to this device; re-renders the whole screen via onLangChange)
    (body().querySelector("#langSel") as HTMLSelectElement).onchange = (e) => setLang((e.target as HTMLSelectElement).value as Lang);

    // privacy
    const pub = body().querySelector("#pub") as HTMLInputElement;
    pub.onchange = () => {
      pub.disabled = true;
      pub.setAttribute('aria-busy','true');
      const feedback = document.createElement('p');
      feedback.setAttribute('role','status');
      pub.closest('section')?.querySelector('.privacy-feedback')?.remove();
      feedback.className='privacy-feedback menu-error';
      pub.closest('section')?.append(feedback);
      void api.updateMe({ stats_public: pub.checked }).then(() => { if (cached) cached.stats_public = pub.checked; sfx("pop"); })
        .catch(() => { pub.checked = !pub.checked; feedback.textContent = loungeText('公開設定を保存できませんでした。もう一度お試しください。','Could not save visibility. Please try again.','공개 설정을 저장하지 못했습니다. 다시 시도하세요.'); sfx("error"); }).finally(() => { pub.disabled = false; pub.removeAttribute('aria-busy'); });
    };

    // coupon
    const couponMsg = body().querySelector("#couponMsg") as HTMLElement;
    const couponInput = body().querySelector("#coupon") as HTMLInputElement;
    const couponButton = body().querySelector("#couponGo") as HTMLButtonElement;
    const redeem = (): void => {
      const code = couponInput.value.trim();
      if (couponPending || dead) return;
      if (!code) {
        couponMsg.textContent=t('settings.coupon.ph');
        couponInput.setAttribute('aria-invalid','true');
        couponInput.focus(); return;
      }
      couponInput.removeAttribute('aria-invalid');
      couponPending = true; setBusy(couponButton,true);
      couponMsg.textContent = "…";
      api.redeemCoupon(code).then((r) => {
        // Keep the account balance fresh even after leaving Settings. An old
        // request must never update the next signed-in account or a new tab's DOM.
        if (app.user?.id === p.id) {
          app.user.credits = r.credits;
          document.dispatchEvent(new Event("lore:user"));
        }
        p.credits = r.credits;
        if (dead) return;
        if (tab === 'settings' && cached === p) {
          const target = body();
          const message = target.querySelector<HTMLElement>('#couponMsg');
          const balance = target.querySelector<HTMLElement>('#credits');
          const input = target.querySelector<HTMLInputElement>('#coupon');
          if (message) message.textContent = `✓ ${t("settings.coupon.ok")} +${r.amount} ${shardLabel('blue')}`;
          if (balance) balance.textContent = r.credits.toLocaleString(getLang());
          if (input && input.value.trim() === code) input.value = "";
        }
        sfx("coin");
      }).catch((e) => { if (!dead && couponMsg.isConnected) { couponMsg.textContent = (e as Error).message;
          if (couponInput.value.trim()===code) {couponInput.setAttribute('aria-invalid','true');couponInput.focus();} sfx("error"); } })
        .finally(() => {
          couponPending = false;
          if (!dead) { const button = body().querySelector<HTMLButtonElement>('#couponGo'); if (button) setBusy(button,false); }
        });
    };
    couponButton.onclick = redeem;
    couponInput.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) redeem(); };

    // logout
    const logoutButton = body().querySelector<HTMLButtonElement>("#logout")!;
    const logoutMsg = body().querySelector<HTMLElement>("#logoutMsg")!;
    logoutButton.onclick = async () => {
      if (logoutPending || dead) return;
      logoutPending = true;
      logoutError = "";
      setBusy(logoutButton,true);
      logoutMsg.textContent = "";
      try {
        const ok = await confirmDialog({ title: t("home.logout"), body: t("settings.logout.confirm"), confirm: t("home.logout"), cancel: t("common.cancel") });
        if (ok && !dead) await app.logout();
      } catch {
        logoutError = loungeText(
          'ログアウトを確認できませんでした。接続を確認して、もう一度ログアウトしてください。',
          'Could not confirm logout. Check your connection and try logging out again.',
          '로그아웃을 확인하지 못했습니다. 연결을 확인한 후 다시 로그아웃해 주세요.',
        );
      } finally {
        logoutPending = false;
        if (!dead) {
          const currentButton = body().querySelector<HTMLButtonElement>('#logout');
          const currentMessage = body().querySelector<HTMLElement>('#logoutMsg');
          if (currentButton) setBusy(currentButton,false);
          if (currentMessage) currentMessage.textContent = logoutError;
        }
      }
    };
  };

  build();
  void load();
  const syncPreferences = () => {
    if (tab !== 'settings' || dead) return;
    const quality = body().querySelector<HTMLSelectElement>('#renderQuality');
    const slider = body().querySelector<HTMLInputElement>('#vol');
    if (quality) quality.value = renderQuality();
    if (slider) {
      slider.value = String(Math.round(getSfxVolume() * 100));
      slider.style.setProperty('--range-fill', slider.value + '%');
      body().querySelector<HTMLElement>('#volVal')!.textContent = slider.value + '%';
    }
  };
  document.addEventListener('lore:settings-close', syncPreferences);
  const unsub = onLangChange(() => { build(); renderTab(); });
  return { destroy: () => { dead = true; document.removeEventListener('lore:settings-close', syncPreferences); leaveRecord?.(); closeAppearance?.(); closeRename?.(); disposeMedals?.(); unsub(); } };
}

interface ProfileList {
  ids:string[];
  title:string;
  restore?:()=>HTMLElement|null;
}

/** Keep the list in place and load only the selected person's public record. */
export async function showProfileModal(userId:string,list?:ProfileList):Promise<void> {
  if(document.querySelector('.ranked-profile-modal'))return;
  const previous=document.activeElement as HTMLElement|null;
  const ids=list?.ids.includes(userId)?list.ids:[userId];
  let index=ids.indexOf(userId),serial=0;
  const title=list?.title??t('profile.title');
  const ov=document.createElement('div');
  ov.className='overlay peer-overlay';
  ov.innerHTML=`<div class="modal ranked-profile-modal" role="dialog" aria-modal="true" aria-label="${esc(t('profile.title'))}">
    <div class="peer-bar">
      <span>${esc(title)}</span>
      <button type="button" data-compare hidden></button>
      ${ids.length>1?`<div class="peer-nav">
        <button type="button" data-step="-1" aria-label="${loungeText('前のプレイヤー','Previous player','이전 플레이어')}">${icon('chev')}</button>
        <span></span>
        <button type="button" data-step="1" aria-label="${loungeText('次のプレイヤー','Next player','다음 플레이어')}">${icon('chev')}</button>
      </div>`:''}
      <button type="button" id="pfClose" class="profile-close" aria-label="${loungeText('閉じる','Close','닫기')}">${homeIcon('close')}</button>
    </div>
    <div role="status" class="peer-announcement"></div>
    <div class="profile-content"></div>
  </div>`;
  const dialog=ov.querySelector<HTMLElement>('[role=dialog]')!;
  const exit=ov.querySelector<HTMLButtonElement>('#pfClose')!;
  const content=ov.querySelector<HTMLElement>('.profile-content')!;
  const steps=ov.querySelectorAll<HTMLButtonElement>('[data-step]');
  const announcement=ov.querySelector<HTMLElement>('.peer-announcement')!;
  steps.forEach(btn=>btn.title=btn.getAttribute('aria-label')!);
  const compare=ov.querySelector<HTMLButtonElement>('[data-compare]')!;
  const view:{section?:string}={};
  let own:Promise<Profile>|undefined;
  const viewer=()=>own??=api.profile().then(p=>{
    if(!p.self)throw Error('Expected own profile');
    return p;
  }).catch(err=>{own=undefined;throw err;});
  const close=()=>{
    ov.remove();
    const opener=previous?.isConnected?previous:list?.restore?.();
    opener?.focus({preventScroll:true});
  };
  async function load(){
    const request=++serial;
    compare.hidden=true;
    compare.onclick=null;
    compare.textContent=loungeText('自分と比較','Compare','나와 비교');
    compare.setAttribute('aria-pressed','false');
    const label=ov.querySelector('.peer-nav span');
    if(label)label.textContent=`${index+1} / ${ids.length}`;
    steps.forEach(btn=>{
      const target=index+Number(btn.dataset.step);
      if((target<0||target>=ids.length)&&document.activeElement===btn)exit.focus({preventScroll:true});
      btn.disabled=target<0||target>=ids.length;
    });
    dialog.setAttribute('aria-label',t('profile.title'));
    announcement.textContent='';
    content.scrollTop=0;
    content.innerHTML=`<div role="status" class="peer-empty">${loungeText('読み込み中…','Loading…','불러오는 중…')}</div>`;
    try{
      const p=await api.profile(ids[index]);
      if(!ov.isConnected||request!==serial)return;
      dialog.setAttribute('aria-label',p.display+' · '+t('profile.title'));
      const host=document.createElement('div');
      host.dataset.rankedProfile='';
      renderRankedProfile(host,p,{button:compare,viewer,view});
      content.replaceChildren(host);
      announcement.textContent=p.display+' '+(host.querySelector('.peer-empty')?.textContent??'');
    }catch{
      if(!ov.isConnected||request!==serial)return;
      content.innerHTML=`<div role="status" class="peer-empty">${loungeText('プロフィールを読み込めませんでした。','Could not load the profile.','프로필을 불러오지 못했습니다.')}
        <button type="button" data-retry>${loungeText('再試行','Retry','재시도')}</button></div>`;
      content.querySelector<HTMLButtonElement>('[data-retry]')!.onclick=()=>{exit.focus();void load();};
    }
  }
  function move(step:number){
    if(index+step<0||index+step>=ids.length)return;
    index+=step;
    void load();
  }
  steps.forEach(btn=>btn.onclick=()=>move(Number(btn.dataset.step)));
  exit.onclick=close;
  ov.onclick=e=>{if(e.target===ov)close();};
  ov.onkeydown=e=>{
    if(e.key==='Escape'){e.stopPropagation();e.preventDefault();close();}
    if(e.key==='Tab'){
      const targets=[...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),summary')].filter(x=>x.getClientRects().length);
      const first=targets[0],last=targets.at(-1);
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
      if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  };
  document.body.append(ov);
  exit.focus({preventScroll:true});
  await load();
}
