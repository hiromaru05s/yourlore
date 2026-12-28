import { cardName, esc, getLang } from '../i18n';
import { DB, STARTERS, DECK_POOL } from '../shared/cards';
import { CARD_EFFECTS } from '../shared/cardEffects';
import type { CollectionState } from '../shared/collection';
import { categories } from '../shared/collectionAchievements';
import { MEDAL_BY_ID, type MedalState } from '../shared/medals';
import { artUrl } from './cardArt';
import { zoomCard } from './cardInspection';
import { categoryName, drawItems, isStarter } from './collectionArchive';
import { loungeText as l } from './loungeText';
import { medalHtml, medalText } from './medal';
import { sigil } from './nocturne/sigil';

export type BagGroup = 'all' | 'starters' | 'appearance' | 'honors' | 'emotes';
export function drawBag(
  nav: HTMLElement,
  stats: HTMLElement,
  grid: HTMLElement,
  state: CollectionState,
  medals: MedalState | 'loading' | 'failed',
  selected: BagGroup,
  query = '',
) {
  const items = state.archive!.items;
  const cards = ['STARTER_MANA', ...DECK_POOL].flatMap((id) =>
    [false, true].flatMap((rare) => {
      const count = (rare ? state.animated : state.starterCards)?.[id];
      return count ? [{ id, rare, count }] : [];
    }),
  );
  const appearance = categories.filter((c) => !isStarter(c) && c !== 'emote');
  const effects = CARD_EFFECTS.filter((e) => state.effects?.includes(e.id));
  const honors =
    typeof medals === 'string' ? [] : medals.entries.filter((e) => e.earnedAt !== null && MEDAL_BY_ID.has(e.id));
  const groups: [BagGroup, string, string, number | undefined][] = [
    ['all', l('すべて', 'All', '전체'), 'bag', undefined],
    ['starters', categoryName('starter'), 'cards', cards.length],
    [
      'appearance',
      l('外観', 'Appearance', '외형'),
      'relic',
      appearance.reduce((n, c) => n + items[c].length, effects.length),
    ],
    ['honors', l('勲章', 'Honors', '훈장'), 'cup', typeof medals === 'string' ? undefined : honors.length],
    ['emotes', categoryName('emote'), 'star', items.emote.length],
  ];
  nav.innerHTML = `<nav>${groups
    .map(
      ([key, name, icon, n]) =>
        `<button data-bag="${key}" aria-pressed="${selected === key}">${sigil(icon)}<span>${name}</span><b>${n ?? ''}</b></button>`,
    )
    .join('')}</nav><select aria-label="${l('カテゴリ', 'Category', '카테고리')}">${groups
    .map(
      ([key, name, , n]) => `<option value="${key}" ${selected === key ? 'selected' : ''}>${name}　${n ?? ''}</option>`,
    )
    .join('')}</select>`;
  stats.innerHTML = `<h2>${groups.find(([key]) => key === selected)![1]}</h2>
    <input type="search" aria-label="${l('バッグ内を検索', 'Search bag', '가방 검색')}" placeholder="${l('バッグ内を検索', 'Search bag', '가방 검색')}">`;
  const include = (group: BagGroup) => selected === 'all' || selected === group;
  const add = (kind: string, label: string, html: string) => {
    const tile = document.createElement('article');
    tile.className = 'archiveItem';
    tile.dataset.kind = kind;
    tile.innerHTML = `<span class="bagKind">${label}</span>${html}`;
    grid.append(tile);
    return tile;
  };
  if (include('starters'))
    for (const { id, rare, count } of cards) {
      const card = { ...(STARTERS[id] ?? DB[id]), uid: id, animated: rare };
      const tile = add(
        rare ? 'rare' : 'starter',
        categoryName(rare ? 'rare' : 'starter'),
        `<button class="archiveFace"><span class="archiveArt itemVisual"><img src="${artUrl.sm(id)}" loading="lazy" alt="">
      ${rare ? `<lore-print data-print="${id}"></lore-print>` : ''}</span><b>${esc(cardName(card))}</b></button><small>× ${count}</small>`,
      );
      tile.querySelector('button')!.onclick = () => zoomCard(card);
    }
  if (include('appearance'))
    for (const effect of effects) {
      const tile = add(
        'effect',
        l('カードエフェクト', 'Card effect', '카드 이펙트'),
        `<button class="archiveFace"><span class="itemVisual"><img src="${effect.url}" alt=""></span><b>${esc(effect[getLang()])}</b></button>
      <small>${l('所持中', 'Owned', '보유 중')}</small>`,
      );
      tile.querySelector('button')!.onclick = () =>
        zoomCard({ ...STARTERS.STARTER_MANA, uid: effect.id }, undefined, undefined, effect.id);
    }
  if (include('appearance') || include('emotes')) {
    for (const c of [...appearance, 'emote' as const]) {
      if (!include(c === 'emote' ? 'emotes' : 'appearance') || !items[c].length) continue;
      const host = document.createElement('div');
      drawItems(host, c, items[c]);
      for (const tile of Array.from(host.children)) {
        tile.setAttribute('data-kind', c);
        tile.insertAdjacentHTML('afterbegin', `<span class="bagKind">${categoryName(c)}</span>`);
        grid.append(tile);
      }
    }
  }
  if (include('honors')) {
    if (typeof medals === 'string') {
      const hint = document.createElement('div');
      hint.className = 'archiveNote';
      hint.innerHTML =
        medals === 'loading'
          ? l('勲章を読み込み中…', 'Loading honors…', '훈장 불러오는 중…')
          : `<button class="lds-button" data-action="medals">${l('勲章を再読み込み', 'Retry honors', '훈장 다시 불러오기')}</button>`;
      grid.append(hint);
    } else
      for (const { id } of honors) {
        const m = MEDAL_BY_ID.get(id)!;
        add(
          'honor',
          l('勲章', 'Honor', '훈장'),
          `<div class="itemVisual">${medalHtml(id)}</div>
        <b>${medals.equipped === id ? l('装着中', 'Equipped', '장착 중') : l('獲得済み', 'Earned', '획득 완료')}</b><small>${esc(medalText(m.description))}</small>`,
        );
      }
  }
  const search = stats.querySelector('input')!;
  search.value = query;
  const empty = document.createElement('p');
  empty.className = 'archiveEmpty';
  grid.append(empty);
  const filter = () => {
    const q = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    grid.querySelectorAll('article').forEach((tile) => {
      tile.hidden = !tile.textContent?.toLocaleLowerCase().includes(q);
      if (!tile.hidden) visible++;
    });
    empty.hidden = !!visible || !!grid.querySelector('.archiveNote');
    empty.textContent = q
      ? l('該当する所持品はありません。', 'No matching items.', '일치하는 항목이 없습니다.')
      : l('まだ所持していません。', 'Nothing owned yet.', '아직 보유한 항목이 없습니다.');
  };
  search.oninput = () => {
    filter();
    grid.scrollTop = 0;
  };
  filter();
}
