import { icon } from '../../../expedition/client/icons.mjs';
import { control as b, esc } from './control';
import './utilityHorizon.css';
const crests = {
  system: `<g fill-rule="evenodd"><path d="M13 3H40V34H14Q10 34 10 37.5T14 41H27V45H13Q6 45 6 38V10Q6 3 13 3ZM12 7V30H15V7ZM27.5 7Q29 16.5 37.4 18.2Q29 20 27.5 30Q26 20 17.6 18.2Q26 16.5 27.5 7Z"/><path d="M30 36.5H38V47L34 44L30 47Z"/></g>`,
  settings: `<g fill-rule="evenodd"><path d="M17.27 7.74 19.52 6.96 20.52 1.5 27.48 1.5 28.48 6.96 30.74 7.74 32.88 8.78 37.45 5.63 42.37 10.55 39.22 15.12 40.26 17.27 41.04 19.52 46.5 20.52 46.5 27.48 41.04 28.48 40.26 30.74 39.22 32.88 42.37 37.45 37.45 42.37 32.88 39.22 30.73 40.26 28.48 41.04 27.48 46.5 20.52 46.5 19.52 41.04 17.26 40.26 15.12 39.22 10.55 42.37 5.63 37.45 8.78 32.88 7.74 30.73 6.96 28.48 1.5 27.48 1.5 20.52 6.96 19.52 7.74 17.26 8.78 15.12 5.63 10.55 10.55 5.63 15.12 8.78ZM24 14.3a9.7 9.7 0 1 1 0 19.4a9.7 9.7 0 1 1 0 -19.4Z"/></g>`,
  quests: `<path d="M7 10q-4 0-4 5v6h5v18c0 3 3 5 6 5h22c-3-2-4-4-4-8V23l-5 5v7H13V15q0-3-2-5zM15 10h18l-5 5H16zm1 10h8l-3 3h-5zM10 37h19q0 4 2 5H15q-4 0-5-5Z" fill-rule="evenodd"/><path d="M18 34c6-14 11-20 17-25l10-5-3 10-6 2 5 1-4 5-6 1 3 1-9 4 11-15z"/><path d="m4 33 3-4 3 4-3 4zM38 28l2 5 5 2-5 1-2 6-1-6-5-1 5-2z"/>`,
  achievements: '<path fill-rule="evenodd" d="M10 17a14 14 0 1 0 28 0 14 14 0 1 0-28 0ZM24 6Q25 15 34 17Q25 19 24 28Q23 19 14 17Q23 15 24 6Z"/><path d="M12 28Q16 32 23 33L17 46L13 39L5 40ZM36 28Q32 32 25 33L31 46L35 39L43 40Z"/>',
  pass: `<path d="M23 43Q16 37 3 37L1 18l4 1 2 15q8 0 16 6zm2 0q7-6 20-6l2-19-4 1-2 15q-8 0-16 6zM7 14q9 1 15 7v16q-5-5-13-5zm34 0q-9 1-15 7v16q5-5 13-5z"/><path d="M24 1q1 9 9 10-7 0-9 9-2-9-9-9 8-1 9-10M12 5l1 3 3 1-3 1-1 3-1-3-3-1 3-1zm23 2 1-4 1 4 4 1-4 1-1 4-1-4-4-1z"/>`,
};
export const crest = (key: keyof typeof crests | 'mail') =>
  key === 'mail' ? icon(key) : `<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">${crests[key]}</svg>`;
export const utility = (a: 'system' | 'settings', l: string) =>
  b(a, l, 'utility', crest(a) + `<span aria-hidden="true">${esc(l)}</span>`);
export const shortcut = (a: 'pass' | 'quests' | 'achievements' | 'mail', l: string, notify: boolean) =>
  b(
    a,
    l,
    'rune-link',
    `<i>${crest(a)}${notify ? '<b></b>' : ''}</i><span>${l}</span>`,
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
