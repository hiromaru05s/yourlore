import type { TierKey } from '../shared/rank';

// 晶刃 (D). The compact crop is centred on the visible blades of each tier.
// The same cuts are used for the static marks and the articulated result.
type Crystal = {
  // Outline, shade, metal, reflection, highlight, gem, core, deep facet.
  colors: [string, string, string, string, string, string, string, string];
  compactBox: string;
  blades: number;
  tip: [number, number];
  crown?: number;
};

const crystals: Record<TierKey, Crystal> = {
  iron: {
    colors: ['#192c46', '#364b65', '#657d99', '#acbfd1', '#eaf4ff', '#8badd6', '#416a9e', '#1d345d'],
    compactBox: '-60.5 -54 121 121',
    blades: 1,
    tip: [-49, -12],
  },
  bronze: {
    colors: ['#4b2130', '#7e3b2e', '#b95c39', '#f1a165', '#ffe4b6', '#ffb05d', '#e46526', '#852727'],
    compactBox: '-60.5 -54 121 121',
    blades: 1,
    tip: [-55, -22],
  },
  silver: {
    colors: ['#213859', '#46678d', '#91adcf', '#d3e7fa', '#f7feff', '#86ddff', '#3891dc', '#294988'],
    compactBox: '-64 -58 128 128',
    blades: 2,
    tip: [-60, -28],
  },
  gold: {
    colors: ['#603117', '#a45014', '#db8714', '#ffd058', '#fff3b3', '#ffe553', '#ff9f09', '#c4510e'],
    compactBox: '-69 -71 138 138',
    blades: 2,
    tip: [-65, -37],
    crown: 19.0,
  },
  platinum: {
    colors: ['#0a3b52', '#0f666f', '#18a69f', '#70e6d2', '#eafff7', '#46ffe1', '#01c2b2', '#066785'],
    compactBox: '-72 -75 144 144',
    blades: 3,
    tip: [-68, -42],
    crown: 20.6,
  },
  diamond: {
    colors: ['#102660', '#154797', '#236ad8', '#65cfff', '#e4fdff', '#46eeff', '#009fff', '#243ac0'],
    compactBox: '-74 -78 148 148',
    blades: 3,
    tip: [-70, -48],
    crown: 22.2,
  },
  master: {
    colors: ['#29164f', '#51288d', '#8750d6', '#c09afa', '#fbeaff', '#f295ff', '#b936f6', '#5219aa'],
    compactBox: '-78 -80 156 156',
    blades: 3,
    tip: [-74, -56],
    crown: 23.8,
  },
  gm: {
    colors: ['#53142b', '#8d3626', '#e58529', '#ffc453', '#fff0ad', '#ff7894', '#f60b43', '#93052f'],
    compactBox: '-79 -82 158 158',
    blades: 4,
    tip: [-75, -62],
    crown: 25.4,
  },
};

let sequence = 0;

/** Standalone, copyable SVG. Each occurrence owns its gradients, including repeated rows. */
export function menuRank(tier: string, compact = false): string {
  return crystalRank(tier, compact ? 'compact' : 'menu');
}

