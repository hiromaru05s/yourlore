import { COLLECTIBLE_STARTERS, STARTER_SHOP_TARGET, type StarterCollection } from './collection';
import { COSMETICS, cosmetic, cosmeticAvailable } from './cosmetics';
import { EMOTE_IDS } from './emotes';
import { FREE_SLEEVE_IDS } from './freeSleeves';
import { starterBackgrounds } from './profileAppearance';
import { passRewards, type PassItem } from './seasonPass';
import { CARD_EFFECTS, isCardEffect } from './cardEffects';
import { deckCharacters, fieldIds, avatarFrames } from './deckLook';

export const categories = [
  'starter',
  'rare',
  'character',
  'avatarFrame',
  'background',
  'sleeve',
  'effect',
  'field',
  'stand',
  'graveyard',
  'emote',
] as const;
export type Category = (typeof categories)[number];
export type ItemCategory = Exclude<Category, 'starter' | 'rare'>;
export type Inventory = Record<ItemCategory, string[]> & {
  // Older clients read card edges here. Avatar frames never share these IDs.
  frame: string[];
};
export const achievementBlue = 100;
export interface Goal {
  id: string;
  category: Category;
  kind: 'each' | 'sets' | 'total' | 'unique';
  copies?: number;
  current: number;
  target: number;
}
export interface Archive {
  items: Inventory;
  goals: (Goal & { earned: boolean; claimed: boolean })[];
  granted: number;
}
const passCategory: Record<PassItem, ItemCategory> = {
  sleeve: 'sleeve',
  grave: 'graveyard',
  stand: 'stand',
  field: 'field',
  background: 'background',
  lumi: 'character',
  festivalLumi: 'character',
  rare: 'character',
};
// The level 50 receipt grants Lumi. The other deck characters are available immediately.
const initialCharacters: string[] = deckCharacters.filter((id) => id !== 'NPC_LUMI');
export function collectionItems(ids: string[], emotes: string[], pass: PassItem[]): Inventory {
  const items: Inventory = {
    character: [...initialCharacters],
    avatarFrame: avatarFrames.filter((id) => id === 'silver' || ids.includes(id)),
    effect: ['default'],
    frame: ['default'],
    sleeve: [...FREE_SLEEVE_IDS],
    graveyard: ['default'],
    field: [...fieldIds],
    stand: ['default'],
    emote: EMOTE_IDS.filter((id) => emotes.includes(id)),
    background: [...starterBackgrounds],
  };
  for (const id of new Set(ids)) {
    if (isCardEffect(id)) {
      items.effect.push(id);
      continue;
    }
    const item = cosmetic(id);
    if (!item) continue;
    if (item.kind === 'furniture') {
      // Legacy furniture owns both parts, with just one entitlement.
      items.stand.push(id);
      items.graveyard.push(id);
    } else if (item.kind === 'frame') {
      items.frame.push(id);
      items.effect.push(id);
    } else if (!items.sleeve.includes(id)) items.sleeve.push(id);
  }
  for (const id of new Set(pass)) items[passCategory[id]].push('pass:' + id);
  return items;
}

// Derive the catalog from the same sources as the bag. Retired sleeves remain
// visible to their owners without becoming new collection targets.
export function catalogItems(owned: Inventory): Inventory {
  return collectionItems(
    [...COSMETICS.filter(cosmeticAvailable).map((c) => c.id), ...CARD_EFFECTS.map((e) => e.id), ...owned.sleeve, ...avatarFrames],
    EMOTE_IDS,
    passRewards.flatMap((r) => (r && 'item' in r ? [r.item] : [])),
  );
}

export function starterGoals(ordinary: StarterCollection, animated: StarterCollection): Goal[] {
  return (['starter', 'rare'] as const).flatMap((category) => {
    const owned = category === 'starter' ? ordinary : animated;
    const counts = COLLECTIBLE_STARTERS.map((id) => owned[id] ?? 0);
    const complete = counts.filter((n) => n >= STARTER_SHOP_TARGET).length;
    const total = counts.reduce((a, b) => a + b, 0);
    return [
      ...Array.from({ length: 8 }, (_, i): Goal => ({
        id: category + '.each.' + (i + 1),
        kind: 'each',
        category,
        copies: i + 1,
        current: counts.filter((n) => n >= i + 1).length,
        target: counts.length,
      })),
      ...[1, 3, 5, 10].map((target): Goal => ({
        id: category + '.sets.' + target,
        kind: 'sets',
        category,
        current: complete,
        target,
      })),
      ...[10, 20, 30, 50, 100].map((n): Goal => ({
        id: category + '.total.' + n,
        kind: 'total',
        category,
        current: total,
        target: n + 1,
      })),
    ];
  });
}
export function itemGoals(items: Inventory): Goal[] {
  const thresholds = { character: [1, 2, 3, 4, 5], effect: [5, 10], emote: [3, 6, 10], background: [3, 6, 10] };
  return (Object.keys(thresholds) as (keyof typeof thresholds)[]).flatMap((category) => {
    const current = items[category].filter(
      (id) => id !== 'default' && !initialCharacters.includes(id) && !starterBackgrounds.some((bg) => bg === id),
    ).length;
    return thresholds[category].map((target): Goal => ({
      // Keep existing earned and paid records when the category changes.
      id: (category === 'effect' ? 'frame' : category) + '.unique.' + target,
      kind: 'unique',
      category,
      current,
      target,
    }));
  });
}
