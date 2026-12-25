import { esc, getLang } from '../i18n';
import {
  achievementBlue,
  categories,
  type Archive,
  type Category,
  type Goal,
  type ItemCategory,
} from '../shared/collectionAchievements';
import { collectionProgress, type CollectionState } from '../shared/collection';
import { cosmetic } from '../shared/cosmetics';
import { FREE_SLEEVES } from '../shared/freeSleeves';
import { isProfileBackground } from '../shared/profileAppearance';
import { STARTERS } from '../shared/cards';
import type { PassItem } from '../shared/seasonPass';
import { backgroundNames } from './appearancePicker';
import { characterAppearance } from './characterAppearance';
import { cardEl } from './cardView';
import { zoomCard } from './cardInspection';
import { deckFurniturePreview } from './deckFurniturePreview';
import { wallet } from './designSystem';
import { label as emoteName } from './emoteMenu';
import { special as passItem } from './marketPass';
import { sigil } from './nocturne/index';
import { loungeText as l } from './loungeText';

const names: Record<Category, [string, string, string]> = {
  starter: ['スターター', 'Starters', '스타터'],
  rare: ['レアスターター', 'Rare starters', '레어 스타터'],
  character: ['キャラクター', 'Characters', '캐릭터'],
  frame: ['フレーム', 'Frames', '프레임'],
  sleeve: ['スリーブ', 'Sleeves', '슬리브'],
  graveyard: ['墓地', 'Graveyards', '묘지'],
  field: ['フィールド', 'Fields', '필드'],
  stand: ['スタンド', 'Stands', '스탠드'],
  emote: ['エモート', 'Emotes', '이모트'],
  background: ['背景', 'Backgrounds', '배경'],
};
const marks: Record<Category, string> = {
  starter: 'cards',
  rare: 'collection',
  character: 'friends',
  frame: 'full',
  sleeve: 'book',
  graveyard: 'archive',
  field: 'map',
  stand: 'deck',
  emote: 'star',
  background: 'journal',
};
export const categoryName = (c: Category) => l(...names[c]);
export const isStarter = (c: Category): c is 'starter' | 'rare' => c === 'starter' || c === 'rare';
export const available = (g: Archive['goals'][number]) => g.earned && !g.claimed;
export function categoryList(state: CollectionState, selected: Category, goalsMode: boolean) {
  const rows = categories.map((c) => {
    const goals = state.archive?.goals.filter((g) => g.category === c) ?? [];
    const count = isStarter(c)
      ? collectionProgress((c === 'rare' ? state.animated : state.starterCards) ?? {}).discovered
      : (state.archive?.items[c].length ?? 0);
    const ready = goals.filter(available).length;
    const number = goalsMode
      ? goals.length
        ? goals.filter((g) => g.earned).length + ' / ' + goals.length
        : '—'
      : count;
    return { c, number, ready };
  });
  const nav = rows
    .map(
      ({ c, number, ready }) =>
        `<button data-category="${c}" aria-pressed="${c === selected}">${sigil(marks[c])}<span>${categoryName(c)}</span><b>${number}</b>${ready ? `<i aria-label="${l('受取可能', 'Ready', '수령 가능')}"></i>` : ''}</button>`,
    )
    .join('');
  const options = rows
    .map(
      ({ c, number, ready }) =>
        `<option value="${c}" ${selected === c ? 'selected' : ''}>${categoryName(c)}　${number}${ready ? ' ◆' : ''}</option>`,
    )
    .join('');
  return `<nav>${nav}</nav><select aria-label="${l('カテゴリ', 'Category', '카테고리')}">${options}</select>`;
}
function condition(g: Goal) {
  const n = g.target;
  switch (g.kind) {
    case 'each':
      return l(
        `全${n}種類を各${g.copies}枚以上揃える`,
        `Own ${g.copies}+ of every type (${n})`,
        `전체 ${n}종을 각각 ${g.copies}장 이상 보유`,
      );
    case 'sets':
      return l(`${n}種類を各8枚以上集める`, `Own 8+ copies of ${n} types`, `${n}종을 각각 8장 이상 보유`);
    case 'total':
      return l(`保有枚数が${n - 1}枚を超える`, `Own more than ${n - 1} cards`, `${n - 1}장 초과 보유`);
    case 'unique': {
      if (g.category === 'character')
        return l(
          n === 1 ? '新しいキャラクターを入手する' : `新しいキャラクターを${n}人入手する`,
          `Acquire ${n} new character${n > 1 ? 's' : ''}`,
          `새 캐릭터 ${n}명 획득`,
        );
      return l(
        `${categoryName(g.category)}を${n}種類集める`,
        `Collect ${n} different ${categoryName(g.category).toLowerCase()}`,
        `${categoryName(g.category)} ${n}종 수집`,
      );
    }
  }
}
export function achievementRows(goals: Archive['goals']) {
  if (!goals.length)
    return `<p class="archiveEmpty">${l('このカテゴリの実績は未定です。', 'No achievements in this category yet.', '이 카테고리의 업적은 아직 없습니다.')}</p>`;
  return [...goals]
    .sort((a, b) => Number(available(b)) - Number(available(a)))
    .map((g) => {
      const count = g.earned ? g.target : Math.min(g.target, g.current);
      return `<div class="archiveGoal" data-state="${g.claimed ? 'claimed' : g.earned ? 'ready' : 'open'}">
   <div class="goalSeal">${sigil(g.claimed ? 'check' : g.earned ? 'gift' : g.kind === 'total' ? 'deck' : g.kind === 'sets' ? 'cards' : 'star')}</div>
   <div class="goalText"><b>${condition(g)}</b><div><progress max="${g.target}" value="${count}"></progress><span>${count} / ${g.target}</span></div></div>
   ${wallet(achievementBlue, 'blue')}
   ${available(g) ? `<button class="lds-button" data-claim="${g.id}">${l('受け取る', 'Claim', '받기')}</button>` : `<span class="goalStatus">${g.claimed ? l('受取済み', 'Claimed', '수령 완료') : l('進行中', 'In progress', '진행 중')}</span>`}
  </div>`;
    })
    .join('');
}
export function drawItems(host: HTMLElement, category: ItemCategory, ids: string[]) {
  if (!ids.length) {
    host.innerHTML = `<p class="archiveEmpty">${l('まだ所持していません。', 'Nothing owned yet.', '아직 보유한 항목이 없습니다.')}</p>`;
    return;
  }
  for (const id of ids) {
    const item = cosmetic(id),
      free = Object.values(FREE_SLEEVES).find((x) => x.id === id);
    let name = '',
      src = '',
      note = l('所持中', 'Owned', '보유 중'),
      visual = '';
    const initial = l('初期所持', 'Standard', '기본 지급');
    if (id === 'default' && category === 'frame') {
      name = l('通常の白枠', 'Original frame', '기본 프레임');
      note = initial;
    } else if (id === 'default' && (category === 'stand' || category === 'graveyard')) {
      name = l('デフォルト', 'Default', '기본');
      note = initial;
      src = deckFurniturePreview(id);
    } else if (id.startsWith('pass:')) {
      const info = passItem(id.slice(5) as PassItem);
      name = info.name;
      visual = sigil(info.symbol);
      note = l('パスで獲得・装備準備中', 'Pass reward · equip later', '패스 보상 · 장착 준비 중');
    } else if (item || free) {
      const meta = (item ?? free)!;
      name = meta[getLang()];
      src = meta.url;
      if (free) note = initial;
      if (item?.kind === 'sleeve') note = l('所持中・装備休止中', 'Owned · equip suspended', '보유 중 · 장착 중지');
      if (item?.kind === 'furniture') {
        src = deckFurniturePreview(id);
        name = name.replace(/のデッキ置き場＆墓地| Deck Holder & Graveyard| 덱 받침 & 묘지/, '');
        note = l('墓地・スタンド共通', 'Stand & graveyard', '묘지 · 스탠드 공용');
      }
      if (item?.kind === 'frame') src = '';
    } else if (category === 'character') {
      const character = characterAppearance(id);
      name = character.name();
      src = character.portrait;
      note = initial;
    } else if (isProfileBackground(id)) {
      name = l(...backgroundNames[id]);
      note = initial;
      visual = `<i class="archiveSwatch" data-background="${id}"></i>`;
    } else if (category === 'emote') {
      name = emoteName(id);
      visual = `<span class="archivePhrase">${esc(name)}</span>`;
    } else continue;
    const tile = document.createElement('article');
    tile.className = 'archiveItem';
    tile.innerHTML = `<div class="itemVisual">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : visual}</div>${category === 'emote' ? '' : `<b>${esc(name)}</b>`}<small>${note}</small>`;
    if (category === 'frame') {
      const c = { ...STARTERS.STARTER_MANA, uid: 'archive-' + id };
      const btn = document.createElement('button');
      btn.className = 'deck-frame-preview';
      btn.ariaLabel = name;
      btn.append(cardEl(c, { fullArt: true, effect: 'default', frame: id }));
      btn.onclick = () => zoomCard(c, undefined, undefined, 'default', id);
      tile.querySelector('.itemVisual')!.append(btn);
    }
    host.append(tile);
  }
}
