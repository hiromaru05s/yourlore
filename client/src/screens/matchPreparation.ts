import type { App, Screen } from '../router';
import { api, type RankInfo, type FriendEntry } from '../net/api';
import { esc, cardName, onLangChange } from '../i18n';
import { loungeText as L } from '../ui/loungeText';
import { icon } from '../../expedition/client/icons.mjs';
import { deckStoreForUser, DB, STARTERS } from '../shared/cards';
import { GM_TOP } from '../shared/rank';
import { rankProgress, tierLabel } from '../ui/tier';
import { characterAppearance } from '../ui/characterAppearance';
import { sigil } from '../ui/nocturne/sigil';
import { folioMarks } from '../ui/nocturne/navPlates';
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
 </div>
 <div class="record">
   <span>${L('シーズン順位', 'Season rank', '시즌 순위')} <b>${r.rank === null ? '—' : fmt(r.rank)}</b>${r.rank === null ? '' : L('位', '', '위')}</span>
   <span><b>${fmt(r.wins)}</b> ${L('勝', 'W', '승')}　<b>${fmt(r.losses)}</b> ${L('敗', 'L', '패')}</span>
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
  const arrow =
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 4 7 12 15 20" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
  const deckLabel = L('使用デッキ', 'Active deck', '사용 덱');
  const choose = L('デッキ選択', 'Select deck', '덱 선택');
  wrap.innerHTML = `<section id="matchPrep" aria-labelledby="prepTitle" data-match="${ranked ? 'ranked' : 'online'}">
    <div class="prep-folio" aria-hidden="true">${folioMarks}</div>
    <div class="prep-heading">
      ${sigil(ranked ? 'swords' : 'wing')}
      <div><h1 id="prepTitle">${title}</h1><small>${ranked ? 'RANKED' : 'CASUAL'} DUEL</small></div>
    </div>
    ${
      ranked
        ? '<div class="playmode"><div class="rank-state">…</div></div>'
        : `
      <div class="free-note">${L('ランク変動なし', 'No rank changes', '랭크 변동 없음')}</div>
      <div class="casual-label"><b>${L('相手を指定して対戦', 'Private match', '상대 지정 대전')}</b><span class="online-friends"></span></div>
      <div class="private-box">
        <button data-party="friends">${icon('friends')}${L('フレンド対戦', 'Friends', '친구 대전')}${icon('chev')}</button>
        <button data-party="id">${icon('search')}${L('IDで対戦', 'By ID', 'ID로 대전')}${icon('chev')}</button>
      </div>
      <div class="quick-match">${sigil('swords')}<b>${L('おまかせ対戦', 'Quick match', '빠른 대전')}</b></div>`
    }
    <div class="deck-rack">
      <div class="deck-row">
        <span class="deck-label"><b>${deckLabel}</b></span>
        <div class="stepper">
          <button data-step="-1" aria-label="${L('前のデッキ', 'Previous deck', '이전 덱')}">${arrow}</button>
          <button data-open aria-haspopup="dialog" aria-label="${choose}">
            <span class="active-name" aria-live="polite"><small><span>${deckLabel}　</span><span class="deckPosition"></span></small><strong></strong></span>
            <svg aria-hidden="true" viewBox="0 0 16 10"><path d="M1 1L8 8L15 1" fill="none" stroke="currentColor" stroke-width="2"/></svg>
          </button>
          <button data-step="1" aria-label="${L('次のデッキ', 'Next deck', '다음 덱')}">${arrow}</button>
        </div>
        <button class="editActive"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 21l5-1 13-13-4-4L4 16zM14 6l4 4" stroke="currentColor" stroke-width="1.75" fill="none"/></svg>${L('デッキ編集', 'Edit deck', '덱 편집')}</button>
      </div>
      <div class="deckFaces"></div>
    </div>
    <button data-start>${sigil('swords')}<span>${L('マッチング開始', 'Find match', '매칭 시작')}</span></button>
    <span role="status"></span>
    <dialog class="lds-dialog prep-picker" aria-labelledby="pickerTitle">
      <header><span id="pickerTitle">${choose}</span><button data-close aria-label="${L('閉じる', 'Close', '닫기')}">×</button></header>
      <div class="choices"></div>
    </dialog>
  </section>`;
  app.root.append(wrap);
  const find = (s: string) => wrap.querySelector<HTMLElement>(s)!;
  const status = find('[role=status]');
  const choices = find('.choices');
  const hand = find('.deckFaces');
  const loadRank = async () => {
    try {
      const rating = await api.rankMe(signal);
      if (signal.aborted) return;
      if (!rating) throw Error();
      find('.playmode').innerHTML = ladder(rating);
    } catch {
      if (!signal.aborted)
        retryMessage(
          find('.rank-state'),
          L('ランクを取得できません', 'Rank unavailable', '랭크를 불러올 수 없습니다'),
          loadRank,
        );
    }
  };
  if (!guest && ranked) void loadRank();
  if (!guest && !ranked) {
    const summary = find('.online-friends');
    const showFriends = (friends: FriendEntry[]) => {
      const online = friends.filter((f) => f.online);
      const avatars = online
        .slice(0, 3)
        .map((f) => `<img alt="" src="${esc(characterAppearance(f.avatar).icon)}">`)
        .join('');
      const n = online.length;
      summary.innerHTML = avatars + `<span>${L(n + '人オンライン', n + ' online', n + '명 온라인')}</span>`;
    };
    // Show an initial count, then reuse the account header's challenge poll.
    app.root.addEventListener('lore:contacts', (e) => showFriends((e as CustomEvent<FriendEntry[]>).detail), {
      signal,
    });
    void api
      .friends(signal)
      .then(({ friends }) => {
        if (!signal.aborted && !summary.hasChildNodes()) showFriends(friends);
      })
      .catch(() => {
        /* Leave invitations usable until the next poll. */
      });
  }
  const clearFaces = () => {
    disposeCardEffects(hand);
    disposeCardFrames(hand);
    hand.replaceChildren();
  };
  const name = () => deckName(store.list[store.sel], store.sel);
  const draw = () => {
    const active = store.list[store.sel];
    const label = name();
    find('.active-name strong').textContent = label;
    open.title = label;
    open.setAttribute('aria-label', choose + '　' + label);
    find('.deckPosition').textContent = [store.sel + 1, store.list.length]
      .map((n) => String(n).padStart(2, '0'))
      .join(' / ');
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
  const picker = wrap.querySelector<HTMLDialogElement>('.prep-picker')!;
  const open = find('[data-open]');
  draw();
  open.onclick = () => {
    picker.showModal();
    find('[data-pick][aria-pressed=true]').focus();
  };
  find('[data-close]').onclick = () => picker.close();
  const login = L('ログインしてください', 'Sign in to play', '로그인해 주세요');
  if (guest) (ranked ? find('.rank-state') : status).textContent = login;
  const busy = (value: boolean) => {
    saving = value;
    wrap.setAttribute('aria-busy', String(value));
    wrap
      .querySelectorAll<HTMLButtonElement>('#matchPrep button')
      .forEach((b) => (b.disabled = value || guest));
  };
  busy(false);
  const select = async (slot: number, trigger: HTMLElement) => {
    if (saving || guest || slot === store.sel) return;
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
    } catch {
      status.textContent = L('デッキの変更に失敗しました', 'Deck change failed', '덱 변경 실패');
    } finally {
      busy(false);
      if (!signal.aborted && document.activeElement === document.body) trigger.focus({ preventScroll: true });
    }
  };
  choices.onclick = (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-pick]');
    if (!button) return;
    picker.close();
    void select(Number(button.dataset.pick), open);
  };
  wrap.querySelectorAll<HTMLElement>('[data-step]').forEach((button) => {
    button.onclick = () => {
      const count = store.list.length;
      void select((store.sel + count + Number(button.dataset.step)) % count, button);
    };
  });
  const invitations = ranked ? null : matchInvitations(app, wrap, name);
  if (opponent && !guest) queueMicrotask(() => invitations?.select(opponent));
  wrap.querySelectorAll<HTMLElement>('[data-party]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!saving && !guest) invitations?.open(b.dataset.party === 'id');
      }),
  );
  find('.editActive').onclick = () => {
    if (!saving && !guest) app.deck({ slot: store.sel });
  };
  find('[data-start]').onclick = () => {
    if (saving || guest || wrap.querySelector('dialog[open]')) return;
    const confirm = document.createElement('dialog');
    confirm.className = 'lds-dialog confirm-duel';
    confirm.setAttribute('aria-labelledby', 'confirmDuelTitle');
    confirm.innerHTML = `<h2 id="confirmDuelTitle">${L('対戦を開始しますか？', 'Start a match?', '대전을 시작할까요?')}</h2>
      <p>${title}　／　${esc(name())}</p>
      <form method="dialog"><button autofocus value="cancel">NO</button><button value="play">YES</button></form>`;
    wrap.append(confirm);
    confirm.onclose = () => {
      confirm.remove();
      if (signal.aborted || app.user?.id !== user.id || saving || confirm.returnValue !== 'play') return;
      ranked ? app.rankedLobby() : app.onlineLobby();
    };
    confirm.onkeydown = (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        confirm.querySelectorAll('button')[event.key === 'ArrowLeft' ? 0 : 1].focus();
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
      invitations?.destroy();
      clearFaces();
    },
  };
}
