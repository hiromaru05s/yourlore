// Interleaved folds of light. Cache the filaments, then move their plane
// independently of the far nebula and near dust.
export function veilTexture() {
  const tile = document.createElement('canvas');
  tile.width = 2048;
  tile.height = 1024;
  const c = tile.getContext('2d')!;
  c.translate(1024, 512);
  c.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, side);
    const tint = c.createLinearGradient(-980, 0, 980, 0);
    tint.addColorStop(0, '#12046400');
    tint.addColorStop(0.28, '#6947d4');
    tint.addColorStop(0.52, '#298adc');
    tint.addColorStop(0.65, side > 0 ? '#48fff4' : '#66caff');
    tint.addColorStop(0.87, '#2275ca');
    tint.addColorStop(1, '#0a135100');
    c.strokeStyle = tint;
    for (let i = 0; i < 380; i++) {
      const t = i / 380,
        n = Math.sin(t * 27) * t;
      c.globalAlpha = 0.018 + 0.056 * (1 - t) ** 3;
      c.lineWidth = 0.8 + 3 * t;
      c.beginPath();
      c.moveTo(-1010, 285 - t * 360);
      c.bezierCurveTo(-400, 183 + t * 120 + n * 54, -340, 14 + 90 * t, -150, 90 + 142 * t);
      c.bezierCurveTo(148 + 230 * t, 218 + 204 * t, 212, -134 + 175 * t + n * 31, 1050, -264 + t * 164);
      c.stroke();
    }
    c.restore();
  }
  return tile;
}
