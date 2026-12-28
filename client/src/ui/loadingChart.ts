import {dial, starPath} from './nocturne/dial';

/** Share the opening dial between the document and menu. Keep the duel artwork separate. */
const repeat = (n:number, fn:(index:number)=>string) => Array.from({length:n}, (_,i)=>fn(i)).join('');

function chart() {
  const spokes = repeat(120, i=>`<path transform="rotate(${3*i})" stroke-width="${i%5 ? .65 : 1.4}" d="M0 -184v${i%5 ? 5 : 12}"/>`)
  const points = repeat(8, i=>`<g transform="rotate(${45*i})">
    <path d="M0 -${i%2 ? 172 : 213}L-8 -146L0 -122L8 -146Z" fill="#fffefa"/>
    <path d="M0 -${i%2 ? 172 : 213}L8 -146L0 -122Z" fill="currentColor"/>
    <path d="M-12 -146L0 -160L12 -146L0 -132Z" fill="#fafcff"/>
    <path d="M-6 -146L0 -154L6 -146L0 -138Z" fill="#255695"/>
  </g>`)
  return `<svg viewBox="-230 -230 460 460" fill="none" stroke="currentColor" aria-hidden="true">
    <circle r="198" opacity=".4"/><circle r="193" stroke-width="4" opacity=".15"/>
    <circle r="193" pathLength="1" class="loading-arc" stroke-width="4" transform="rotate(-90)"/>
    <g opacity=".68">${spokes}<circle r="168"/><circle r="153" stroke-dasharray="1 4"/></g>
    <g class="loading-orbit">${repeat(4,i=>`<rect transform="rotate(${22.5*i})" x="-103" y="-103" width="206" height="206" opacity=".42"/>`)}</g>
    <circle r="146"/>${points}<circle r="110" stroke-width="1.5"/>
    <circle r="104" fill="#123766"/><circle r="98" stroke="#99cdf6" stroke-dasharray="1 4"/>
    <g class="loading-needle"><path d="M0 -204l8 11 -8 11 -8 -11Z" fill="white"/><path d="M0 -199l4 6 -4 6 -4 -6Z" fill="#1595cd"/></g>
  </svg>`
}

function stars() {
  const route = [[-8,290],[80,252],[123,148],[205,196],[295,143],[379,224],[411,354],[280,415],[242,529],[134,554]]
  const wing = `<polyline points="${route.map(p=>p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width=".8" opacity=".5"/>
    ${route.map(([x,y],i)=>`<g transform="translate(${x} ${y})">
      ${i%3===1?'<circle r="11" fill="none" stroke="currentColor" opacity=".42"/>':''}
      <path class="loading-pin" style="animation-delay:-${i*.85}s" d="M0 -9L2 -2L7 0L2 2L0 9L-2 2L-7 0L-2 -2Z" fill="currentColor"/></g>`).join('')}`
  return `<svg class="loading-star-map" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice">${wing}<g transform="translate(1280 720) rotate(180)">${wing}</g></svg>`
}

const gauge = `<div class="opening-gauge">
  <div><i data-gauge="right"></i></div><div><i data-gauge="left"></i></div>
  <i data-gauge="tip"><svg viewBox="0 0 40 40" fill="currentColor"><path d="${starPath}"/></svg></i>
</div>`;

const icon = '<img src="/art/brand/lore-icon-twin-moons.png" fetchpriority="high" alt="">';

const harbour = '<lore-west-bridge></lore-west-bridge>';
const locationTitle = `<div class="west-location">
  <div class="west-country"><svg viewBox="0 0 95 19" fill="currentColor"><path d="M0 9.5L58 8L64 9.5L58 11Z M65 9.5L71 5L77 9.5L71 14Z M86 0Q87 8 95 9.5Q87 10 86 19Q85 10 77 9.5Q85 8 86 0"/></svg>KINGDOM OF BIBLION</div>
  <div class="west-place"><span lang="ja">ビブリオンの西橋</span><span lang="en">West Bridge</span><span lang="ko">비블리온의 서쪽 다리</span></div>
</div>`;

export function loadingRitual(opening = true, rift = false): string {
  return `<div class="loading-ritual" aria-hidden="true">
    <div class="loading-lines">${rift ? '<canvas class="rift-pane"></canvas>' : opening ? harbour : stars()}</div>
    ${opening && !rift ? locationTitle : ''}
    <div class="loading-dial">${rift ? '' : opening ? dial(60) + gauge : chart()}${icon}</div>
    ${rift ? '<div class="rift-meter"><div><i data-gauge="line"></i></div></div>' : ''}
  </div>`;
}
