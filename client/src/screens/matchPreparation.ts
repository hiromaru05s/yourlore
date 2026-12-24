import type { App, Screen } from '../router';
import { api, type RankInfo, type FriendEntry } from '../net/api';
import { esc, cardName, onLangChange } from '../i18n';
import { loungeText as L } from '../ui/loungeText';
import { icon } from '../../expedition/client/icons.mjs';
import { deckStoreForUser, DB, STARTERS } from '../shared/cards';
import { GM_TOP } from '../shared/rank';
import { rankProgress, tierLabel } from '../ui/tier';
import { menuRank } from '../ui/menuRank';
import { retryMessage } from '../ui/designSystem';
import { cardEl } from '../ui/cardView';
import { zoomCard } from '../ui/cardInspection';
import { deckDisplayArt } from '../ui/deckMasterArt';
import { prepareDeckCard } from '../ui/deckCardQuality';
import { disposeCardEffects } from '../ui/cardFinish';
import { disposeCardFrames } from '../ui/cardFrame';
import { artUrl } from '../ui/cardArt';
import { deckName } from './deckLibrary';
import { matchInvitations } from './matchInvitations';
import '../styles/matchPreparation.css';

function ladder(r: RankInfo) {
  const { current, next, fraction } = rankProgress(r.mmr);
  const fmt = (n: number) => n.toLocaleString('en-US');
  const label = tierLabel(r.tier);
  const goal = next ? tierLabel(next.key) : tierLabel('gm');
  const remaining = next ? next.min - r.mmr : 0;
  const target = next ? L(goal + 'まで', 'To ' + goal, goal + '까지') : goal;
  const amount = next
    ? L('あと ' + remaining + ' MMR', remaining + ' MMR left', remaining + ' MMR 남음')
    : r.tier === 'gm' && r.rank
      ? L(r.rank + '位', '#' + r.rank, r.rank + '위')
      : L('上位' + GM_TOP + '人', 'Top ' + GM_TOP, '상위 ' + GM_TOP + '명');
  return `<div class="prep-rank">
  <div class="crystal">${menuRank(r.tier)}</div>
  <div class="current"><b>${label}</b><span><strong>${fmt(r.mmr)}</strong> MMR</span></div>
  <div class="climb">
   <div class="target"><span>${target}</span><strong>${amount}</strong></div>
   ${
     next
       ? `<div class="gauge" role="progressbar" aria-label="${target}" aria-valuemin="${current.min}" aria-valuemax="${next.min}" aria-valuenow="${r.mmr}"><i style="width:${fraction * 100}%"></i></div>
   <div class="ends"><span>${fmt(current.min)}</span><span>${fmt(next.min)}</span></div>`
       : ''
   }
  </div>
 </div>`;
}

