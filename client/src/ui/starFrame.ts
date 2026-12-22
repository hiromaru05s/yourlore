// The silver edge and the button's hit area share a single slanted contour.
export function starFrame(width:number, height:number, slant:number, outline:number[][],
  inner:string, corners:string) {
  const shape = 'polygon(' + outline.map(([x,y]) =>
    ((x + slant * (1 - y / height)) / width * 100) + '% ' + (y / height * 100) + '%'
  ).join(',') + ')';
  const frame = `
    <svg class="card-hub-frame" aria-hidden="true" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" fill="none">
      <g transform="matrix(1 0 ${-slant/height} 1 ${slant} 0)" stroke="currentColor">
        <polygon class="card-hub-edge" points="${outline.join(' ')}"/>
        <path d="${inner}" opacity=".9"/>
        <path d="${corners}" fill="currentColor" stroke="none"/>
      </g>
    </svg>
    <svg class="card-hub-star" aria-hidden="true" viewBox="-18 -18 36 36">
    <path d="M-17 0L0 -17L17 0L0 17Z" fill="var(--lore-action)" stroke="currentColor" stroke-width="1.6"/>
    <path d="M0 -11Q2 -2 11 0Q2 2 0 11Q-2 2 -11 0Q-2 -2 0 -11Z" fill="currentColor"/>
  </svg>`;
  return {shape,frame};
}

export const starArrow = `<svg class="card-hub-arrow" aria-hidden="true" viewBox="0 0 32 24" fill="none">
          <path d="M1 12H30M21 3L30 12L21 21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
