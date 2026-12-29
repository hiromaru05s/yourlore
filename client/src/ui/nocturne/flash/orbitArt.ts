import type { Category } from '../../../shared/collectionAchievements';
import type { DailyQuest } from '../../../shared/progression';
import { loungeText as L } from '../../loungeText';

export function questTag(kind: DailyQuest['kind']) {
  const labels: Record<DailyQuest['kind'], string> = {
    starterWin: L('スターター', 'Starter', '스타터'),
    shield: L('防御', 'Guard', '방어'),
    heal: L('回復', 'Healing', '회복'),
    damage: L('攻撃', 'Attack', '공격'),
    buySpell: L('マーケット', 'Market', '마켓'),
    buyMonster: L('マーケット', 'Market', '마켓'),
    decay: L('腐敗', 'Decay', '부패'),
    rift: L('リフト', 'Rift', '리프트'),
    draw: L('ドロー', 'Draw', '드로우'),
    counter: L('反撃', 'Counter', '반격'),
    playSpell: L('魔法', 'Spell', '마법'),
    playExpensive: L('コスト', 'Cost', '비용'),
    playCard: L('カード', 'Card', '카드'),
  };
  return labels[kind];
}

const motifs: Record<Category, string> = {
  starter: 'M-7-14H11V11H-7ZM-11-9L-16-8L-10 15L4 13M2-10L6-2L2 6L-2-2Z',
  character: 'M0-15Q-10-15-6-5L0 2L6-5Q10-15 0-15ZM-6 1L-15 7L0 15L15 7L6 1L0 9Z',
  sleeve: 'M-10-14H10V14H-10ZM-9 2L0-10L9 2L0 10ZM0-3V5',
  avatarFrame: 'M0-17L14-7V8L0 17L-14 8V-7ZM0-9L7 0L0 9L-7 0Z',
  background: 'M-17 8L-7-6L-2 2L5-10L17 8ZM-6 13H8M-12-12H-4',
  rare: 'M0-16L5-5L16-4L8 4L10 15L0 9L-10 15L-8 4L-16-4L-5-5Z',
  effect: 'M0-17L4-4L16 0L4 4L0 17L-4 4L-16 0L-4-4ZM-13-12L-8-7M13 12L8 7',
  field: 'M0-13L17-4L0 5L-17-4ZM-16 2L0 11L16 2M-8 12L0 17L8 12',
  emote: 'M-14-10H14V8H3L-5 15V8H-14ZM-7-5V0M7-5V0M-3 3H3',
  stand: 'M-16 8L0 2L16 8L0 14ZM0 2V-12M-9-5L0-14L9-5L0 3Z',
  graveyard: 'M-12 12V-4A12 12 0 0 1 12-4V12M-16 12H16M-6-3H6M0-9V5',
};
export function medal(category: Category, i: number, taken: boolean, ready: boolean) {
  const k = 'orbit-silver-' + i,
    s = taken ? '#718392' : ready ? '#08bde7' : '#285587';
  return (
    '<svg class="crest" viewBox="-44 -42 88 84" aria-hidden="true"><defs><linearGradient id="' +
    k +
    '" x1=".25" x2=".65" y2="1"><stop stop-color="#fcffff"/><stop offset=".36" stop-color="#bce9ff"/><stop offset=".54" stop-color="#659cc3"/><stop offset=".72" stop-color="#fff"/><stop offset="1" stop-color="#67c5e8"/></linearGradient></defs><g fill="url(#' +
    k +
    ')" stroke="#143358" stroke-width="1.35"><path d="M-18 17L-32 32L-21 31L-18 39L0 22L18 39L21 31L32 32L18 17Z" fill="' +
    s +
    '"/><path d="M-18-13L-42-19L-37-9L-27-4L-37-5L-32 4L-21 8L-31 8L-25 16L0 27L25 16L31 8L21 8L32 4L37-5L27-4L37-9L42-19L18-13Z"/><path d="M0-33L25-18L24 11L0 33L-24 11L-25-18Z"/><path d="M0-28L21-15L20 10L0 27L-20 10L-21-15Z" fill="#0c2244"/><path d="M-19 9L0 25L19 9L0 12Z" fill="' +
    s +
    '" stroke="none"/><path d="M0-39L6-31L0-23L-6-31Z" fill="#83faff"/></g><path d="' +
    motifs[category] +
    '" fill="none" stroke="#efffff" stroke-width="2.6" stroke-linejoin="round"/></svg>'
  );
}
