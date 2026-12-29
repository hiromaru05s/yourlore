import '../styles/rankedProfile.css';
import '../styles/leaderboardStanding.css';
import '../ui/nocturne/standing.css';
import type { App, Screen } from '../router';
import { api, type LbEntry } from '../net/api';
import { esc, t, onLangChange } from '../i18n';
import { GM_TOP, TIERS } from '../shared/rank';
import { action, retryMessage } from '../ui/designSystem';
import { icon } from '../../expedition/client/icons.mjs';
import { loungeText as L, simulatedResultsNote } from '../ui/loungeText';
import { menuRank } from '../ui/menuRank';
import { purchaseCards } from '../ui/purchaseCards';
import { tierLabel } from '../ui/tier';
import { showProfileModal } from './profile';

const radius = 2;
const pageSize = 100;

async function nearby(userId: string | undefined, signal: AbortSignal) {
  // Other matches can move the viewer between the two reads. Recenter once,
  // and never label a different player as the viewer on a stale response.
  for (let attempt = 0; attempt < 2; attempt++) {
    const me = await api.rankMe(signal);
    if (!me?.rank) return { season: me?.season ?? '', entries: [], total: 0 };
    const offset = Math.max(0, me.rank - radius - 1);
    const result = await api.leaderboard(me.season, offset, me.rank + radius - offset, signal);
    if (result.entries.some((e) => e.userId === userId && e.rank === me.rank)) return result;
  }
  throw new Error('Standing changed during lookup');
}