export function mountMatchPreparation(app: App, ranked: boolean, opponent?: FriendEntry): Screen {
  const user = app.user!;
  const guest = user.id === 'local-guest-user';
  let store = deckStoreForUser(user);
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let saving = false;
  const wrap = document.createElement('div');
  wrap.className = 'screen lounge-home-screen match-preparation';
  const title = ranked
    ? L('ランクマッチ', 'Ranked Match', '랭크 매치')
    : L('ノーマルマッチ', 'Casual Match', '일반 매치');
  wrap.innerHTML = `<section id="matchPrep" aria-labelledby="prepTitle" data-match="${ranked ? 'ranked' : 'online'}" style="--hero:url(/art/cards/${ranked ? 'CHOSEN_KNIGHT' : 'DRAGON_RIDER'}.webp)">
 <div class="duelTitle"><button data-back aria-label="${L('ホームへ戻る', 'Back to home', '홈으로')}">${icon('back')}</button><h1 id="prepTitle">${title}</h1><span role="status"></span></div>
 <div class="playmode">${
   ranked
     ? '<div class="rank-state">…</div>'
     : `<div class="privateMatch">
 <div class="personal"><strong>${L('相手を指定して対戦', 'Private match', '상대 지정 대전')}</strong><small>${L('オンラインのプレイヤーに申し込む', 'Invite an online player', '온라인 플레이어에게 신청하기')}</small></div>
 <button class="lds-button" data-party="friends">${icon('friends')}${L('フレンド対戦', 'Friends', '친구 대전')}${icon('chev')}</button>
 <button class="lds-button" data-party="id">${icon('search')}${L('IDで対戦', 'By ID', 'ID로 대전')}${icon('chev')}</button></div>`
 }</div>
 <div class="mydeck">
  <div class="deckTitle" aria-live="polite"><small>${L('使用中デッキ', 'Active deck', '사용 중인 덱')} <span class="deckPosition"></span></small><strong></strong></div>
  <div class="choices" role="group" aria-label="${L('デッキ選択', 'Select deck', '덱 선택')}"></div>
  <div class="displayDeck spread"><div class="deckFaces"></div></div>
 </div>
 <div class="joinrow"><button class="lds-button" data-variant="primary" data-start>${L('マッチング開始', 'Find match', '매칭 시작')} ${icon('arrow')}</button></div>
 </section>`;
  app.root.append(wrap);
  const find = (s: string) => wrap.querySelector<HTMLElement>(s)!;
  const status = find('[role=status]');
  const choices = find('.choices');
  const hand = find('.deckFaces');
  const mode = find('.playmode');
  const loadRank = async () => {
    try {
      const rating = await api.rankMe(signal);
      if (signal.aborted) return;
      if (!rating) throw Error();
      mode.innerHTML = ladder(rating);
    } catch {
      if (!signal.aborted)
        retryMessage(
          find('.rank-state'),
          L('ランクを取得できません', 'Rank unavailable', '랭크를 불러올 수 없습니다'),
          loadRank,
        );
    }
  };
  if (ranked && !guest) void loadRank();
  const clearFaces = () => {
    disposeCardEffects(hand);
    disposeCardFrames(hand);
    hand.replaceChildren();
  };
  const name = () => deckName(store.list[store.sel], store.sel);
  const draw = () => {
    const active = store.list[store.sel];
    find('.deckTitle strong').textContent = name();
    find('.deckPosition').textContent = store.sel + 1 + ' / ' + store.list.length;
    choices.innerHTML = store.list
      .map((deck, i) => {
        const label = esc(deckName(deck, i));
        const art = artUrl.full(deck.representative ?? deck.cards[0]);
        return `<button data-pick="${i}" aria-pressed="${store.sel === i}" title="${label}" style="--pic:url(${art})">${store.sel === i ? icon('check') : ''}<span>${label}</span></button>`;
      })
      .join('');
    clearFaces();
    ['STARTER_MANA', ...active.cards].forEach((id, n) => {
      const c = { uid: 'prep-' + n, ...structuredClone(STARTERS[id] ?? DB[id]) };
      const card = cardEl(c, {
        size: 'mkt',
        fullArt: true,
        artSource: deckDisplayArt[id],
        effect: active.effect,
        frame: active.frame,
      });
      prepareDeckCard(card, id);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', cardName(c));
      card.onclick = () => zoomCard(c, undefined, undefined, active.effect, active.frame);
      card.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          card.click();
        }
      };
      hand.append(card);
    });
  };
  draw();
  const reveal = () =>
    find('[data-pick][aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const observer = new ResizeObserver(reveal);
  observer.observe(choices);
  const login = L('ログインしてください', 'Sign in to play', '로그인해 주세요');
  if (guest) (ranked ? find('.rank-state') : status).textContent = login;
  const busy = (value: boolean) => {
    saving = value;
    wrap.setAttribute('aria-busy', String(value));
    wrap
      .querySelectorAll<HTMLButtonElement>('#matchPrep button:not([data-back])')
      .forEach((b) => (b.disabled = value || guest));
  };
  busy(false);
  choices.onclick = async (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-pick]');
    if (!b || saving || guest) return;
    const slot = Number(b.dataset.pick);
    if (slot === store.sel) return;
    busy(true);
    status.textContent = L('保存中…', 'Saving…', '저장 중…');
    try {
      const saved = await api.selectDeck(slot);
      if (signal.aborted || app.user?.id !== user.id) return;
      store = saved.decks;
      const { sleeve, furniture, effect, frame } = store.list[store.sel];
      Object.assign(app.user, { decks: store, deck: saved.deck, sleeve, furniture, effect, frame });
      document.dispatchEvent(new Event('lore:user'));
      draw();
      status.textContent = '';
      find('[data-pick][aria-pressed=true]').focus({ preventScroll: true });
      reveal();
    } catch {
      status.textContent = L('デッキの変更に失敗しました', 'Deck change failed', '덱 변경 실패');
    } finally {
      busy(false);
    }
  };
  const invitations = ranked ? null : matchInvitations(app, wrap, name);
  if (opponent && !guest) queueMicrotask(() => invitations?.select(opponent));
  wrap.querySelectorAll<HTMLElement>('[data-party]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!saving && !guest) invitations?.open(b.dataset.party === 'id');
      }),
  );
  find('[data-back]').onclick = () => app.home();
  const edit = document.createElement('button');
  edit.className = 'lds-button editActive';
  edit.textContent = L('デッキ編集','Edit deck','덱 편집');
  edit.onclick = () => { if (!saving) app.deck({slot:store.sel}); };
  find('.joinrow').prepend(edit);
  find('[data-start]').onclick = () => {
    if (saving || guest || wrap.querySelector('dialog[open]')) return;
    const confirm = document.createElement('dialog');
    confirm.className = 'lds-dialog confirm-duel';
    confirm.setAttribute('aria-labelledby','confirmDuelTitle');
    confirm.innerHTML = `<h2 id="confirmDuelTitle">${L('対戦を開始しますか？','Start a match?','대전을 시작할까요?')}</h2>
      <p>${title}　／　${esc(name())}</p>
      <form method="dialog"><button autofocus value="cancel">NO</button><button value="play">YES</button></form>`;
    wrap.append(confirm);
    confirm.onclose=()=>{
      confirm.remove();
      if (signal.aborted || app.user?.id!==user.id || saving || confirm.returnValue!=='play') return;
      ranked ? app.rankedLobby() : app.onlineLobby();
    };
    confirm.onkeydown = (event) => {
      if (event.key==='ArrowLeft'||event.key==='ArrowRight') {
        event.preventDefault();
        confirm.querySelectorAll('button')[event.key==='ArrowLeft'?0:1].focus();
      }
    };
    confirm.showModal();
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        !document.querySelector('dialog[open],.overlay,#zoomOverlay')
      )
        app.home();
    },
    { signal },
  );
  const off = onLangChange(() => app.prepareMatch(ranked));
  return {
    beforeLeave: async () => !saving,
    destroy() {
      lifetime.abort();
      off();
      observer.disconnect();
      invitations?.destroy();
      clearFaces();
    },
  };
}
