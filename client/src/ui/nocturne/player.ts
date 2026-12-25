import { control, dial, esc, star } from './index';
import { EXP_PER_LEVEL, MAX_LEVEL } from '../../shared/progression';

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
  | { self: true; level: number; progress: number }
  | { self?: false; state: number; index: number; contact?: string }
);

// The portrait, name and status use the same layout on both sides of HOME.
export function playerBadge(player: Player, style: Layout) {
  const state = player.self ? 0 : player.state;
  const label = presenceLabels()[state];
  const name = esc(player.name);
  let detail = `<small class="player-presence">${label}</small>`;
  let text = player.name + '　' + label;
  if (player.self) {
    const max = player.level >= MAX_LEVEL;
    const amount = max ? EXP_PER_LEVEL : Math.min(EXP_PER_LEVEL, Math.max(0, player.progress));
    const left = EXP_PER_LEVEL - amount;
    const remaining = max ? 'MAX' : lang(`次のレベルまであと${left}`, `${left} to next level`, `다음 레벨까지 ${left}`);
    text = `${player.name}　Lv. ${player.level}　${remaining}`;
    detail = `<span class="player-exp">
      <small class="player-level">Lv. <b>${player.level}</b>${max ? ' MAX' : ''}</small>
      <i style="--experience:${(100 * amount) / EXP_PER_LEVEL}%">${amount ? star : ''}</i>
    </span>`;
  }
  return control(
    player.self ? 'profile' : 'buddy:' + player.index,
    player.self ? lang('プロフィール', 'Profile', '프로필') : player.name,
    'player-badge ' + (player.self ? 'is-me' : 'crest-person'),
    `<i class="player-face">${style === 'b' ? dial(24) : ''}<img alt="" src="${esc(player.icon)}"></i>
    <span class="player-info"><span class="player-label"><strong>${name}</strong></span>${detail}</span>`,
    `${!player.self && player.contact ? 'data-contact="' + esc(player.contact) + '"' : ''} data-look="${style}" data-status="${state}" title="${esc(text)}" aria-description="${esc(player.self ? text : label)}"`,
  );
}
