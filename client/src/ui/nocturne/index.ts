import { icon } from '../../../expedition/client/icons.mjs';
import './material.css';
export const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const emblems: Record<string, string> = {
  swords:
    'M4 2 11 5 29 25 25 29 5 10ZM5 3 26 25 8 8ZM19 32 31 19 34 18 33 22 22 34 18 35ZM27 30 30 27 38 35 35 38ZM35 2 29 4 22 12 26 17 34 10ZM10 24 14 19 18 23 14 28ZM3 35 9 29 12 32 5 39ZM7 20 20 33 19 36 4 22Z',
  wing: 'M2 8Q11 14 28 10L38 6Q26 11 21 21L7 16ZM8 20 20 23 17 27 12 25ZM15 29 24 20Q29 15 37 14L22 28 16 36Z',
  cup: 'M11 5H29L27 17Q25 23 21 24V29L28 33 30 36H10L12 33 19 29V24Q12 22 11 12ZM20 8 18 13 15 14 18 15 20 20 22 15 25 14 22 13ZM10 8H2Q2 21 14 22L12 19Q6 17 6 11H10ZM30 8H38Q38 21 26 22L28 19Q34 17 34 11H30Z',
  story:
    'M2 8Q9 6 18 13V34Q10 28 2 30ZM21 14Q27 9 37 9V30Q29 29 21 34ZM5 14V16L15 20V18ZM5 20V22L15 26V24ZM31 1Q19 0 16 8L20 11Z',
  collection: 'M12 4H33V32H12ZM22 8Q21 16 15 18Q21 20 22 28Q23 20 30 18Q23 16 22 8ZM9 8 5 9 4 36 27 36V34H9Z',
  home: 'M1 18 20 2 39 18 32 17 20 8 8 17ZM8 20 20 11 32 20V34H8ZM20 16 17 22 14 23 17 24 20 31 23 24 26 23 23 22Z',
  store:
    'M4 8H36L39 17Q35 24 29 17Q24 23 20 17Q16 23 11 17Q5 24 1 17ZM6 22H10V31H15V22H34V35H6ZM8 3H32V6H8ZM24 23 21 27 24 32 27 27Z',
  list: 'M16 3H24V12L20 16 16 12ZM13 6V13L20 20 27 13V6H34V36H6V6ZM11 22V24H29V22ZM11 28V30H24V28Z',
  gift: 'M3 13H37V20H22V13H18V20H3ZM6 22H18V36H6ZM22 22H34V36H22ZM20 11C0 17 4-5 16 4L20 9 24 4C36-5 40 17 20 11ZM16 9Q8 1 10 8ZM24 9 30 8Q32 1 24 9Z',
  star: 'M20 0Q22 18 40 20Q22 22 20 40Q18 22 0 20Q18 18 20 0Z',
};
export function sigil(k: string) {
  return emblems[k]
    ? `<svg viewBox="0 0 40 40" aria-hidden="true" class="glyph"><path fill-rule="evenodd" fill="currentColor" d="${emblems[k]}"/></svg>`
    : icon(k);
}
export const star = sigil('star');
const dialPaths = (
  n: number,
) => `<circle r="86" stroke-width=".7"/><circle r="76" stroke-opacity=".7"/><path d="M-88 0A88 88 0 0 1 0 -88M88 0A88 88 0 0 1 0 88" stroke-width="2"/>
${Array.from({ length: n }, (_, i) => `<path transform="rotate(${(360 * i) / n})" d="M0 -84v${i % 5 ? 3 : 7}"/>`).join('')}
${[0, 90, 180, 270].map((i) => `<g transform="rotate(${i})"><path fill="currentColor" stroke="none" d="M0-100Q2-87 9-85Q2-82 0-71Q-2-82-9-85Q-2-87 0-100"/><path d="M0-85 16-69 0-57 -16-69Z" stroke-opacity=".7"/></g>`).join('')}`;
export const dial = (
  n = 60,
) => `<svg class="dial" viewBox="-100 -100 200 200" aria-hidden="true" stroke="currentColor" fill="none">
${dialPaths(n)}</svg>`;

export function emblemFrame(mark = '', ticks = 60, extra = '') {
  return `<span class="emblem-frame ${esc(extra)}">${dial(ticks)}${mark}</span>`;
}

// Self-contained backdrop. The center illustration and its drop shadow belong to the caller.
export const dialSvg = (
  ticks = 60,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" width="512" height="512">
<defs><radialGradient id="lore-dial-halo"><stop stop-color="#388fee" stop-opacity=".4"/><stop offset="1" stop-color="#388fee" stop-opacity="0"/></radialGradient></defs>
<circle r="100" fill="url(#lore-dial-halo)"/>
<g opacity=".65" color="#a1eaff" fill="none" stroke="currentColor">${dialPaths(ticks)}</g></svg>`;
export const rule = `<i class="rule">${star}</i>`;
export function control(act: string, label: string, cls = '', body = esc(label), props = '') {
  return `<button type="button" class="${cls}" data-a="${esc(act)}" aria-label="${esc(label)}" ${props}>${body}</button>`;
}
export const command = (a: string, l: string, k = 'check', type = 'primary', extra = '') =>
  control(a, l, 'command ' + type, `<b>${sigil(k)}</b><span>${esc(l)}</span><i></i>`, extra);
export const utility = (a: string, l: string, k: string, dot = false) =>
  control(a, l, 'utility' + (dot ? ' ping' : ''), sigil(k) + `<span>${l}</span>`, `title="${l}"`);
export function pair(
  yes: string,
  act: string,
  no = '戻る',
  danger = false,
  cancelTone: 'ghost' | 'decline' = 'ghost',
) {
  return `<footer class="pair">${command('close', no, 'close', cancelTone, 'autofocus')}${command(act, yes, 'check', danger ? 'danger' : 'primary')}</footer>`;
}
export const progress = (v: number, max: number, label: string) =>
  `<span class="meter" role="progressbar" aria-label="${esc(label)}" aria-valuemax="${max}" aria-valuenow="${v}"><i style="width:${Math.min(100, (100 * v) / Math.max(max, 1))}%"></i></span>`;
export const tabs = (key: string, names: string[], active: number) =>
  `<div class="segments">${names.map((x, i) => control(key + ':' + i, x, '', x, `aria-pressed="${i === active}"`)).join('')}</div>`;
export const shard = (v: number, amber = false) =>
  `<span class="shard"><img alt="${amber ? 'オレンジ' : 'ブルー'}シャード" src="/art/lounge/icons/shard-${amber ? 'orange' : 'blue'}.svg">${v.toLocaleString('ja')}</span>`;
export const face = (img: string) => `<span class="face"><img src="${img}" alt=""></span>`;
export const notice = (title: string, body: string, actions: string, mark = '') =>
  `<section class="window">${mark ? `<div class="medal">${dial()}${mark}</div>` : ''}<h2 id="question">${esc(title)}</h2>${rule}${body}${actions}</section>`;
