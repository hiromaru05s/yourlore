import {loungeText} from '../ui/loungeText';
import {setBusy,retryMessage} from '../ui/designSystem';
import {publishFriendNotifications} from '../ui/friendBadge';
import { menuIcon as homeIcon } from "../ui/designSystem";
// ============================================================
// LORE — friends screen: add/accept/remove friends, online
// presence, profiles, and friendly-match challenges.
// Challenges are polling-based:
//   · challenger: POST /social/challenge → poll until accepted →
//     join the provisioned GameRoom as side 0.
//   · target: sees the challenge in GET /social/friends (5s poll)
//     → accept → joins as side 1.
// ============================================================
import type { App, Screen } from "../router";
import { api, type FriendEntry, type FriendsData } from "../net/api";
import { t, onLangChange } from "../i18n";
import { langSelectEl } from "../ui/langSelect";
import { avatarHtml } from "../ui/social";
import { showProfileModal } from "./profile";
import { confirmDialog } from "../ui/modal";
import { sfx } from "../ui/sound";

function esc(s: string): string { return s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]!)); }

const POLL_LIST_MS = 5000;
const POLL_CHALLENGE_MS = 2000;

export function mountFriends(app: App, host?: HTMLElement, compact = false): Screen {
  const wrap = document.createElement("div");
  wrap.className = "screen tut-screen friends-screen";
  wrap.innerHTML = `
    <div class="topright-lang"></div>
    <div class="tut">
      <div class="tut-head">
        <button class="btn btn-ghost" id="back">← ${t("common.back")}</button>
        <h2 class="menu-sr-title">${t("friends.title")}</h2>
      </div>
      <div class="tut-body">
        <section class="tut-sec fr-add-section">
          <h3><span class="tut-ico">${homeIcon("friends")}</span>${t("friends.add")}</h3>
          <div class="fr-add">
            <input class="input" id="frq" aria-describedby="frMsg" aria-label="${t("friends.add.ph")}" placeholder="${t("friends.add.ph")}" maxlength="80">
            <button class="btn btn-gold" id="frAdd">${t("friends.add")}</button>
          </div>
          <div class="fr-add-msg" id="frMsg" role="status"></div>
        </section>
        <div id="frLists"><div class="pf-loading">…</div></div>
      </div>
    </div>`;
  (host ?? app.root).appendChild(wrap);
  if (compact) wrap.classList.add("friends-compact");
  wrap.querySelector(".topright-lang")!.appendChild(langSelectEl());
  (wrap.querySelector("#back") as HTMLElement).onclick = () => app.home();

  const lists = wrap.querySelector("#frLists") as HTMLElement;
  const msg = wrap.querySelector("#frMsg") as HTMLElement;
  const account=app.user?.id;
  let dead = false;
  let listTimer = 0;
  let listSerial = 0;
  let pollTimer = 0;
  let knownChallenges = new Set<string>();
  let challengeModalOpen = false;
  const modals=new Set<HTMLElement>();
  let outgoingId:string|undefined;
  let outgoingPending=false;

  const cleanup = (): void => { dead = true; clearTimeout(listTimer); clearTimeout(pollTimer);modals.forEach(n=>n.remove());modals.clear();if(outgoingId){void api.challengeCancel(outgoingId).catch(()=>{});outgoingId=undefined;} };

  // ---- add friend ----
  const addFriend = (): void => {
    const q = (wrap.querySelector("#frq") as HTMLInputElement).value.trim();
    const add=wrap.querySelector<HTMLButtonElement>('#frAdd')!;
    const input=wrap.querySelector<HTMLInputElement>('#frq')!;
    if(dead||add.disabled)return;
    if(!q){msg.textContent=t('friends.add.ph');input.setAttribute('aria-invalid','true');input.focus();return;}
    input.removeAttribute('aria-invalid');setBusy(add,true);input.readOnly=true;
    msg.textContent = "…";
    api.friendRequest(q).then((r) => {
      msg.textContent = `✓ ${t("friends.add.sent")} (${r.display})`;
      (wrap.querySelector("#frq") as HTMLInputElement).value = "";
      sfx("pop");
      void refresh();
     }).catch((e) => { msg.textContent = (e as Error).message; input.setAttribute('aria-invalid','true');input.focus();sfx("error"); })
      .finally(()=>{input.readOnly=false;setBusy(add,false);});
  };
  (wrap.querySelector("#frAdd") as HTMLElement).onclick = addFriend;
  (wrap.querySelector("#frq") as HTMLInputElement).onkeydown = (e) => { if (e.key === "Enter") addFriend(); };

  const showError=(error:unknown):void=>{if(dead)return;msg.textContent=(error as Error).message;sfx("error");};

  const pending=new Set<string>();
  async function updateFriend(button:HTMLButtonElement, id:string, request:()=>Promise<unknown>){
    if(pending.has(id)||dead)return;
    pending.add(id);
    const row=button.closest('.fr-row');
    const toggle=(state:boolean)=>row?.querySelectorAll<HTMLButtonElement>('[data-acc],[data-dec],[data-rm]').forEach(b=>setBusy(b,state));
    toggle(true);
    msg.textContent='…';
    try {
      await request();
      if(dead)return;
      msg.textContent=t('common.confirm')+' ✓';
      await refresh();
    } catch(error){showError(error);}
    finally {pending.delete(id);toggle(false);}
  }
  // ---- render ----
  const row = (f: FriendEntry, actions: string): string => `
    <div class="fr-row" data-id="${f.id}">
      ${avatarHtml(f.avatar, f.display, 40)}
      <span class="fr-info">
        <span class="fr-name">${esc(f.display)}</span>
        <span class="fr-state ${f.online ? "on" : ""}">${f.online ? (f.state === "online" || f.state === "bot" ? t("friends.ingame") : t("friends.online")) : t("friends.offline")}</span>
      </span>
      <span class="fr-actions">${actions}</span>
    </div>`;

  const render = (d: FriendsData): void => {
    lists.innerHTML = `
      ${d.incoming.length ? `
      <section class="tut-sec fr-incoming">
        <h3><span class="tut-ico">${homeIcon("mail")}</span>${t("friends.incoming")}</h3>
        ${d.incoming.map((f) => row(f, `
          <button class="btn btn-mini btn-gold" data-acc="${f.id}">${t("friends.accept")}</button>
          <button class="btn btn-mini btn-ghost" data-dec="${f.id}">${t("friends.decline")}</button>`)).join("")}
      </section>` : ""}
      <section class="tut-sec fr-roster">
        <h3><span class="tut-ico">${homeIcon("friends")}</span>${t("friends.title")} (${d.friends.length})</h3>
        ${d.friends.length === 0 ? `<p>${t("friends.empty")}</p>`
          : d.friends.map((f) => row(f, `
            <button class="btn btn-mini btn-primary" data-ch="${f.id}" data-name="${esc(f.display)}" ${f.online ? "" : "disabled"}>${homeIcon("duel")} ${t("friends.challenge")}</button>
            <button class="btn btn-mini btn-ghost" data-pf="${esc(f.id)}" aria-haspopup="dialog" aria-label="${esc(f.display)} · ${t("friends.profile")}">${t("friends.profile")}</button>
            <button class="btn btn-mini btn-ghost fr-x" data-rm="${f.id}" aria-label="${esc(t("friends.remove"))}">${homeIcon("close")}</button>`)).join("")}
      </section>
      ${d.outgoing.length ? `
      <section class="tut-sec fr-outgoing">
        <h3><span class="tut-ico">${homeIcon("mail")}</span>${t("friends.outgoing")}</h3>
        ${d.outgoing.map((f) => row(f, "")).join("")}
      </section>` : ""}
    `;
    lists.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.acc!;
      void updateFriend(b,id,()=>api.friendRespond(id,true));
    });
    lists.querySelectorAll<HTMLButtonElement>('[data-dec]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.dec!;
      void updateFriend(b,id,()=>api.friendRespond(id,false));
    });
    lists.querySelectorAll("[data-rm]").forEach((b) => (b as HTMLElement).onclick = async () => {
      const ok = await confirmDialog({ title: t("friends.remove"), body: t("friends.remove.confirm"), confirm: loungeText('削除する','Remove friend','친구 삭제'), cancel: t("common.cancel"), danger: true });
      if(ok&&!dead){
        const id=(b as HTMLButtonElement).dataset.rm!;
        await updateFriend(b as HTMLButtonElement,id,()=>api.friendRemove(id));
      }
    });
    lists.querySelectorAll<HTMLButtonElement>('[data-pf]').forEach(b=>{
      const row=b.closest('.fr-row');
      row?.querySelectorAll<HTMLElement>('.avatar,.fr-name').forEach(target=>{
        target.onclick=()=>{b.focus({preventScroll:true});b.click();};
      });
      b.onclick=()=>void showProfileModal(b.dataset.pf!,{
        ids:d.friends.map(f=>f.id),title:t('friends.title'),
        // Polling can replace the button while the profile is open.
        restore:()=>lists.querySelector<HTMLButtonElement>('[data-pf="'+CSS.escape(b.dataset.pf!)+'"]')
      });
    });
    lists.querySelectorAll("[data-ch]").forEach((b) => (b as HTMLElement).onclick = () => sendChallenge((b as HTMLElement).dataset.ch!, (b as HTMLElement).dataset.name!));
  };

  // ---- incoming challenge handling ----
  const maybeShowChallenge = (d: FriendsData): void => {
    const fresh = d.challenges.filter((c) => !knownChallenges.has(c.id));
    if (!fresh.length || challengeModalOpen) return;
    const c = fresh[fresh.length - 1];
    knownChallenges.add(c.id);
    challengeModalOpen = true;
    sfx("match");
    const ov = document.createElement("div");
    ov.className = "overlay";
    ov.innerHTML = `
      <div class="modal">
        <h2>${homeIcon("duel")} ${esc(c.from)}${t("friends.challenge.from")}</h2>
        <p>${t("friends.challenge.body")}</p>
        <div class="modal-row">
          <button class="btn btn-ghost" id="chNo">${t("friends.decline")}</button>
          <button class="btn btn-gold" id="chYes">${t("friends.accept")}</button>
        </div>
      </div>`;
    document.body.appendChild(ov);modals.add(ov);
    const close = (): void => { ov.remove();modals.delete(ov); challengeModalOpen = false; };
    bindChallenge(ov,c.id,(r)=>{
      close();
      if(dead)return;
      if (r?.roomId) { cleanup(); sfx("match"); app.onlineGame(r.roomId, (r.you ?? 1) as 0 | 1, r.oppName ?? "?"); }
      else void refresh();
    });
  };

  // ---- outgoing challenge ----
  const sendChallenge = (uid: string, name: string): void => {
    if(dead||outgoingPending||outgoingId)return;
    outgoingPending=true;msg.textContent='…';
    api.challenge(uid).then(({ id }) => {
      if (dead) { void api.challengeCancel(id).catch(() => {}); return; }
      outgoingId=id;msg.textContent='';
      sfx("pop");
      const ov = document.createElement("div");
      ov.className = "overlay";
      ov.innerHTML = `
        <div class="modal">
          <h2>${homeIcon("duel")} ${esc(name)}</h2>
          <p class="fr-wait"><span class="spinner"></span> ${t("friends.challenge.waiting")}</p>
          <div class="modal-row"><button class="btn btn-ghost btn-block" id="chCancel">${t("common.cancel")}</button></div>
        </div>`;
      document.body.appendChild(ov);modals.add(ov);
      let stopped = false;
      const stop = (note?: string): void => {
        stopped = true;
        clearTimeout(pollTimer);
        ov.remove();modals.delete(ov);outgoingId=undefined;
        if (note) { msg.textContent = note; sfx("error"); }
      };
      (ov.querySelector("#chCancel") as HTMLElement).onclick = () => { void api.challengeCancel(id).catch(showError); stop(); };
      const poll = (): void => {
        if (stopped || dead) return;
        api.challengePoll(id).then((r) => {
          if (stopped || dead) return;
          if (r.status === "accepted" && r.roomId) {
            stopped = true;outgoingId=undefined; ov.remove(); cleanup(); sfx("match");
            app.onlineGame(r.roomId, (r.you ?? 0) as 0 | 1, r.oppName ?? name);
          } else if (r.status === "declined") stop(t("friends.challenge.declined"));
          else if (r.status === "expired" || r.status === "cancelled") stop(t("friends.challenge.expired"));
          else pollTimer = window.setTimeout(poll, POLL_CHALLENGE_MS);
        }).catch(() => { if(!stopped&&!dead)pollTimer = window.setTimeout(poll, POLL_CHALLENGE_MS); });
      };
      pollTimer = window.setTimeout(poll, POLL_CHALLENGE_MS);
    }).catch(showError).finally(()=>{outgoingPending=false;});
  };

  // ---- list refresh loop ----
  const refresh = async (): Promise<void> => {
    if (dead) return;
    const request=++listSerial;clearTimeout(listTimer);
    try {
      const d = await api.friends();
      if (dead||request!==listSerial||app.user?.id!==account) return;
      publishFriendNotifications(account,d);
      render(d);
      maybeShowChallenge(d);
    } catch { if (!dead && request===listSerial && !lists.querySelector(".fr-row")) retryMessage(lists,t("lobby.connerr"),()=>void refresh()); }
    if(dead||request!==listSerial||app.user?.id!==account)return;
    clearTimeout(listTimer);
    listTimer = window.setTimeout(() => void refresh(), POLL_LIST_MS);
  };
  void refresh();

  const unsub = compact ? () => {} : onLangChange(() => app.friends());
  return { destroy: () => { cleanup(); unsub(); } };
}