export function crystalRank(tier: string, mode: 'compact' | 'menu' | 'motion' | 'duel'): string {
  const compact = mode === 'compact' || mode === 'duel';
  const moving = mode === 'motion';
  const group = (name: string, art: string) =>
    moving && art ? `<g class="${name}">${art}</g>` : art;
  const key = Object.hasOwn(crystals, tier) ? (tier as TierKey) : 'iron';
  const { colors, compactBox, blades, tip, crown } = crystals[key];
  const [ink, shade, metal, reflection, highlight, gem, core, deep] = colors;
  const royal = key === 'master' || key === 'gm';
  const shadow =
    key === 'gm' ? '#510d2c' : royal ? '#281348' : key === 'gold' || key === 'bronze' ? '#411f20' : '#0a2041';
  const prefix = 'menu-crystal-' + ++sequence + '-';
  const gradient = (name: string, stops: string[], x1: number, y1: number, x2: number, y2: number) =>
    `<linearGradient id="${prefix}${name}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stops
      .map(
        (color, i) => `<stop offset="${Math.round((100 * i) / (stops.length - 1))}%" stop-color="${color}"/>`,
      )
      .join('')}</linearGradient>`;
  const definitions = [
    gradient('steel', [shade, metal, reflection, highlight, '#fff', reflection, metal], 0, 97, 36, 0),
    gradient('light', [metal, reflection, highlight, '#fff', reflection], 22, 105, 63, 3),
    gradient('dark', [metal, shade, ink, metal, reflection], 0, 95, 15, 0),
    gradient('gem', [deep, core, gem, '#fff'], 62, 95, 35, -6),
  ].join('');
  const steel = `url(#${prefix}steel)`;
  const light = `url(#${prefix}light)`;
  const dark = `url(#${prefix}dark)`;
  const jewel = `url(#${prefix}gem)`;
  const path = (d: string, fill: string, stroke = '', width = compact ? 3.7 : 1.5) =>
    `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"` : ''}/>`;
  const mirror = (left: string) => left + `<g transform="scale(-1 1)">${left}</g>`;
  const diamond = (y: number, w: number, h: number, fill: string, stroke = '') =>
    path(`M0 ${y - h} ${w} ${y} 0 ${y + h} ${-w} ${y}Z`, fill, stroke);

  let wing = '';
  // Paint the lowest blade first so the next bevel covers its root.
  for (let j = blades - 1; j >= 0; j--) {
    const x = tip[0] + j * j * 3,
      y = tip[1] + j * 26;
    const start = `M${x} ${y}`,
      ridge = `${-34 + j * 4} ${-14 + j * 19}`;
    const root = `-10 ${41 + j * 6}`,
      corner = `${x + 8} ${y + 26}`;
    let blade =
      path(`${start} ${ridge} ${root} ${corner}Z`, steel, ink, 1.15) +
      path(`${start} ${ridge} ${root}Z`, light) +
      path(`${start} ${corner} ${root}Z`, dark) +
      path(`M${corner} ${x + 14} ${y + 27} ${root}Z`, reflection);
    if (!compact) blade += path(`${start}L${root}`, 'none', highlight, 1.4);
    wing += group('rank-blade rank-blade-' + j, blade);
  }
  const mount = mirror(
    path('M-34 -14 -30 19 -1 56 -7 29Z', dark, ink) +
      path('M-34 -14 -21 15 -1 56 -30 19Z', steel) +
      path('M-34 -14 -24 16 -1 56 -21 15Z', highlight) +
      (crown
        ? path('M-34 -23 -22 -52 -6 -40 -13 -12Z', dark, ink) +
          path('M-34 -23 -22 -52 -20 -26 -13 -12Z', light)
        : ''),
  );
  const spurs =
    key === 'platinum' || royal
      ? mirror(
          path('M-34 -19 -43 -48 -22 -32 -14 5Z', light, ink, 1.1) + path('M-43 -48 -26 -28 -14 5Z', metal),
        )
      : '';
  const crest = crown ? diamond(-41, 13, crown, steel, ink) + diamond(-49, 4, 10, highlight) : '';
  const crystal =
    mirror(
      path('M0 -43 -29 -11 -23 14 0 44Z', jewel, ink) +
        path('M0 -43 -29 -11 -14 -7Z', highlight) +
        path('M-29 -11 -23 14 -14 -7Z', reflection) +
        path('M-23 14 0 44 -14 -7Z', deep) +
        path('M-14 -7 0 44 0 14Z', core),
    ) +
    path('M0 -43 29 -11 14 -7Z', gem) +
    path('M0 -43 14 -7 0 14Z', core) +
    `<path d="M14 -7 23 14 0 44Z" fill="${shadow}" opacity="0.6"/>`;
  const flash = path(
    key === 'silver' || key === 'diamond'
      ? 'M0 -31 6 -5 0 26 -6 -5Z'
      : 'M0 -26 4 -8 17 -4 4 0 0 29 -4 0 -17 -4 -4 -8Z',
    '#fff',
  );
  const glint = compact
    ? ''
    : '<g transform="translate(-18 -22) scale(0.6)"><path d="M0 -10Q.7 -.6 9 0Q.7 .6 0 10Q-.7 .6 -9 0Q-.7 -.6 0 -10Z" fill="#fff"/></g>';
  const pendant = royal ? diamond(47, 7, 14, steel, ink) + diamond(47, 3, 7, deep) : '';
  // Keep the highlight clipped to the cut stone. Its sweep follows the reveal clock.
  const shine = moving
    ? `<defs><clipPath id="${prefix}cut"><path d="M0 -43 29 -11 23 14 0 44 -23 14 -29 -11Z"/></clipPath></defs>
      <g clip-path="url(#${prefix}cut)"><g class="rank-reflection" opacity="0">
        <path fill="${highlight}" opacity=".52" d="M-37 48 3 -48 24 -48 -16 48Z"/>
        <path fill="white" d="M-12 48 28 -48 32 -48 -8 48Z"/>
      </g></g>`
    : '';
  const body =
    mirror(group('rank-wing', wing)) +
    group('rank-frame', mount + spurs) +
    group('rank-crown', crest) +
    group('rank-core', crystal + flash + shine + glint) +
    group('rank-base', pendant);
  return `<svg xmlns="http://www.w3.org/2000/svg" class="rank-emblem ${moving ? 'rank-crystal' : 'menu-rank'} rank-emblem-${key}" width="${compact ? 25 : 160}" height="${mode === 'duel' ? 25 : compact ? 30 : 144}" viewBox="${compact ? compactBox : '-80 -72 160 144'}" aria-hidden="true"><defs>${definitions}</defs>${group('rank-body', body)}</svg>`;
}
