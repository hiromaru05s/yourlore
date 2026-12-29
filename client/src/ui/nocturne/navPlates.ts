// Shared die for the two active plates. Interlocking bevels share vertices.
const svg = (cls: string, w: number, h: number, path: string) =>
  '<svg class="leaf-face ' +
  cls +
  '" aria-hidden="true" viewBox="0 0 ' +
  w +
  ' ' +
  h +
  '" preserveAspectRatio="none">' +
  path +
  '</svg>';
const p = (d: string, c: string, k = '') => '<path d="' + d + '" fill="' + c + '" class="' + k + '"/>';
const l = (d: string, c: string, w = 1, k = '') =>
  '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" class="' + k + '" fill="none"/>';
const deep = '#09152d',
  glass = '#3edcfc';
const marks = (x: number, y: number, n: number, dx: number, h: number, c: string) =>
  Array.from({ length: n }, (_, i) =>
    p('M' + (x + i * dx) + ' ' + y + 'h' + dx * 0.48 + 'l' + -h * 0.29 + ' ' + h + 'h-' + dx * 0.48 + 'Z', c, 'tick09'),
  ).join('');
const fourMarks = (x: number, y: number) => marks(x, y, 4, 3.65, 10.5, deep);
export const folioMarks =
  '<svg class="folio-ticks" aria-hidden="true" viewBox="0 0 15.75 10.5">' + fourMarks(3.045, 0) + '</svg>';
export const defs =
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
  Object.entries({
    white09: ['#ffffff', '#fbfdff', '#e8f4ff'],
    blue09: ['#caffff', '#4ee8ff', '#10aedf'],
    bed09: ['#203756', '#0c1d38', '#050f23'],
    stroke09: ['#d7f7ffbb', '#72b3e366', '#67caf755'],
  })
    .map(
      ([id, c]) =>
        '<linearGradient id="' +
        id +
        '" x1="0" y1="0" x2=".26" y2="1">' +
        c.map((s, i) => '<stop offset="' + [0, 0.59, 1][i] + '" stop-color="' + s + '"/>').join('') +
        '</linearGradient>',
    )
    .join('') +
  '</defs></svg>';
export function plate(cls: 'compact-face' | 'field' | 'dock', uid: string) {
  const mini = cls === 'compact-face',
    w = mini ? 78 : cls === 'dock' ? 218 : 340;
  const edge = w - 12,
    r = edge - 18;
  const shape = mini
    ? 'M10 9H76L69 56L56 69H2Z'
    : cls === 'dock'
      ? `M15 7H${edge}L${r} 70H2Z`
      : `M20 7H${edge}L${r} 70H${r - 21}L${r - 24} 67H70L67 70H2Z`;
  const mask = 'mask09' + uid;
  // Only the expanded mode plate has a recessed edge. The dock has one continuous bevel.
  const under = mini
    ? 'M2 69H56L69 56L76 9L70 58L57 71H2Z'
    : cls === 'dock'
      ? `M2 70H${r}L${r - 3} 73H1.4Z`
      : `M2 70H67L70 67H${r - 24}L${r - 21} 70H${r}L${r - 3} 73H${r - 21}L${r - 24} 70H70L67 73H1.14Z`;
  const finish = mini
    ? p('M10 9H14L6 69H2Z', 'url(#blue09)')
    : p(cls === 'dock' ? 'M15 7H31L11.7 23Z' : 'M20 7H36L15.43 23Z', 'url(#blue09)') +
      p(cls === 'dock' ? 'M15 7H28L14.2 11Z' : 'M20 7H33L18.86 11Z', '#b2fbff') +
      p('M' + (edge + 2) + ' 7l-18 63h7l11 -38Z', 'url(#blue09)', 'keel09') +
      p('M' + (edge + 2) + ' 7v25l-18 38Z', '#a5f7ff', 'keel09') +
      (cls === 'field' ? p('M' + (r - 22) + ' 66l-2 -1.5H76L74 66Z', '#abc7da') : '') +
      fourMarks(r - 19, 50);
  return svg(
    cls,
    w,
    78,
    '<defs><clipPath id="' +
      mask +
      '"><path d="' +
      shape +
      '"/></clipPath></defs>' +
      p(under, '#99c5db', 'base09') +
      p(shape, 'url(#white09)', 'paper09') +
      '<g clip-path="url(#' +
      mask +
      ')">' +
      p('M0 68L' + w + ' 54V78H0Z', '#dbe9f436') +
      '<g class="reflex09">' +
      p('M-110 80L-68 0H-28L-69 80Z', '#6bdfff65') +
      p('M-65 80L-24 0H-4L-45 80Z', 'white') +
      p('M-120 80L-78 0H-74L-116 80Z', '#6acfff77') +
      '</g></g>' +
      finish,
  );
}
export const dock = svg(
  'rail',
  600,
  78,
  p('M12 23L28 10H597L581 67H3Z', '#01091dd9') +
    p('M12 22L28 9H597L581 65H3Z', 'url(#bed09)') +
    p('M15 9H28L12 22Z', glass) +
    p('M7 46L450 9H597L4.5 58Z', '#93dbff08') +
    l('M13 22L28 10H595L580 64H4L8.6 42', 'url(#stroke09)') +
    p('M579 65L595 9H590L574 65Z', '#365273') +
    p('M582 64L597 10L596 33L587 64Z', 'url(#blue09)') +
    marks(561, 55, 3, 4, 6, '#91bdd290'),
);
export const sleeve = svg(
  'sleeve09',
  78,
  78,
  p('M8 11H72L66 57L55 68H3Z', 'url(#bed09)') +
    p('M8 11H72L6 28Z', '#5980a737') +
    l('M8 27L9 11H64M66 53V57L55 68H41', '#b5ebff73', 1.1),
);
