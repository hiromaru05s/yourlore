import type { App } from '../router';
import { api, type FriendEntry, type ApiError } from '../net/api';
import { icon } from '../../expedition/client/icons.mjs';
import { t, esc } from '../i18n';
import { loungeText as L } from '../ui/loungeText';
import { characterAppearance } from '../ui/characterAppearance';
import { setBusy } from '../ui/designSystem';
import { sfx } from '../ui/sound';

function available(r: FriendEntry) {
  return r.online && (!r.state || r.state === 'menu');
}
function profile(r: FriendEntry) {
  const state = !r.online
    ? L('オフライン', 'Offline', '오프라인')
    : available(r)
      ? L('オンライン', 'Online', '온라인')
      : L('対戦中', 'Busy', '대전 중');
  return `<img src="${esc(characterAppearance(r.avatar).icon)}" alt=""><div><strong>${esc(r.display)}</strong><small>#${esc(r.id.slice(-4))}</small></div><span class="presence ${available(r) ? 'active' : ''}">${state}</span>`;
}

export function matchInvitations(app: App, wrap: HTMLElement, deck: () => string) {
  const sheet = document.createElement('dialog');
  sheet.id = 'selectDuel';
  sheet.setAttribute('aria-labelledby', 'sheetTitle');
  wrap.append(sheet);
  const account = app.user!.id;
  const find = (s: string) => sheet.querySelector<HTMLElement>(s)!;
  let revision = 0,
    timer = 0,
    outgoing = '',
    dead = false;
  const active = (rev: number) => !dead && rev === revision && app.user?.id === account && sheet.open;
  function stop() {
    ++revision;
    window.clearTimeout(timer);
    if (outgoing) void api.challengeCancel(outgoing);
    outgoing = '';
  }
  sheet.onclose = stop;
  function show(title: string, body: string) {
    ++revision;
    sheet.innerHTML = `<header><strong id="sheetTitle">${title}</strong><button class="lds-button" data-variant="icon" aria-label="${t('help.close')}" data-close>${icon('close')}</button></header>${body}`;
    find('[data-close]').onclick = () => sheet.close();
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
    return revision;
  }
  function open(byId = false) {
    const tabs = [L('フレンド対戦', 'Friends', '친구 대전'), L('IDで対戦', 'By ID', 'ID로 대전')];
    const rev = show(
      L('対戦相手を選択', 'Choose opponent', '상대 선택'),
      `<div class="partyTabs">${tabs.map((label, i) => `<button class="lds-button" data-tab="${i}" aria-pressed="${byId === !!i}">${label}</button>`).join('')}</div>
   ${
     byId
       ? `<form><label for="playerId">${L('プレイヤーID', 'Player ID', '플레이어 ID')}</label>
    <div><input class="lds-input" id="playerId" autocomplete="off" placeholder="#a123" maxlength="80"><button class="lds-button" data-variant="primary">${L('検索', 'Search', '검색')}</button></div>
    <small>${L('オンラインの相手の #ID または 名前#ID を入力', 'Use #ID or Name#ID of an online player', '온라인 상대의 #ID 또는 이름#ID 입력')}</small></form>`
       : ''
   }
   <div class="rivals" role="status"></div>`,
    );
    sheet
      .querySelectorAll<HTMLElement>('[data-tab]')
      .forEach((b) => (b.onclick = () => open(b.dataset.tab === '1')));
    const results = find('.rivals');
    function row(r: FriendEntry, query?: string) {
      const button = document.createElement('button');
      button.className = 'lds-button';
      button.dataset.rival = r.id;
      button.innerHTML = profile(r) + icon('chev');
      button.disabled = !available(r);
      button.onclick = () => confirm(r, query);
      results.append(button);
    }
    if (!byId) {
      results.textContent = '…';
      api
        .friends()
        .then((data) => {
          if (!active(rev)) return;
          results.replaceChildren();
          if (!data.friends.length)
            results.textContent = L('フレンドがいません', 'No friends yet', '친구가 없습니다');
          data.friends.sort((a, b) => Number(available(b)) - Number(available(a))).forEach((r) => row(r));
        })
        .catch(() => {
          if (active(rev)) results.textContent = t('lobby.connerr');
        });
      return;
    }
    const input = find('#playerId') as HTMLInputElement;
    const search = find('form button') as HTMLButtonElement;
    input.focus();
    input.oninput = () => results.replaceChildren();
    find('form').onsubmit = async (e) => {
      e.preventDefault();
      if (search.disabled) return;
      const query = input.value.trim();
      if (!query) {
        input.focus();
        return;
      }
      results.replaceChildren();
      setBusy(search, true);
      try {
        const { player, ambiguous } = await api.findRival(query);
        if (!active(rev) || query !== input.value.trim()) return;
        if (player) row(player, query);
        else
          results.textContent = ambiguous
            ? L(
                '同じIDが複数あります。名前#IDで検索してください。',
                'Use Name#ID to narrow the results.',
                '이름#ID로 검색하세요.',
              )
            : L(
                'オンラインの相手が見つかりません。',
                'No online player found.',
                '온라인 상대를 찾을 수 없습니다.',
              );
      } catch {
        if (active(rev)) results.textContent = t('lobby.connerr');
      } finally {
        setBusy(search, false);
      }
    };
  }
  function confirm(r: FriendEntry, query?: string) {
    const info = `<div class="versus">${profile(r)}</div><p>${L('使用中デッキ', 'Active deck', '사용 중인 덱')}　<strong>${esc(deck())}</strong></p>`;
    const rev = show(
      L('対戦の申し込み', 'Challenge player', '대전 신청'),
      info +
        `<div role="alert"></div><div class="partyActions"><button class="lds-button" data-retry>${L('選び直す', 'Back', '다시 선택')}</button><button class="lds-button" data-send data-variant="primary">${L('対戦を申し込む', 'Challenge', '대전 신청')}</button></div>`,
    );
    const back = find('[data-retry]') as HTMLButtonElement;
    const send = find('[data-send]') as HTMLButtonElement;
    back.onclick = () => open(!!query);
    back.focus();
    send.onclick = async () => {
      if (send.disabled) return;
      back.disabled = true;
      setBusy(send, true);
      try {
        const { id } = await api.challenge(r.id, query);
        if (!active(rev)) {
          void api.challengeCancel(id);
          return;
        }
        outgoing = id;
        wait(id, r, info);
      } catch (err) {
        if (!active(rev)) return;
        const code = (err as ApiError).status;
        find('[role=alert]').textContent =
          code === 429
            ? L(
                '時間をおいて再度お試しください。',
                'Please wait before inviting again.',
                '잠시 후 다시 시도하세요.',
              )
            : code === 403
              ? L('現在この相手には申し込めません。', 'Player unavailable.', '현재 신청할 수 없습니다.')
              : t('lobby.connerr');
        back.disabled = false;
        setBusy(send, false);
      }
    };
  }
  function wait(id: string, r: FriendEntry, info: string) {
    const rev = show(
      L('返答待ち', 'Awaiting reply', '응답 대기'),
      info +
        `<p role="status">${t('friends.challenge.waiting')}</p><button class="lds-button" data-withdraw>${L('申し込みを取り消す', 'Cancel challenge', '신청 취소')}</button>`,
    );
    const button = find('[data-withdraw]');
    button.focus();
    button.onclick = () => sheet.close();
    const poll = async () => {
      if (!active(rev)) return;
      try {
        const result = await api.challengePoll(id);
        if (!active(rev)) return;
        if (result.status === 'accepted' && result.roomId) {
          outgoing = '';
          sheet.close();
          sfx('match');
          app.onlineGame(result.roomId, result.you ?? 0, result.oppName ?? r.display);
          return;
        }
        if (['declined', 'expired', 'cancelled'].includes(result.status)) {
          outgoing = '';
          find('[role=status]').textContent = t(
            result.status === 'declined' ? 'friends.challenge.declined' : 'friends.challenge.expired',
          );
          button.textContent = t('help.close');
          return;
        }
        find('[role=status]').textContent = t('friends.challenge.waiting');
      } catch {
        if (active(rev)) find('[role=status]').textContent = t('lobby.connerr');
      }
      if (active(rev)) timer = window.setTimeout(poll, 2000);
    };
    timer = window.setTimeout(poll, 2000);
  }
  return {
    open,
    destroy() {
      dead = true;
      stop();
      sheet.close();
    },
  };
}
