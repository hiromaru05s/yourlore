export function renderQuality() {
  try {
    const value = localStorage.getItem('lore-render-quality');
    if (value === 'economy' || value === 'ultra') return value;
  } catch {
    /* keep the original 6 MP budget */
  }
  return 'balanced';
}
export function setRenderQuality(value: string) {
  try {
    localStorage.setItem('lore-render-quality', value === 'economy' || value === 'ultra' ? value : 'balanced');
  } catch {}
}

// Raster budgets only affect the board and its moving overlay. Preserve layout coordinates.
function ratio(width: number, height: number, dpr: number, moving: boolean) {
  const quality = renderQuality();
  const budget = quality === 'economy' ? 2600000 : quality === 'ultra' ? 3840 * 2160 : moving ? 4200000 : 6000000;
  return Math.min(dpr, quality === 'economy' ? 1.5 : 2, Math.sqrt(budget / Math.max(1, width * height)));
}
export function boardPixelRatio(width: number, height: number, dpr = devicePixelRatio || 1) {
  return ratio(width, height, dpr, false);
}
export function flightPixelRatio(dpr = devicePixelRatio || 1) {
  return ratio(innerWidth, innerHeight, dpr, true);
}
