import type { App } from '../../../router';
import { api } from '../../../net/api';
import { esc } from '../../../i18n';
import { loungeText as L } from '../../loungeText';
import { wallet } from '../../designSystem';
import { crest } from '../homeParts';
import { sigil } from '../sigil';
import { dailyIllustration, dailyQuests, questLabel, readyToClaim } from '../../dailyRewards';
import { glyph, orbitList, orbitFoot, orbitRange, star, mountOrbit, releaseOrbit } from './orbit';
import { medal, questTag } from './orbitArt';
import { artUrl } from '../../cardArt';
import { categoryName, condition } from '../../collectionArchive';
import { claimable, seasonTitle, special } from '../../marketPass';
import { passQuestLabel } from '../../seasonProgress';
import type { ProgressionState } from '../../../shared/progression';
import { achievementBlue, type Archive } from '../../../shared/collectionAchievements';
import {
  freeTrack,
  paidTrack,
  levelCap,
  maxPassXP,
  readyForXP,
  groupReady,
  type PassReward,
  type SeasonState,
} from '../../../shared/seasonPass';

type Task = {
  name: string;
  n: number;
  max: number;
  art: string;
  prize: string;
  taken: boolean;
  ready: boolean;
  lock?: string;
  tag?: string;
};
const meter = (n: number, max: number, label = '') =>
  `<div class="folio-progress"><i><b style="width:${(100 * Math.min(n, max)) / max}%"></b></i><span>${Math.min(n, max)} / ${max}${label}</span></div>`;
const button = (key: string, label: string, primary = false, off = false) =>
  `<button class="lds-button" data-variant="${primary ? 'primary' : 'secondary'}" data-${key} ${off ? 'disabled' : ''}>${label}</button>`;
const describe = (r: PassReward) =>
  !r
    ? '―'
    : 'blue' in r
      ? wallet(r.blue, 'blue')
      : 'orange' in r
        ? wallet(r.orange, 'orange')
        : special(r.item).short;
const achieved = (g: Archive['goals'][number]) => g.earned && !g.claimed;

