import {frameReward} from '../shared/avatarFrames';
import {framedPortrait,frameSource} from './avatarFrameArt';
import { esc, getLang } from '../i18n';
import {
  achievementBlue,
  categories,
  type Inventory,
  type Archive,
  type Category,
  type Goal,
  type ItemCategory,
} from '../shared/collectionAchievements';
import { collectionProgress, type CollectionState } from '../shared/collection';
import { cosmetic } from '../shared/cosmetics';
import { FREE_SLEEVES } from '../shared/freeSleeves';
import { backgroundNames, isProfileBackground } from '../shared/profileAppearance';
import { STARTERS } from '../shared/cards';
import type { PassItem } from '../shared/seasonPass';
import { BOT_NPCS } from '../shared/botNpcs';
import { CARD_EFFECTS } from '../shared/cardEffects';
import { pieceArt, portraits } from './deckLookArt';
import { fieldSkins } from './glassBoard/skin';
import { cardEl } from './cardView';
import { zoomCard } from './cardInspection';

import { wallet } from './designSystem';
import { label as emoteName } from './emoteMenu';
import { special as passItem } from './marketPass';
import { sigil } from './nocturne/sigil';
import { loungeText as l } from './loungeText';

const names: Record<Category, [string, string, string]> = {
  starter: ['スターター', 'Starters', '스타터'],
  rare: ['レアスターター', 'Rare starters', '레어 스타터'],
  character: ['キャラクター', 'Characters', '캐릭터'],
  avatarFrame: ['フレーム', 'Frames', '프레임'],
  effect: ['エフェクト', 'Effects', '이펙트'],
  sleeve: ['スリーブ', 'Sleeves', '슬리브'],
  graveyard: ['墓地', 'Graveyards', '묘지'],
  field: ['フィールド', 'Fields', '필드'],
  stand: ['スタンド', 'Stands', '스탠드'],
  emote: ['エモート', 'Emotes', '이모트'],
  background: ['背景', 'Backgrounds', '배경'],
};
export const marks: Record<Category, string> = {
  starter: 'cards',
  rare: 'collection',
  character: 'friends',
  avatarFrame: 'full',
  effect: 'relic',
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
export function categoryList(state: CollectionState, selected: Category, catalog?: Inventory) {
  const items = state.archive!.items;
  const goalsMode = !catalog;
  const rows = categories
    .filter((c) => !goalsMode || state.archive!.goals.some((g) => g.category === c))
    .map((c) => {
      const goals = state.archive?.goals.filter((g) => g.category === c) ?? [];
      const count = isStarter(c)
        ? collectionProgress((c === 'rare' ? state.animated : state.starterCards) ?? {}).discovered
        : items[c].length + ' / ' + (catalog?.[c].length ?? 0);
      const ready = goalsMode ? goals.filter(available).length : 0;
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
export function condition(g: Goal) {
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
export function drawItems(host: HTMLElement, category: ItemCategory, ids: string[], owned: string[] = ids) {
  if (!ids.length) {
    host.innerHTML = `<p class="archiveEmpty">${l('まだ所持していません。', 'Nothing owned yet.', '아직 보유한 항목이 없습니다.')}</p>`;
    return;
  }
  const initial = l('初期所持', 'Standard', '기본 지급');
  for (const id of ids) {
    const item = cosmetic(id);
    const free = Object.values(FREE_SLEEVES).find((x) => x.id === id);
    const has = owned.includes(id);
    const effect = CARD_EFFECTS.find((e) => e.id === id);
    const tile = document.createElement('article');
    tile.className = 'archiveItem';
    tile.dataset.kind = category;
    tile.dataset.item = id;
    tile.dataset.empty = String(!has);
    let name = '',
      src = '',
      visual = '',
      note = l('所持中', 'Owned', '보유 중');
    if (id.startsWith('pass:') && id !== 'pass:lumi') {
      const info = passItem(id.slice(5) as PassItem);
      name = info.name;
      visual = sigil(info.symbol);
      note = l('パスで獲得・装備準備中', 'Pass reward · equip later', '패스 보상 · 장착 준비 중');
    } else if (category === 'character') {
      const key = id === 'pass:lumi' ? 'NPC_LUMI' : id;
      src = portraits[key];
      name = BOT_NPCS.find((n) => n.avatar === key)?.name[getLang()] ?? l('シーカー', 'Seeker', '시커');
      note = id === 'pass:lumi' ? l('パスで獲得', 'Pass reward', '패스 보상') : initial;
    } else if (category === 'avatarFrame') {
      const f = frameReward(id);
      name = f?.[getLang()] ?? l('白銀の八角', 'Silver octagon', '백은 팔각');
      const face = `<img src="${portraits.SEEKER_HOODED}" loading="lazy" alt="">`;
      visual = f ? framedPortrait(f, `<span class="plate">${face}</span>`, true) : `<span class="archiveOctagon">${face}</span>`;
      note = f ? frameSource(f.pool) : initial;
    } else if (category === 'effect') {
      name = (effect ?? item)?.[getLang()] ?? l('通常の白枠', 'Original frame', '기본 흰색');
      note =
        id === 'default'
          ? initial
          : effect
            ? l('カード表面', 'Card surface', '카드 표면')
            : l('カード枠', 'Card edge', '카드 테두리');
    } else if (category === 'stand' || category === 'graveyard') {
      src = pieceArt(category, id);
      name = item
        ? item[getLang()].replace(/のデッキ置き場＆墓地| Deck Holder & Graveyard| 덱 받침 & 묘지/, '')
        : l('デフォルト', 'Default', '기본');
      note = item ? l('墓地・スタンド共通', 'Stand & graveyard', '묘지 · 스탠드 공용') : initial;
    } else if (category === 'field' && (id === 'ivory' || id === 'onyx')) {
      name = id === 'ivory' ? l('アイボリー', 'Ivory', '아이보리') : l('オニキス', 'Onyx', '오닉스');
      visual = `<span class="archiveField" style="background-image:url('/art/battlefields/glass03/night.webp')"><img src="${fieldSkins[id].src}" loading="lazy" alt=""></span>`;
      note = initial;
    } else if (category === 'sleeve' && (item || free)) {
      const meta = (item ?? free)!;
      name = meta[getLang()];
      src = meta.url;
      note = free ? initial : l('所持中・装備休止中', 'Owned · equip suspended', '보유 중 · 장착 중지');
    } else if (isProfileBackground(id)) {
      name = l(...backgroundNames[id]);
      note = initial;
      visual = `<i class="archiveSwatch" data-background="${id}"></i>`;
    } else if (category === 'emote') {
      name = emoteName(id);
      visual = `<span class="archivePhrase">${esc(name)}</span>`;
    } else continue;
    if (!has) note = l('未所持', 'Missing', '미보유');
    tile.innerHTML = `<div class="itemVisual">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : visual}</div>${category === 'emote' ? '' : `<b>${esc(name)}</b>`}<small>${note}</small>`;
    if (category === 'effect') {
      const c = { ...STARTERS.STARTER_CHEST, uid: 'archive-' + id };
      const finish = effect?.id ?? 'default',
        frame = effect ? 'default' : id;
      const btn = document.createElement('button');
      btn.className = 'deck-frame-preview';
      btn.ariaLabel = name;
      btn.append(cardEl(c, { fullArt: true, effect: finish, frame }));
      btn.onclick = () => zoomCard(c, undefined, undefined, finish, frame);
      tile.querySelector('.itemVisual')!.append(btn);
    }
    host.append(tile);
  }
}
