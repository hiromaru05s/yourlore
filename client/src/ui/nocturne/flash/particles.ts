// A single arc of light on either side of the icon. Reuse the arcs on press.
const wing = `<path d="M-23 -34Q-49 -23 -51 -2Q-49 19 -23 30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M-51 -12Q-50 -3 -40 -2Q-50 -1 -51 8Q-52 -1 -62 -2Q-52 -3 -51 -12" fill="white"/>`;
const side = `<g class="catch"><g class="arc">${wing}</g></g>`;
export const light = `<svg class="sigil-light" viewBox="-50 -50 100 100" aria-hidden="true">
  ${side}<g transform="scale(-1 1)">${side}</g>
</svg>`;

// Each side tracks its own edge. Never stretch a star to the label width.
const cap = `<svg viewBox="-16 -45 52 90"><g transform="scale(.84 1) translate(51 2)">${wing}</g></svg>`;
export const rowLight = `<b class="orbit-light" aria-hidden="true"><b class="pulse">${cap}${cap}</b></b>`;

export function litIcon(svg: string) {
  // Keep the small utility stars out of the glyph's 48 x 48 design box.
  const left = `<g transform="translate(-24 0)">${wing}</g>`;
  const rays = `<g transform="translate(24 24) scale(.54)"><g class="orbit-light">
    <g class="pulse">${left}<g transform="scale(-1 1)">${left}</g></g>
  </g></g>`;
  return svg.replace('</svg>', rays + '</svg>');
}
