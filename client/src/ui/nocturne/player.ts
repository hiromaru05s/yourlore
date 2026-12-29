import { control, dial, esc } from './index';

export const layouts = ['a', 'b', 'c'] as const;
export type Layout = (typeof layouts)[number];
export const lang = (ja: string, en: string, ko: string) =>
  document.documentElement.lang === 'ja' ? ja : document.documentElement.lang === 'ko' ? ko : en;
export const presenceLabels = () => [
  lang('オンライン', 'Online', '온라인'),
  lang('対戦中', 'Playing', '대전 중'),
  lang('オフライン', 'Offline', '오프라인'),
];
type Player = { name: string; icon: string } & (
  | { self: true }
  | { self?: false; state: number; index: number; contact?: string }
);

// The portrait, name and status use the same layout on both sides of HOME.
export function playerBadge(player: Player, style: Layout) {
  const state = player.self ? 0 : player.state;
  const label = presenceLabels()[state];
  const name = esc(player.name);
  const detail = player.self ? '' : `<small class="player-presence">${label}</small>`;
  const text = player.self ? player.name : player.name + '　' + label;
  return control(
    player.self ? 'profile' : 'buddy:' + player.index,
    player.self ? lang('プロフィール', 'Profile', '프로필') : player.name,
    'player-badge ' + (player.self ? 'is-me' : 'crest-person'),
    `<i class="player-face">${style === 'b' ? dial(24) : ''}<img alt="" src="${esc(player.icon)}"></i>
    <span class="player-info"><span class="player-label"><strong>${name}</strong></span>${detail}</span>`,
    `${!player.self && player.contact ? 'data-contact="' + esc(player.contact) + '"' : ''} data-look="${style}" data-status="${state}" title="${esc(text)}" aria-description="${esc(player.self ? text : label)}"`,
  );
}