/** Reuse the account header's poll so only one contacts request is in flight. */
export function incomingChallenge(app:App) {
  let pending: {id:string,dialog:HTMLDialogElement}|undefined;
  let dismissed='';
  function close(){pending?.dialog.close();pending?.dialog.remove();pending=undefined;}
  function sync(challenges:FriendsData['challenges']){
    if(pending){
      if(!challenges.some(c=>c.id===pending?.id)&&!pending.dialog.querySelector('button:disabled'))close();
      return;
    }
    if(document.hidden||document.querySelector('dialog[open],.overlay,#zoomOverlay,.match-preparation[aria-busy=true]'))return;
    const c=challenges.find(item=>item.id!==dismissed);
    if(!c)return;
    sfx('match');
    const ov=document.createElement('dialog');
    ov.className="lds-dialog";ov.id="incomingChallenge";
    ov.setAttribute('aria-labelledby','incomingTitle');
    ov.innerHTML=`
      <h2 id="incomingTitle">${esc(c.from)}${t("friends.challenge.from")}</h2>
      <small>#${esc(c.fromId.slice(-4))}</small>
      <p>${t("friends.challenge.body")}</p>
      <div class="modal-row">
        <button class="lds-button" id="wchNo" autofocus>${t("friends.decline")}</button>
        <button class="lds-button" data-variant="primary" id="wchYes">${t("friends.accept")}</button>
      </div>`;
    app.root.append(ov);
    pending={id:c.id,dialog:ov};
    ov.oncancel=e=>{e.preventDefault();if(!ov.querySelector('button:disabled')){dismissed=c.id;close();}};
    ov.showModal();
    bindChallenge(ov,c.id,r=>{
      dismissed=c.id;close();
      if(r?.roomId){sfx('match');app.onlineGame(r.roomId,r.you??1,r.oppName??c.from);}
    });
  }
  return {sync,close};
}

function bindChallenge(overlay:HTMLElement,id:Parameters<typeof api.challengeRespond>[0],
  finish:(response:Awaited<ReturnType<typeof api.challengeRespond>>|undefined)=>void){
  const buttons=overlay.querySelectorAll<HTMLButtonElement>('.modal-row button');
  const status=overlay.querySelector('p')!;
  status.setAttribute('role','status');
  buttons.forEach(button=>button.onclick=async()=>{
    buttons.forEach(b=>setBusy(b,true));
    overlay.querySelector('[data-dismiss]')?.remove();
    status.textContent='…';
    try {
      const result=await api.challengeRespond(id,button.id.endsWith('Yes'));
      if(overlay.isConnected)finish(result);
    } catch {
      status.textContent=t('lobby.connerr');
      buttons.forEach(b=>setBusy(b,false));
      button.focus();
      if(!overlay.querySelector('[data-dismiss]')){
        const dismiss=document.createElement('button');
        dismiss.className='btn btn-ghost';
        dismiss.dataset.dismiss='';
        dismiss.textContent=t('help.close');
        dismiss.onclick=()=>finish(undefined);
        overlay.querySelector('.modal-row')!.append(dismiss);
      }
    }
  });
}