function showGuide() {
  const dialog = document.createElement('dialog');
  dialog.className = 'lds-dialog ladder-guide';
  dialog.setAttribute('aria-labelledby', 'ladder-guide-title');
  const master = TIERS[TIERS.length - 1];
  dialog.innerHTML = `<section class="lds-surface lds-flow">
 <h2 id="ladder-guide-title" tabindex="-1" autofocus>${L('MMRとシーズンについて', 'MMR & seasons', 'MMR과 시즌 안내')}</h2>
 <p>${L('初期MMRは1000。ランク対戦の結果と相手のMMRで増減します。同じMMR同士なら勝利 +18、敗北 −16、引き分け ±0。ノーマル・シングル・フレンド対戦では変動しません。毎月UTCの月初に、前月のMMRを1000へ半分戻して開始します。', "Start at 1000 MMR. Ranked results adjust your rating based on your opponent: equal ratings yield +18 for a win, −16 for a loss, 0 for a draw. Casual, Single and friend matches do not change MMR. Each UTC month resets the previous month's MMR halfway toward 1000.", '초기 MMR은 1000입니다. 상대 MMR과 랭크 결과에 따라 변동하며, 동일 MMR 기준 승리 +18, 패배 −16, 무승부 0입니다. 일반·싱글·친선전은 MMR에 영향을 주지 않습니다. 매월 UTC 기준 지난달 MMR을 1000 방향으로 절반 초기화합니다.')}</p>
 <div>${[...TIERS, { key: 'gm', min: master.min }].map((tier) => `<div class="lds-row">${menuRank(tier.key, true)} ${tierLabel(tier.key)} <b>${tier.min}+ MMR${tier.key === 'gm' ? ' · TOP ' + GM_TOP : ''}</b></div>`).join('')}</div>
 </section>`;
  const close = action(L('閉じる', 'Close', '닫기'));
  close.onclick = () => dialog.close();
  dialog.firstElementChild!.append(close);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function renderRows(entries: LbEntry[], viewer: string | undefined, full: boolean) {
  const list = document.createElement('div');
  list.className = 'ladder-rows';
  list.innerHTML = `<div class="ladder-line ladder-labels">
 <span>${L('順位', 'Rank', '순위')}</span><span>${L('シーカー', 'Seeker', '시커')}</span>
 <span class="ladder-crest">${L('ティア', 'Tier', '티어')}</span><span>MMR</span>
 <span class="ladder-rec">${t('home.record')}</span><span class="ladder-picks">${L('購入率 TOP 5', 'Top purchases', '구매율 TOP 5')}</span></div>`;
  const ids = entries.map(e => e.userId);
  for (const e of entries) {
    const self = e.userId === viewer;
    const row = document.createElement('article');
    row.className = 'ladder-line';
    if (e.rank >= 100) row.classList.add('ladder-long');
    if (self) row.classList.add('ladder-you');
    const label = tierLabel(e.tier);
    row.innerHTML = `<strong class="ladder-pos">${e.rank}<small>${L('位', '', '위')}</small></strong>
   <div class="ladder-who"><button type="button" class="ladder-person lds-button" aria-haspopup="dialog" title="${esc(e.display)}">${esc(e.display)}</button>${self ? `<em>${L('自分', 'You', '나')}</em>` : ''}</div>
   <span class="ladder-crest" role="img" aria-label="${label}" title="${label}">${menuRank(e.tier, full || !self)}<span>${label}</span></span>
   <strong class="ladder-rate">${e.mmr}</strong>
   <span class="ladder-rec">${e.wins}<small>${t('home.win')}</small> ${e.losses}<small>${t('home.loss')}</small></span>
   <div class="ladder-picks"></div>`;
    row.querySelector('button')!.onclick = () => void showProfileModal(e.userId, {
      ids, title: L('ランキング','Rankings','랭킹')
    });
    row.querySelector('.ladder-picks')!.append(purchaseCards(e.purchases));
    list.append(row);
  }
  return list;
}

export function mountLeaderboard(app: App): Screen {
  const root = document.createElement('section');
  root.className = 'ladder';
  root.innerHTML = `<div class="ladder-sheet"><div class="ladder-titlebar">
   <div><small class="menu-eyebrow"></small><h1></h1></div>
   <div class="ladder-actions"></div></div>
   <div id="lbList" aria-live="polite"></div></div>`;
  const sheet = root.firstElementChild!;
  const title = root.querySelector('h1')!;
  const season = root.querySelector('small')!;
  const list = root.querySelector<HTMLElement>('#lbList')!;
  const help = action(L('MMRとシーズンについて', 'MMR & seasons', 'MMR과 시즌 안내'), 'icon', 'help');
  const toggle = action('');
  toggle.id = 'ladder-toggle';
  toggle.setAttribute('aria-controls', 'lbList');
  root.querySelector('.ladder-actions')!.append(help, toggle);
  app.root.append(root);
  let request: AbortController | undefined, guide: HTMLDialogElement | undefined;
  // Give each row's paint layer the sheet's coordinate system. Read all
  // positions before writing styles; pointer movement needs no layout reads.
  const edge = new ResizeObserver(([{ target }]) => {
    const rows = target as HTMLElement;
    const height = rows.offsetHeight;
    const offsets = Array.from(rows.querySelectorAll<HTMLElement>('article:not(.ladder-you)'), row => ({
      row, top: row.offsetTop,
    }));
    rows.style.setProperty('--rank-height', height + 'px');
    for (const { row, top } of offsets) row.style.setProperty('--rank-y', top + 'px');
  });
  let full = false;
  const around = L('前後の順位', 'Near me', '내 주변 순위');
  const overall = L('全体ランキング', 'All ranks', '전체 순위');
  help.onclick = () => {
    guide = showGuide();
  };
  toggle.onclick = () => {
    full = !full;
    void load(0);
  };
  function pagination(offset: number, count: number, total: number) {
    const pager = document.createElement('div');
    pager.className = 'ladder-pager';
    const prev = action(L('前へ', 'Prev', '이전')),
      next = action(L('次へ', 'Next', '다음'));
    prev.disabled = offset === 0;
    next.disabled = offset + count >= total;
    for (const button of [prev, next]) button.dataset.size = 'sm';
    prev.onclick = () => void load(offset - pageSize, true);
    next.onclick = () => void load(offset + pageSize, true);
    pager.append(prev, `${offset + 1}–${offset + count} / ${total}`, next);
    return pager;
  }
  async function load(offset: number, focusPage = false) {
    request?.abort();
    edge.disconnect();
    request = new AbortController();
    const { signal } = request;
    sheet.classList.toggle('ladder-all', full);
    sheet.classList.toggle('ladder-nearby', !full);
    title.textContent = full ? overall : around;
    toggle.innerHTML = full ? icon('back') + around : overall + icon('arrow');
    root.parentElement!.scrollTop = 0;
    list.setAttribute('aria-busy', 'true');
    list.textContent = L('読み込み中…', 'Loading…', '불러오는 중…');
    try {
      const result = full
        ? await api.leaderboard(undefined, offset, pageSize, signal)
        : await nearby(app.user?.id, signal);
      if (signal.aborted) return;
      const { entries, total } = result;
      season.textContent = result.season ? 'SEASON ' + result.season.replace('-', ' / ') : t('lb.title');
      if (!entries.length) {
        if (full && offset > 0) {
          void load(0, true);
          return;
        }
        const empty = document.createElement('div');
        empty.className = 'ladder-empty lb-empty';
        empty.textContent = full
          ? t('lb.empty')
          : L(
              'ランク対戦を終えると、自分と前後の順位が表示されます。',
              'Complete a ranked match to see your position and nearby players.',
              '랭크 대전을 완료하면 내 순위와 주변 순위가 표시됩니다.',
            );
        list.replaceChildren(empty);
      } else {
        const rows = renderRows(entries, app.user?.id, full);
        if (full) {
          const pager = pagination(offset, entries.length, total);
          list.replaceChildren(pager, rows);
          if (total > pageSize) list.append(pagination(offset, entries.length, total));
          if (focusPage) pager.querySelector<HTMLButtonElement>('button:enabled')?.focus({ preventScroll: true });
        } else list.replaceChildren(rows);
        edge.observe(rows);
        if ('simulated' in result && result.simulated) {
          const notice = document.createElement('small');
          notice.className = 'ladder-simulation';
          notice.textContent = simulatedResultsNote();
          list.prepend(notice);
        }
      }
    } catch {
      if (!signal.aborted) retryMessage(list, t('lobby.connerr'), () => void load(offset));
    } finally {
      if (!signal.aborted) list.removeAttribute('aria-busy');
    }
  }
  void load(0);
  const unsubscribe = onLangChange(() => app.leaderboard());
  return {
    destroy() {
      request?.abort();
      edge.disconnect();
      guide?.close();
      unsubscribe();
    },
  };
}
