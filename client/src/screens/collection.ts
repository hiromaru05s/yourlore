import type { App, Screen } from '../router';
import { api } from '../net/api';
import { onLangChange, cardName, esc } from '../i18n';
import { loungeText as l } from '../ui/loungeText';
import { enableMotionPrint } from '../ui/motionPrint';
import { artUrl } from '../ui/cardArt';
import { zoomCard } from '../ui/cardInspection';
import { DB, STARTERS } from '../shared/cards';
import {
  motionKey,
  baseId,
  scrapPrice,
  MOTION_PRICE,
  type ScrapLine,
  COLLECTIBLE_STARTERS,
  collectionProgress,
  STARTER_SHOP_TARGET as target,
  STARTER_PRICE,
  type CollectionState,
} from '../shared/collection';
import { achievementRows, available, categoryList, categoryName, drawItems, isStarter } from '../ui/collectionArchive';
import { achievementBlue, catalogItems, type Category } from '../shared/collectionAchievements';
import { wallet } from '../ui/designSystem';
import { sigil } from '../ui/nocturne/sigil';
import { disposeCardEffects } from '../ui/cardFinish';
import { disposeCardFrames } from '../ui/cardFrame';
import { drawBag, type BagGroup } from '../ui/collectionBag';
import type { MedalState } from '../shared/medals';
import '../styles/collection.css';