export function mountFolio(
  app: App,
  kind: 'quests' | 'pass' | 'achievements',
  box: HTMLDialogElement,
  signal: AbortSignal,
  goalsReady: (ready: boolean) => void,
) {
  const account = app.user?.id;
  if (!account) return;
  const active = () => !signal.aborted && account === app.user?.id;
  let daily: ProgressionState | undefined,
    season: SeasonState | undefined,
    goals: Archive['goals'] = [];
  let tab = 0,
    level = 1,
    change = -1,
    notice = '',
    busy = false,
    timer = 0,
    refresh = false;
  const pass = kind === 'pass',
    quest = kind === 'quests';
  const title = pass
    ? L('パス', 'Pass', '패스')
    : quest
      ? L('クエスト', 'Quests', '퀘스트')
      : L('アチーブメント', 'Achievements', '업적');
  const dailyTitle = L('デイリー', 'Daily', '일일'),
    premium = L('プレミアム', 'Premium', '프리미엄');
  const tabs = pass
    ? [L('報酬', 'Rewards', '보상'), dailyTitle, L('ウィークリー', 'Weekly', '주간')]
    : quest
      ? [dailyTitle, L('ウィークリー', 'Weekly', '주간')]
      : [L('すべて', 'All', '전체'), L('未達成', 'Ongoing', '진행 중'), L('達成済み', 'Earned', '달성')];
  const claim = L('受け取る', 'Claim', '수령'),
    taken = L('受取済み', 'Claimed', '수령 완료'),
    replace = L('変更', 'Replace', '변경');
  const weekly = () => quest && tab === 1;
  const period = () => (!quest && tab === 1 ? 'daily' : 'weekly');
  const group = () => season!.quests[period()];
  const xpTasks = () => [
    ...group().items.map((q) => ({ q, paid: false })),
    ...(quest && !season!.premium ? [] : group().paidItems).map((q) => ({ q, paid: true })),
  ];
  function tasks(): Task[] {
    if (quest && !weekly())
      return dailyQuests(daily).map((q) => ({
        name: questLabel(q.quest),
        tag: questTag(q.quest.kind),
        n: q.progress,
        max: q.quest.target,
        art: dailyIllustration(q.quest),
        prize: wallet(q.quest.reward, 'blue'),
        taken: q.claimed,
        ready: readyToClaim(q),
      }));
    if (!pass && !quest)
      return goals.map((g) => ({
        name: condition(g),
        n: g.earned ? g.target : g.current,
        max: g.target,
        art: '',
        tag: categoryName(g.category),
        prize: wallet(achievementBlue, 'blue'),
        taken: g.claimed,
        ready: achieved(g),
      }));
    if (!tab) return [];
    return xpTasks().map(({ q, paid }) => {
      const { symbol, title } = passQuestLabel(q);
      const lock = paid && !season!.premium ? premium : season!.xp >= maxPassXP ? 'MAX' : '';
      return {
        name: (paid ? '◇ ' + premium + '　' : '') + title,
        n: q.progress,
        max: q.target,
        art: quest
          ? artUrl.full({ days: 'GUILD_HALL', duels: 'CHOSEN_KNIGHT', dailies: 'GUILD_CHEST' }[q.kind])
          : symbol,
        tag: L('パス XP', 'Pass XP', '패스 XP'),
        prize: '+' + q.xp + ' XP',
        taken: q.claimed,
        ready: !lock && readyForXP(q),
        lock,
      };
    });
  }
  function row(t: Task, i: number) {
    if (pass) {
      const control = t.taken
        ? '<span>' + taken + '</span>'
        : t.ready
          ? button('take=' + i, claim, true)
          : '<span>' + (t.lock ? sigil('lock') + t.lock : L('進行中', 'Ongoing', '진행 중')) + '</span>';
      return `<article class="trophy ${t.ready ? 'ready' : ''} ${t.taken ? 'taken' : ''}"><div class="goal-icon">${sigil(t.art)}</div><div class="record"><strong>${esc(t.name)}</strong>${meter(t.n, t.max)}</div><div class="task-prize">${t.prize}${control}</div></article>`;
    }
    const art = quest ? `<img src="${esc(t.art)}" alt="">` : medal(goals[i].category, i, t.taken, t.ready);
    const control = t.taken
      ? '<span>' + glyph('ok') + taken + '</span>'
      : t.ready
        ? `<button class="orbit-take" data-take="${i}">${claim}${glyph('next')}</button>`
        : quest && !weekly()
          ? `<button data-replace="${i}" ${dailyQuests(daily)[i].rerollsLeft ? '' : 'disabled'}>${glyph('swap')}${replace}</button>`
          : '<span>' + (t.lock || L('進行中', 'Ongoing', '진행 중')) + '</span>';
    const n = Math.min(t.max, t.n);
    return `<article class="orbit-item ${t.ready ? 'is-ready' : ''} ${t.taken ? 'taken' : ''}">
      ${star}<div class="orbit-strip">
        <div class="orbit-medal" style="--progress:${(100 * n) / t.max}%">${art}</div>
        <div class="orbit-copy"><small>${esc(t.tag || '')}</small><strong>${esc(t.name)}</strong></div>
        <b class="orbit-count">${n}<small> / ${t.max}</small></b>
        <div class="orbit-prize">${t.prize}</div>
        <div class="orbit-act">${control}</div><i class="orbit-glint"></i>
      </div></article>`;
  }
  function track(p: SeasonState) {
    const lv = Math.floor(p.xp / 100),
      open = claimable(p),
      free = freeTrack[level - 1],
      paid = paidTrack[level - 1];
    const status = level > lv ? L('未到達', 'Locked', '미도달') : free || (p.premium && paid) ? taken : '―';
    const reward = open.find((r) => r.lv === level);
    return `<div class="pass-hero"><div><small>SEASON　01</small><strong>${seasonTitle()}</strong></div>
    <div class="pass-xp">Lv. ${lv}${meter(lv === levelCap ? 100 : p.xp % 100, 100, ' XP')}</div></div>
    <div class="pass-rail">${freeTrack.map((r, i) => `<button data-level="${i + 1}" aria-pressed="${level === i + 1}" class="milestone ${open.some((a) => a.lv === i + 1) ? 'ready' : ''}"><small>Lv. ${i + 1}</small>${describe(r)}<i>${p.taken.includes(i) ? '✓' : i < lv ? '✦' : sigil('lock')}</i></button>`).join('')}</div>
    <div class="pass-summary"><b>Lv. ${level}</b><span>${L('無料', 'Free', '무료')}　${describe(free)}</span><span>${p.premium ? '' : sigil('lock')} ${premium}　${describe(paid)}</span>
    ${reward ? button('single=' + reward.id, claim, true) : `<small>${status}</small>`}</div>`;
  }
  function paint(reset = false, opening = false) {
    if (!active()) return;
    const list = tasks(),
      done = list.filter((t) => t.n >= t.max).length,
      rail = pass && !tab;
    const count = rail ? claimable(season!).length : list.filter((t) => t.ready).length;
    const badges = quest
      ? [dailyQuests(daily).some(readyToClaim), !!season && groupReady(season, season.quests.weekly)]
      : pass && season
        ? [
            claimable(season).length > 0,
            groupReady(season, season.quests.daily),
            groupReady(season, season.quests.weekly),
          ]
        : [];
    const selected = list
      .map((t, i) => (kind === 'achievements' && tab && (tab === 1) === goals[i].earned ? '' : row(t, i)))
      .join('');
    const summary = rail
      ? L('受取可能', 'Ready', '수령 가능') + '　' + count
      : L('達成', 'Cleared', '달성') + '　' + done + ' / ' + list.length;
    const y = reset ? 0 : box.querySelector(pass ? '.folio-list' : '.orbit-scroll')?.scrollTop || 0;
    const focus = box.ownerDocument.activeElement;
    const ref =
      focus && box.contains(focus)
        ? Array.from(box.querySelectorAll('button')).indexOf(focus as HTMLButtonElement)
        : -1;
    const left = dailyQuests(daily)[0]?.rerollsLeft ?? 0;
    if (!pass) {
      const label = weekly()
        ? L('XP一括受取', 'Claim all XP', 'XP 일괄 수령')
        : L('一括受取', 'Claim all', '모두 수령');
      const status =
        quest && !weekly()
          ? L('変更 残り ' + left + ' 回', left + ' swaps left', '변경 잔여 ' + left + '회')
          : '';
      box.innerHTML = `<div class="orbit ${quest && !weekly() ? 'orbit-daily' : ''}">
        <div class="orbit-head"><h2>${title}<small>${kind.toUpperCase()}</small></h2>
        <div class="orbit-tabs">${tabs.map((s, i) => `<button data-section="${i}" aria-pressed="${i === tab}">${s}${badges[i] ? '<i></i>' : ''}</button>`).join('')}</div></div>
        ${selected ? orbitList(selected, title) : '<div class="orbit-empty">' + L('該当する項目はありません', 'No entries', '항목 없음') + '</div>'}
        <div class="orbit-foot"><b>${summary}</b>${status ? '<small>' + status + '</small>' : ''}${orbitRange}
        ${quest ? '' : '<button data-details>' + L('図鑑', 'Archive', '도감') + '</button>'}${orbitFoot(label, count)}</div>
        ${notice ? '<div class="orbit-status" role="status">' + esc(notice) + '</div>' : ''}
        ${
          change < 0
            ? ''
            : `<div class="orbit-confirm" role="alertdialog" aria-modal="true"><div><strong>${esc(list[change].name)}</strong><p>${L('変更すると進捗がリセットされます。', 'Replacing this quest resets its progress.', '변경하면 진행도가 초기화됩니다.')}</p>
        <button data-cancel>${L('戻る', 'Back', '돌아가기')}</button><button data-confirm class="orbit-take">${replace}</button></div></div>`
        }</div>`;
      mountOrbit(box, y, opening ? 'open' : reset ? 'tab' : 'update');
      if (change >= 0) {
        for (const el of box.querySelectorAll<HTMLElement>('.orbit > :not(.orbit-confirm)')) el.inert = true;
        box.querySelector<HTMLButtonElement>('[data-cancel]')!.focus();
      } else if (ref >= 0) {
        const target = focus?.hasAttribute('data-section')
          ? box.querySelector<HTMLButtonElement>('[data-section][aria-pressed=true]')
          : box.querySelectorAll('button')[ref];
        (target || box).focus({ preventScroll: true });
      }
      return;
    }
    box.innerHTML = `<div class="gift-heading"><h2>${crest(kind)}${title}</h2>
   <div class="gift-tabs">${tabs.map((s, i) => `<button aria-pressed="${i === tab}" data-section="${i}">${s}${badges[i] ? '<i class="pass-notice" aria-label="' + L('受取可能', 'Ready to claim', '수령 가능') + '"></i>' : ''}</button>`).join('')}</div></div>
   <div class="folio-list ${rail ? 'road' : ''}">${rail ? track(season!) : selected || `<p class="gift-empty">${L('該当する項目はありません', 'No entries', '항목 없음')}</p>`}</div>
   <div class="folio-foot"><b>${summary}</b><span role="status">${esc(notice)}</span>${button('details', L('詳細', 'Details', '상세'))}${button('all', tab ? L('XPを一括受取', 'Claim all XP', 'XP 일괄 수령') : L('一括で受け取る　→', 'Claim all　→', '모두 수령　→'), true, !count)}</div>`;
    const scroller = box.querySelector<HTMLElement>('.folio-list')!;
    scroller.scrollTop = y;
    const item = rail ? scroller.querySelector<HTMLElement>('[aria-pressed=true]') : null;
    if (item) {
      const railEl = item.parentElement!;
      railEl.scrollLeft = item.offsetLeft - railEl.offsetLeft - (railEl.clientWidth - item.offsetWidth) / 2;
      railEl.onwheel = (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          railEl.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      };
    }
    if (ref >= 0) {
      const target = focus?.hasAttribute('data-level') ? item : box.querySelectorAll('button')[ref];
      (target || box).focus({ preventScroll: true });
    }
  }
  function updateGoals(archive?: Archive) {
    if (!archive) throw new Error('Archive missing');
    goals = [...archive.goals].sort((a, b) => Number(achieved(b)) - Number(achieved(a)));
    if (active()) goalsReady(goals.some(achieved));
  }
  function sync(state: { credits: number; orange?: number }) {
    if (!app.user || account !== app.user.id) return;
    app.user.credits = state.credits;
    if (state.orange != null) app.user.orange = state.orange;
    document.dispatchEvent(new Event('lore:user'));
    document.dispatchEvent(new Event('lore:rewards'));
  }
  function schedule() {
    clearTimeout(timer);
    const delay =
      (pass || weekly()) && season
        ? season.resetsAt - season.serverNow
        : daily
          ? daily.resetsAt - Date.now()
          : 0;
    if (active() && delay > 0)
      timer = window.setTimeout(
        () => {
          if (busy) refresh = true;
          else void load();
        },
        Math.min(delay + 500, 2147483647),
      );
  }
  async function load(switched = false) {
    if (!active()) return;
    refresh = false;
    busy = true;
    change = -1;
    notice = '';
    if (pass)
      box.innerHTML = `<div class="gift-heading"><h2>${crest(kind)}${title}</h2></div><div class="gift-empty" role="status">…</div>`;
    else if (!switched) box.innerHTML = '<div class="orbit-empty" role="status" aria-busy="true"></div>';
    box.setAttribute('aria-busy', 'true');
    try {
      if (weekly()) season = await api.seasonPass();
      else if (quest) daily = await api.progression();
      else if (pass) {
        season = await api.seasonPass();
        level = claimable(season)[0]?.lv ?? Math.min(levelCap, Math.floor(season.xp / 100) + 1);
      } else updateGoals((await api.collection()).archive);
      paint(switched, !switched);
      schedule();
    } catch {
      if (active() && switched) {
        tab = 1 - tab;
        notice = L('読み込めませんでした', 'Could not load', '불러오기 실패');
        paint();
      } else if (active())
        box.innerHTML = `<div class="gift-empty" role="alert">${L('読み込めませんでした', 'Could not load', '불러오기 실패')} ${button('reload', L('再試行', 'Retry', '다시 시도'))}</div>`;
    } finally {
      busy = false;
      box.removeAttribute('aria-busy');
    }
  }
  async function act(d: DOMStringMap) {
    if (!active() || busy || !account) return;
    notice = '';
    if (d.scroll != null) return;
    if (d.reload != null) return load();
    if (d.details != null) return pass ? app.seasonPass() : app.collection('items');
    if (d.section != null) {
      if (tab === +d.section) return;
      tab = +d.section;
      if (quest) return load(true);
      return paint(true);
    }
    if (d.level != null) {
      level = +d.level;
      return paint();
    }
    if (d.replace != null) {
      change = +d.replace;
      return paint();
    }
    if (d.cancel != null) {
      change = -1;
      return paint();
    }
    const all = d.all != null,
      index = Number(d.take);
    busy = true;
    box.setAttribute('aria-busy', 'true');
    try {
      if (quest && !weekly()) {
        const list = dailyQuests(daily);
        if (d.confirm != null) {
          const q = list[change];
          daily = await api.rerollDaily(q.day, q.revision, q.slot ?? 0);
          sync(daily);
        } else
          for (const q of all ? list.filter(readyToClaim) : [list[index]]) {
            if (!active()) break;
            daily = await api.claimDaily(q.day, q.revision, q.slot ?? 0);
            sync(daily);
          }
      } else if (pass || weekly()) {
        if (!tab) season = await api.claimSeason(account, all ? 'all' : Number(d.single));
        else {
          const task = xpTasks()[index];
          season = await api.claimPassXP(
            account,
            period(),
            group().start,
            all ? 'all' : task.q.kind,
            all ? (season!.premium ? 'both' : false) : task.paid,
          );
        }
        sync(season);
      } else {
        const result = await api.claimAchievement(account, all ? 'all' : goals[index].id);
        sync(result);
        updateGoals(result.archive);
      }
      if (active() && d.confirm == null) box.dispatchEvent(new Event('reward'));
      schedule();
    } catch {
      notice = L('更新失敗', 'Update failed', '갱신 실패');
    } finally {
      busy = false;
      change = -1;
      box.removeAttribute('aria-busy');
      if (refresh) void load();
      else paint();
    }
  }
  signal.addEventListener(
    'abort',
    () => {
      clearTimeout(timer);
      releaseOrbit(box);
    },
    { once: true },
  );
  box.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element).closest('button');
      if (b && !b.disabled) void act(b.dataset);
    },
    { signal },
  );
  void load();
}
