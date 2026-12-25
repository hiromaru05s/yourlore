import {dial, dialPaths} from './dial';
import { sigil } from './sigil';
import './material.css';
export {dial};
export const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export { sigil };
export const star = sigil('star');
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
