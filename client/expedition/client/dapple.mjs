// The flecks in card-table.png are painted into the felt. Separate the broad
// warmth from the fine weave once, then move just the light across the cloth.
const width = 720, height = 840, step = 4;
const clamp = v => Math.max(0, Math.min(1, v));

// Follow the inside of the curved seam. Fade across the penumbra rather
// than picking up the little gold stitches as a moving row of highlights.
function illumination(red, x, y) {
  const seam = 244 - .347 * x + .000107 * x * x;
  return clamp((red - 36) / 24) * clamp((y - seam - 3) / 12);
}

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d', { willReadFrequently: true });
}

// Source pixels. Keep the wooden rail, book, and its cast shadow outside the
// projection. The two rows of fine stitching belong to the stationary layer.
const felt = new Path2D('M0 385 L117 325 L114 273 L61 232 Q365 115 720 44 H1200 V840 H0 Z');

export async function prepareDapple() {
  const art = new Image();
  art.src = new URL('./card-table.png', import.meta.url);
  await art.decode();
  const artWidth = art.naturalWidth, artHeight = art.naturalHeight;
  const cloth = surface(width, height);
  const small = surface(width / step, height / step);
  if (!cloth || !small) return;
  cloth.drawImage(art, 0, 0);
  const base = cloth.getImageData(0, 0, width, height);
  small.drawImage(cloth.canvas, 0, 0, small.canvas.width, small.canvas.height);
  cloth.drawImage(small.canvas, 0, 0, width, height);
  const smooth = cloth.getImageData(0, 0, width, height).data;
  const shade = [34, 45, 77];
  // Preserve the high-frequency contrast of the actual fabric in place.
  for (let i = 0; i < smooth.length; i += 4) {
    const lit = illumination(smooth[i], (i / 4) % width, Math.floor(i / (4 * width)));
    for (let k = 0; k < 3; k++) {
      base.data[i + k] -= lit * (smooth[i + k] - shade[k]);
    }
  }
  cloth.putImageData(base, 0, 0);

  // Overlapping groups of foliage catch the same gust at slightly different
  // times. Split their energy smoothly, including where two groups meet.
  const sw = small.canvas.width, sh = small.canvas.height;
  const light = small.getImageData(0, 0, sw, sh).data;
  const groups = Array.from({length: 5}, () => small.createImageData(sw, sh));
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const u = (x + .5) * step, v = (y + .5) * step;
      if (!cloth.isPointInPath(felt, u, v)) continue;
      const i = (y * sw + x) * 4;
      const lit = illumination(light[i], u, v);
      if (!lit) continue;
      const band = Math.max(0, Math.min(4, (v + u * .27 - 225) / 120));
      for (let n = Math.floor(band); n <= Math.ceil(band); n++) {
        const data = groups[n].data;
        for (let k = 0; k < 3; k++) data[i + k] = light[i + k] - shade[k];
        data[i + 3] = 255 * lit * (1 - Math.abs(band - n));
      }
    }
  }
  const patches = groups.map(group => {
    const layer = surface(sw, sh);
    layer.putImageData(group, 0, 0);
    return layer.canvas;
  });

  return (ctx, t, wind) => {
    const { width: w, height: h } = ctx.canvas;
    // Match the existing center/cover crop, including portrait and ultrawide.
    const scale = Math.max(w / artWidth, h / artHeight);
    // If cover crops out the window, let its projection reach the visible felt.
    // The table itself and the book remain at their original coordinates.
    const reach = Math.max(0, (artWidth - w / scale) / 2 - 320);
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, (w - artWidth * scale) / 2, (h - artHeight * scale) / 2);
    ctx.clip(felt);
    ctx.globalAlpha = 1;
    if (reach) ctx.drawImage(art, width, 0, 480, height, width, 0, 480, height);
    ctx.drawImage(cloth.canvas, 0, 0);
    ctx.translate(reach, 0);
    ctx.globalCompositeOperation = 'lighter';
    patches.forEach((patch, i) => {
      const phase = t * 1.67 - .81 * i;
      const sway = Math.sin(phase) + .4 * Math.sin(phase * 1.85 + i);
      const dx = wind * 14 + sway * 12;
      const dy = 5 * Math.sin(t * 1.36 + i) + 3 * sway;
      ctx.save();
      ctx.translate(270 + dx, 230 + dy);
      ctx.rotate(.022 * Math.sin(phase + .5));
      ctx.scale(1 + .055 * sway, 1 + .045 * Math.cos(phase));
      ctx.globalAlpha = (.85 + .12 * Math.sin(phase - .6) + .03 * Math.cos(phase * 3)) * (1 - reach / 880);
      ctx.drawImage(patch, -270, -230, width, height);
      ctx.restore();
    });
    ctx.restore();
  };
}