export function mountCollection(app: App, page: 'items' | 'bag' | 'goals' = 'items'): Screen {
  const uid = app.user?.id,
    life = new AbortController();
  const root = document.createElement('section');
  root.className = 'starterArchive lore-design';
  root.dataset.page = page;
  enableMotionPrint();
  const edition = (animated: boolean) =>
    animated
      ? l('レアスターター（動く版）', 'Rare (animated)', '레어 (움직이는 카드)')
      : l('通常版', 'Standard', '일반 카드');
  let category: Category = 'starter',
    group: BagGroup = 'all',
    medals: MedalState | 'loading' | 'failed' = 'loading',
    medalVersion = 0,
    busy = false;
  const labels = [
    l('すべて', 'All', '전체'),
    l('未所持', 'Missing', '미보유'),
    l('不足', 'Under 8', '부족'),
    l('8枚達成', 'Complete', '완성'),
    l('本日の販売', 'On sale', '오늘 판매'),
    l('保護中', 'Locked', '보호 중'),
    l('所持中', 'Owned', '보유 중'),
  ];
  const card = (id: string) => ({ ...(STARTERS[id] ?? DB[id]), uid: id });
  root.innerHTML = `
  <div class="archiveTop">
    ${
      page === 'bag'
        ? ''
        : `<button data-view="goals">${sigil('cup')}${l('実績', 'Goals', '업적')}</button>
    <button data-view="items">${sigil('collection')}${l('図鑑', 'Catalog', '도감')}</button>`
    }
    <div class="archiveBalance"></div>
  </div>
  <aside class="archiveNav"></aside>
  <div class="archiveMain">
   <div class="archiveStats" role="status"></div>
   <div class="archiveFilter" hidden>
    <select aria-label="${l('絞り込み', 'Filter', '필터')}">${[0, 6, 1, 2, 3, 4, 5].map((i) => `<option value="${i}">${labels[i]}</option>`).join('')}</select>
    <input type="search" aria-label="${l('カード名', 'Card name', '카드명')}" placeholder="${l('カード名で検索', 'Search cards', '카드 검색')}">
    <button class="lds-button" data-action="deck">${l('デッキ編集', 'Edit deck', '덱 편집')}</button>
    <button class="lds-button" data-action="bulk" disabled></button>
   </div>
   <div class="archiveCards"></div>
  </div>
  <dialog class="scrapSheet lore-design" aria-labelledby="scrapTitle"></dialog>`;
  app.root.append(root);
  const stats = root.querySelector<HTMLElement>('.archiveStats')!;
  const grid = root.querySelector<HTMLElement>('.archiveCards')!;
  const search = root.querySelector('input')!;
  const nav = root.querySelector<HTMLElement>('.archiveNav')!;
  const filters = root.querySelector<HTMLElement>('.archiveFilter')!;
  const select = filters.querySelector('select')!;
  const balance = root.querySelector<HTMLElement>('.archiveBalance')!;
  let filter = 0,
    state: CollectionState | undefined,
    version = 0,
    timer = 0;
  const sheet = root.querySelector('dialog')!;
  sheet.onclose = () => {
    if (root.isConnected && !root.contains(document.activeElement)) {
      root
        .querySelector<HTMLButtonElement>(
          '[data-view][aria-pressed=true], [data-claim=all]:enabled, .archiveNav button[aria-pressed=true]',
        )
        ?.focus({ preventScroll: true });
    }
  };
  const bulkButton = root.querySelector<HTMLButtonElement>('[data-action=bulk]')!;
  const amount = (key: string) =>
    state ? ((key === baseId(key) ? state.starterCards[key] : state.animated?.[baseId(key)]) ?? 0) : 0;
  const excess = () =>
    COLLECTIBLE_STARTERS.flatMap((id) => [id, motionKey(id)])
      .map((key) => {
        const before = amount(key);
        return { key, before, count: Math.min(state?.limits?.[key] ?? 0, before - target) };
      })
      .filter((line) => line.count > 0);
  function render() {
    if (!state) return;
    const goalsMode = page === 'goals';
    const animated = category === 'rare',
      archive = state.archive;
    const goals = archive?.goals ?? [],
      section = goals.filter((g) => g.category === category);
    const ready = goals.filter(available).length;
    const tabs = root.querySelectorAll<HTMLButtonElement>('button[data-view]');
    tabs.forEach((tab) => (tab.ariaPressed = String(tab.dataset.view === page)));
    root.dataset.page = page;
    balance.innerHTML = wallet(state.credits, 'blue');
    filters.hidden = page !== 'items' || !isStarter(category);
    disposeCardFrames(grid);
    disposeCardEffects(grid);
    if (page === 'bag') {
      const input = stats.querySelector('input');
      const keep = grid.dataset.view === 'bag' && grid.dataset.category === group;
      const focused = input && input === document.activeElement;
      const scroll = grid.scrollTop;
      grid.dataset.view = 'bag';
      grid.dataset.category = group;
      const navScroll = nav.scrollTop;
      grid.replaceChildren();
      drawBag(nav, stats, grid, state, medals, group, keep ? input?.value : '');
      nav.scrollTop = navScroll;
      if (keep) grid.scrollTop = scroll;
      if (focused) stats.querySelector('input')?.focus({ preventScroll: true });
      return;
    }
    const navScroll = nav.scrollTop;
    const catalog = goalsMode ? undefined : catalogItems(archive!.items);
    nav.innerHTML = categoryList(state, category, catalog);
    nav.scrollTop = navScroll;
    grid.dataset.view = goalsMode ? 'goals' : isStarter(category) ? 'cards' : 'items';
    grid.dataset.category = category;
    const title = `<h2>${categoryName(category)}</h2>`;
    if (goalsMode) {
      stats.innerHTML =
        title +
        `<span>${l('全実績', 'Overall', '전체 업적')} <b>${goals.filter((g) => g.earned).length} / ${goals.length}</b></span>
    <button class="lds-button" title="${l('全カテゴリの報酬を受け取る', 'Claim rewards from all categories', '모든 카테고리의 보상 받기')}" data-claim="all" ${!ready ? 'disabled' : ''}>${l('一括受取', 'Claim all', '모두 받기')}${ready ? wallet(ready * achievementBlue, 'blue') : ''}</button>`;
      const excluded = category === 'character' || category === 'background' || category === 'effect';
      grid.innerHTML =
        (excluded
          ? `<p class="archiveNote">${l('初期所持分は実績に含まれません。', 'Standard items do not count.', '기본 지급 항목은 제외됩니다.')}</p>`
          : '') + achievementRows(section);
      return;
    }
    if (!isStarter(category)) {
      const owned = archive!.items[category];
      const ids = catalog![category];
      ids.sort((a, b) => Number(owned.includes(b)) - Number(owned.includes(a)));
      stats.innerHTML = title + `<span>${l('所持', 'Owned', '보유')} <b>${owned.length} / ${ids.length}</b></span>`;
      grid.replaceChildren();
      drawItems(grid, category, ids, owned);
      return;
    }
    const owned = animated ? (state.animated ?? {}) : state.starterCards,
      daily = animated ? state.motionShop : state.dailyShop;
    const extra = excess().reduce((sum, line) => sum + line.count, 0);
    bulkButton.disabled = !extra || busy;
    bulkButton.textContent = l('一括分解', 'Scrap extras', '일괄 분해') + ' ×' + extra;
    const p = collectionProgress(owned);
    const total = COLLECTIBLE_STARTERS.reduce((sum, id) => sum + (owned[id] ?? 0), 0);
    stats.innerHTML =
      title +
      `<span>${l('所持', 'Owned', '보유')} <b>${total}</b></span>
    <span>${l('発見', 'Found', '발견')} <b>${p.discovered} / ${p.total}</b></span>
    <span>${l('8枚達成', 'Complete', '완성')} <b>${p.complete} / ${p.total}</b></span>
    <span>${l('残り', 'Needed', '남은 수량')} <b>${p.missing}</b></span>`;
    const q = search.value.trim().toLocaleLowerCase();
    grid.innerHTML =
      [...COLLECTIBLE_STARTERS]
        .sort((a, b) => Number(!!owned[b]) - Number(!!owned[a]))
        .map((id) => {
          const n = owned[id] ?? 0,
            available = daily?.remaining[id] ?? 0;
          const key = animated ? motionKey(id) : id,
            locked = state?.protectedCards?.includes(key),
            limit = state?.limits?.[key] ?? 0;
          const name = cardName(card(id));
          if (
            ![true, n === 0, n < target, n >= target, available > 0, locked, n > 0][filter] ||
            !name.toLocaleLowerCase().includes(q)
          )
            return '';
          return `<article data-id="${id}" data-empty="${!n}">
     <button class="archiveFace" data-zoom="${id}"><span class="archiveArt"><img src="${artUrl.sm(id)}" loading="lazy" alt="">${animated && n ? `<lore-print data-print="${id}"></lore-print>` : ''}</span><b>${esc(name)}</b></button>
     <div class="archiveCount"><span>${l('所持', 'Owned', '보유')} <b>${n}</b></span><span>${n >= target ? '✓ ' + l('達成', 'Complete', '완성') : l('残り', 'Need', '남은 수량') + ' ' + (target - n)}</span></div>
     <progress max="${target}" value="${Math.min(target, n)}"></progress>
     <div class="scrapActions">${
       n
         ? `<button class="lds-button" data-protect="${key}" aria-pressed="${!!locked}">${locked ? l('保護中', 'Locked', '보호 중') : l('保護', 'Lock', '보호')}</button>
      <button class="lds-button" data-scrap="${key}" ${limit ? '' : 'disabled'}>${l('分解', 'Scrap', '분해')}</button>`
         : ''
     }</div>
     ${
       available > 0
         ? `<button class="lds-button" data-variant="primary" data-offer="${key}">${l('本日', 'Today', '오늘')} ×${available}　<img src="/art/lounge/icons/shard-blue.svg" alt="">${animated ? MOTION_PRICE : STARTER_PRICE}</button>`
         : `<small>${daily?.cards.includes(id) && n < target ? l('本日分売り切れ', 'Sold out today', '오늘 품절') : n >= target ? l('コンプリート', 'Complete', '완성') : animated ? l('日替わり', 'Daily shop', '일일 상점') : l('ガチャ・日替わり', 'Gacha / Daily shop', '뽑기 · 일일 상점')}</small>`
     }
    </article>`;
        })
        .join('') || `<p>${l('該当するカードはありません', 'No cards found', '해당 카드 없음')}</p>`;
  }
  function apply(data: CollectionState) {
    if (!data.archive) throw Error('Missing archive');
    state = data;
    clearTimeout(timer);
    const day = data.dailyShop;
    if (day) timer = window.setTimeout(refresh, Math.max(1000, day.resetsAt - day.serverNow + 100));
    if (app.user)
      Object.assign(app.user, { starterCards: data.starterCards, animated: data.animated, credits: data.credits });
    document.dispatchEvent(new Event('lore:user'));
    render();
  }
  const cancel = () => `<button class="lds-button" data-dismiss>${l('閉じる', 'Close', '닫기')}</button>`;
  function present(html: string) {
    sheet.innerHTML = html;
    if (!sheet.open) sheet.showModal();
    sheet.querySelector<HTMLButtonElement>('[data-dismiss]')!.focus();
    sheet.querySelector<HTMLButtonElement>('[data-dismiss]')!.onclick = () => sheet.close();
  }
  async function change(run: () => Promise<CollectionState>, claim = false) {
    if (busy) return;
    busy = true;
    ++version;
    root.ariaBusy = 'true';
    let failed = false;
    root.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((b) => (b.disabled = true));
    try {
      const data = await run();
      if (life.signal.aborted || app.user?.id !== uid) return;
      busy = false;
      apply(data);
      if (claim) {
        const n = data.archive?.granted ?? 0;
        present(
          `<h2 id="scrapTitle">${n ? l('報酬を受け取りました', 'Reward claimed', '보상 수령 완료') : l('受取済み', 'Already claimed', '수령 완료')}</h2><p>${n ? '+' + n + ' ' + l('ブルーシャード', 'Blue Shards', '블루 샤드') : ''}</p>${cancel()}`,
        );
      } else if ('receipt' in data) {
        const refund = (data.receipt as { refund: number }).refund;
        present(
          `<h2 id="scrapTitle">${l('分解しました', 'Dismantled', '분해 완료')}</h2><p>+${refund} ${l('ブルーシャード', 'Blue Shards', '블루 샤드')}</p>${cancel()}`,
        );
      }
    } catch {
      failed = true;
      if (!life.signal.aborted && claim)
        present(
          `<h2 id="scrapTitle">${l('受取状況を再確認してください', 'Check claim status', '수령 상태를 확인하세요')}</h2><p>${l('最新の達成状況と残高を確認してください。', 'Check your achievements and balance.', '업적과 잔액을 확인하세요.')}</p>${cancel()}`,
        );
      else if (!life.signal.aborted)
        present(
          `<h2 id="scrapTitle">${l('所持状況を再確認してください', 'Check your collection', '보유 현황을 확인해 주세요')}</h2><p>${l('最新の所持数とショップの履歴を確認してください。', 'Check the latest counts and shop history.', '현재 보유 수량과 상점 내역을 확인해 주세요.')}</p>${cancel()}`,
        );
    } finally {
      busy = false;
      root.ariaBusy = 'false';
      if (failed && !life.signal.aborted) void refresh();
    }
  }
  function confirmScrap(lines: ScrapLine[], bulk: boolean) {
    if (!lines.length || !state || busy) return;
    const max = state.limits?.[lines[0].key] ?? 0;
    const requestId = crypto.randomUUID();
    present(`<h2 id="scrapTitle">${bulk ? l('一括分解', 'Scrap extras', '일괄 분해') : l('カード分解', 'Dismantle', '카드 분해')}</h2>
   <p>${bulk ? l('両方の版が対象です。各版8枚を残し、保護中のカードを除外します。', 'Both editions. Keep 8 of each and skip locked cards.', '두 버전 모두 8장씩 남기고 보호 카드를 제외합니다.') : l('最後の1枚、初期配布分、保存デッキで使用中の枚数を残します。', 'Keep the last copy, starting grants and cards used by saved decks.', '마지막 1장, 초기 지급 카드와 저장된 덱 사용분을 남깁니다.')}</p>
   <section>${lines.map(({ key, count, before }) => `<div><img src="${artUrl.sm(baseId(key))}" alt=""><span>${esc(cardName(card(baseId(key))))}<small>${edition(key !== baseId(key))} · ${scrapPrice(key)} × ${bulk ? count : `<input type="number" aria-label="${l('枚数', 'Quantity', '수량')}" min="1" max="${max}" value="1">`}</small></span><b>${before} → <output>${before - count}</output></b></div>`).join('')}</section>
   <strong></strong>
   <p>${l('分解すると元に戻せません。', 'This cannot be undone.', '분해하면 되돌릴 수 없습니다.')}</p>
   <footer>${cancel()}<button class="lds-button" data-variant="danger" data-commit>${l('分解する', 'Dismantle', '분해하기')}</button></footer>`);
    const quantity = sheet.querySelector('input'),
      commit = sheet.querySelector<HTMLButtonElement>('[data-commit]')!;
    function update() {
      if (quantity) lines[0].count = quantity.valueAsNumber;
      commit.disabled = !!quantity && (!quantity.value || !quantity.checkValidity());
      if (quantity)
        sheet.querySelector('output')!.textContent = commit.disabled ? '—' : String(lines[0].before - lines[0].count);
      const total = lines.reduce((n, x) => n + x.count * scrapPrice(x.key), 0);
      sheet.querySelector('strong')!.textContent = commit.disabled
        ? '—'
        : l('受取額', 'Receive', '획득') + '　+' + total + ' ' + l('ブルーシャード', 'Blue Shards', '블루 샤드');
    }
    if (quantity) quantity.oninput = update;
    update();
    commit.onclick = () => {
      update();
      if (commit.disabled || busy) return;
      commit.disabled = true;
      void change(() => api.scrapStarters(requestId, lines, bulk));
    };
  }
  async function loadMedals() {
    const request = ++medalVersion;
    try {
      const profile = await api.profile();
      if (life.signal.aborted || request !== medalVersion || app.user?.id !== uid) return;
      medals = profile.id === uid && profile.medals ? profile.medals : 'failed';
    } catch {
      if (life.signal.aborted || request !== medalVersion || app.user?.id !== uid) return;
      medals = 'failed';
    }
    if (page === 'bag' && state) render();
  }
  async function refresh() {
    if (busy) return;
    const v = ++version;
    if (page === 'bag') void loadMedals();
    clearTimeout(timer);
    try {
      const data = await api.collection();
      if (life.signal.aborted || v !== version || app.user?.id !== uid) return;
      apply(data);
    } catch {
      if (life.signal.aborted || v !== version) return;
      state = undefined;
      filters.hidden = true;
      bulkButton.disabled = true;
      disposeCardFrames(grid);
      disposeCardEffects(grid);
      grid.replaceChildren();
      nav.replaceChildren();
      balance.replaceChildren();
      stats.innerHTML = `<button class="lds-button" data-action="retry">${l('読み込みに失敗しました。再試行', 'Refresh failed. Retry', '불러오기 실패. 재시도')}</button>`;
    }
  }
  root.onclick = (e) => {
    const b = (e.target as Element).closest('button');
    if (!b) return;
    if (busy || sheet.contains(b)) return;
    const { action, offer, zoom, category: choice, view, claim, protect, scrap } = b.dataset;
    if (action === 'medals') void loadMedals();
    if (b.dataset.bag && state) {
      switchBag(b.dataset.bag as BagGroup);
      nav.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    }
    if ((choice || view) && state) {
      if (view === 'goals' || view === 'items') {
        if (view === page) return;
        page = view;
      }
      const next = (choice as Category) ?? category;
      switchCategory(page === 'goals' && !state.archive?.goals.some((g) => g.category === next) ? 'starter' : next);
      if (choice) nav.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    }
    if (claim && uid) void change(() => api.claimAchievement(uid, claim), true);
    if (protect) void change(() => api.protectStarter(protect, !state?.protectedCards?.includes(protect)));
    if (scrap) confirmScrap([{ key: scrap, count: 1, before: amount(scrap) }], false);
    if (action === 'bulk') confirmScrap(excess(), true);
    if (action === 'retry') void refresh();
    if (action === 'deck') app.deck();
    if (offer) app.starterOffer(offer);
    if (zoom) zoomCard({ ...card(zoom), animated: category === 'rare' });
  };
  function switchCategory(next: Category) {
    if (category !== next) {
      search.value = '';
      filter = 0;
      select.value = '0';
    }
    category = next;
    render();
    grid.scrollTop = 0;
    root.querySelector('.archiveMain')!.scrollTop = 0;
  }
  function switchBag(next: BagGroup) {
    group = next;
    render();
    grid.scrollTop = 0;
    root.querySelector('.archiveMain')!.scrollTop = 0;
  }
  nav.onchange = (e) => {
    const value = (e.target as HTMLSelectElement).value;
    if (page === 'bag') switchBag(value as BagGroup);
    else switchCategory(value as Category);
    nav.querySelector('select')?.focus();
  };
  select.onchange = () => {
    filter = Number(select.value);
    render();
    grid.scrollTop = 0;
  };
  search.oninput = () => {
    render();
    grid.scrollTop = 0;
  };
  stats.textContent = l('読み込み中…', 'Loading…', '불러오는 중…');
  window.addEventListener('focus', refresh, { signal: life.signal });
  const unsub = onLangChange(() => app.collection(page));
  void refresh();
  return {
    destroy() {
      life.abort();
      clearTimeout(timer);
      disposeCardFrames(grid);
      disposeCardEffects(grid);
      unsub();
    },
  };
}
