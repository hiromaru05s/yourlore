// CSS-free so the startup document can inline the same artwork as HOME.
export const starPath = 'M20 0Q22 18 40 20Q22 22 20 40Q18 22 0 20Q18 18 20 0Z';
export const dialPaths = (
  n: number,
) => `<circle r="86" stroke-width=".7"/><circle r="76" stroke-opacity=".7"/><path d="M-88 0A88 88 0 0 1 0 -88M88 0A88 88 0 0 1 0 88" stroke-width="2"/>
${Array.from({ length: n }, (_, i) => `<path transform="rotate(${(360 * i) / n})" d="M0 -84v${i % 5 ? 3 : 7}"/>`).join('')}
${[0, 90, 180, 270].map((i) => `<g transform="rotate(${i})"><path fill="currentColor" stroke="none" d="M0-100Q2-87 9-85Q2-82 0-71Q-2-82-9-85Q-2-87 0-100"/><path d="M0-85 16-69 0-57 -16-69Z" stroke-opacity=".7"/></g>`).join('')}`;
export const dial = (
  n = 60,
) => `<svg class="dial" viewBox="-100 -100 200 200" aria-hidden="true" stroke="currentColor" fill="none">
${dialPaths(n)}</svg>`;
