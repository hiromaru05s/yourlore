// A single arc of light on either side of the icon. Reuse the arcs on press.
const wing = `<path d="M-23 -34Q-49 -23 -51 -2Q-49 19 -23 30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M-51 -12Q-50 -3 -40 -2Q-50 -1 -51 8Q-52 -1 -62 -2Q-52 -3 -51 -12" fill="white"/>`;
const side = `<g class="catch"><g class="arc">${wing}</g></g>`;
export const light = `<svg class="sigil-light" viewBox="-50 -50 100 100" aria-hidden="true">
  ${side}<g transform="scale(-1 1)">${side}</g>
</svg>`;

// Both sizes share the exact two open wings used by the four seals.
// Place them in glyph coordinates so folding the label cannot move the focus.
export function litIcon(svg: string, utility = false) {
  const placement = utility ? 'translate(24 24) scale(.62)' : 'translate(20 20) scale(.55)';
  const rays = `<g transform="${placement}"><g class="orbit-light">
    <g class="pulse">${wing}<g transform="scale(-1 1)">${wing}</g></g>
  </g></g>`;
  return svg.replace('</svg>', rays + '</svg>');
}
