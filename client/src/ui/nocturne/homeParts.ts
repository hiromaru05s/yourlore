import { control as b, sigil as g } from './index';
const crests = {
  quests: `<path d="M7 10q-4 0-4 5v6h5v18c0 3 3 5 6 5h22c-3-2-4-4-4-8V23l-5 5v7H13V15q0-3-2-5zM15 10h18l-5 5H16zm1 10h8l-3 3h-5zM10 37h19q0 4 2 5H15q-4 0-5-5Z" fill-rule="evenodd"/><path d="M18 34c6-14 11-20 17-25l10-5-3 10-6 2 5 1-4 5-6 1 3 1-9 4 11-15z"/><path d="m4 33 3-4 3 4-3 4zM38 28l2 5 5 2-5 1-2 6-1-6-5-1 5-2z"/>`,
  pass: `<path d="M23 43Q16 37 3 37L1 18l4 1 2 15q8 0 16 6zm2 0q7-6 20-6l2-19-4 1-2 15q-8 0-16 6zM7 14q9 1 15 7v16q-5-5-13-5zm34 0q-9 1-15 7v16q5-5 13-5z"/><path d="M24 1q1 9 9 10-7 0-9 9-2-9-9-9 8-1 9-10M12 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1zm23 2 1-4 1 4 4 1-4 1-1 4-1-4-4-1z"/>`,
};
const crest = (key: keyof typeof crests) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">${crests[key]}</svg>`;
export const shortcut = (a: 'pass' | 'quests' | 'mail', l: string, _k: string, notify: boolean) =>
  b(
    a,
    l,
    'rune-link',
    `<i>${a === 'mail' ? g('mail') : crest(a)}${notify ? '<b></b>' : ''}</i><span>${l}</span>`,
  );
export const tierText = {
  gm: 'グランドマスター',
  master: 'マスター',
  diamond: 'ダイヤモンド',
  platinum: 'プラチナ',
  gold: 'ゴールド',
  silver: 'シルバー',
  bronze: 'ブロンズ',
  iron: 'アイアン',
};
