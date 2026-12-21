import type { TierKey } from '../shared/rank';

/** Static menu marks. The articulated duel and promotion artwork lives in rankEmblem.ts. */
type Crest = {
  // Light rim, lit face, shadow, ink, crystal.
  palette: [string, string, string, string, string];
  shield: string;
  // Left-side cuts, mirrored about the centre of the shard.
  feathers: string[];
  crown?: string;
};

const crests: Record<TierKey, Crest> = {
  iron: {
    palette: ['#e4ecf2', '#92a7b9', '#536c89', '#1d3857', '#cfebff'],
    shield: 'M60 24 87 37 84 69 60 92 36 69 33 37Z',
    feathers: ['M38 48 19 39 25 63 42 74Z'],
  },
  bronze: {
    palette: ['#fff0cf', '#e3985e', '#a85634', '#502c34', '#ffcc81'],
    shield: 'M60 20 90 37 84 74 60 94 36 74 30 37Z',
    feathers: ['M37 43 14 31 20 55 41 68Z', 'M37 69 21 62 29 78 52 88Z'],
  },
  silver: {
    palette: ['#ffffff', '#d7e8fa', '#7fa3c5', '#284571', '#74ddff'],
    shield: 'M60 15 89 42 82 72 60 97 38 72 31 42Z',
    feathers: ['M36 40 14 19 15 44 36 62Z', 'M35 65 12 51 22 73 47 85Z'],
  },
  gold: {
    palette: ['#ffffdd', '#ffd066', '#d18b1d', '#73411a', '#fff2a0'],
    shield: 'M60 20 92 40 82 75 60 96 38 75 28 40Z',
    feathers: ['M34 39 9 19 17 45 36 56Z', 'M35 59 8 44 18 64 42 75Z', 'M39 77 23 72 35 86 57 95Z'],
    crown: 'M42 30 39 14 52 21 60 8 68 21 81 14 78 30 60 38Z',
  },
  platinum: {
    palette: ['#f1fffc', '#89efdb', '#29a19e', '#104769', '#42f7d9'],
    shield: 'M60 12 76 30 93 38 80 79 60 98 40 79 27 38 44 30Z',
    feathers: ['M38 39 20 10 17 36 34 58Z', 'M31 57 5 30 13 61 40 76Z', 'M40 78 15 68 30 87 54 94Z'],
    crown: 'M41 27 60 3 79 27 60 18Z',
  },
  diamond: {
    palette: ['#f1ffff', '#75d7ff', '#2b76d7', '#102e70', '#02dafa'],
    shield: 'M60 9 93 48 60 101 27 48Z',
    feathers: ['M37 34 28 6 18 31 27 48Z', 'M29 53 5 24 12 56 41 78Z', 'M39 78 10 62 24 83 55 95Z'],
    crown: 'M45 20 60 2 75 20 60 29Z',
  },
  master: {
    palette: ['#fff2ff', '#cbafff', '#8353d1', '#302059', '#ea83ff'],
    shield: 'M60 17 73 27 91 34 85 73 60 100 35 73 29 34 47 27Z',
    feathers: ['M37 34 12 9 17 38 40 58Z', 'M33 56 3 30 13 59 42 77Z', 'M36 74 10 62 24 82 58 96Z'],
    crown: 'M36 30 30 7 51 21 60 2 69 21 90 7 84 30 60 38Z',
  },
  gm: {
    palette: ['#fff7d9', '#ffc65b', '#d07323', '#671f3a', '#ff4569'],
    shield: 'M60 9 76 25 93 33 86 72 60 101 34 72 27 33 44 25Z',
    feathers: [
      'M35 32 8 5 15 36 37 53Z',
      'M35 53 2 26 9 53 39 70Z',
      'M40 72 5 54 21 77 47 84Z',
      'M43 86 21 82 35 94 57 98Z',
    ],
    crown: 'M34 27 27 5 48 18 60 2 72 18 93 5 86 27 60 38Z',
  },
};

/** Self-contained SVG, including when copied from the catalog or repeated in a ranking. */
export function menuRank(tier: string, compact = false): string {
  const key = Object.hasOwn(crests, tier) ? (tier as TierKey) : 'iron';
  const {
    palette: [rim, face, shade, ink, crystal],
    shield,
    feathers,
    crown,
  } = crests[key];
  const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  const plate = (d: string) =>
    `<path d="${d}" fill="${face}" stroke="${ink}" stroke-width="${compact ? 3 : 2}" stroke-linejoin="round"/>`;
  const shrink = (scale: number, art: string) =>
    `<g transform="translate(60 55) scale(${scale}) translate(-60 -55)">${art}</g>`;
  const wing = feathers
    .map((d) => {
      const [a, b, c, e] = d.match(/\d+ \d+/g)!;
      return (
        plate(d) +
        path(`M${b} ${c} ${e}Z`, shade) +
        (compact ? '' : `<path d="M${b} ${a}" stroke="${rim}" stroke-width="1.6"/>`)
      );
    })
    .join('');
  const isRoyal = key === 'gm' || key === 'master';
  const gem = key === 'gm' ? '#bc1944' : key === 'master' ? '#8038c1' : shade;
  const accents = compact
    ? ''
    : `
    ${path('M60 34 44 53 57 50Z', '#ffffff88')}
    ${path('M60 34 76 53 65 48Z', '#ffffff3d')}
    ${path('M60 77 44 53 57 61Z', '#ffffff35')}
    ${path('M60 77 76 53 63 61Z', gem)}
    ${path('M60 35 64 50 60 69 56 50Z', ink)}
    ${isRoyal ? path('M28 7 44 24 49 33 36 27Z M92 7 76 24 71 33 84 27Z', rim) : ''}
  `;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="rank-emblem menu-rank rank-emblem-${key}" viewBox="0 0 120 106" width="120" height="106" aria-hidden="true">
    ${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>
    ${plate(shield)}
    ${shrink(0.94, path(shield, rim))}${shrink(0.83, path(shield, shade))}
    ${shrink(0.75, path(shield, ink))}
    ${path('M60 34 81 49 60 86 39 49Z', face)}
    ${crown ? plate(crown) + path('M60 8 65 20 60 26 55 20Z', isRoyal ? gem : rim) : ''}
    ${path('M60 25 83 53 60 86 37 53Z', ink)}
    ${path('M60 30 79 53 60 81 41 53Z', rim)}
    ${path('M60 34 76 53 60 77 44 53Z', crystal)}
    ${path('M60 34 76 53 60 77Z', gem)}
    ${path('M44 53 60 61 60 77Z', shade)}
    ${path('M76 53 60 61 60 77Z', ink)}
    ${accents}
    ${path('M60 40 63 52 60 63 57 52Z', '#fff')}
    ${isRoyal ? path('M60 83 66 89 60 100 54 89Z', crystal) : ''}
  </svg>`;
}
