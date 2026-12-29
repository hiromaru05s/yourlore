import type { ManaCloud, ManaGrain } from './skyParticles';

// A release time for every opaque pixel of Twin Moons. Erode the real contour
// (including interior cutouts), then perforate the two crescents and the eye.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

function prepare(image: HTMLImageElement, canvas: HTMLCanvasElement, grains: ManaCloud) {
  const n = 192;
  canvas.width = canvas.height = n;
  const src = canvas.getContext('2d', { willReadFrequently: true })!;
  src.drawImage(image, 0, 0, n, n);
  const original = src.getImageData(0, 0, n, n);
  const output = src.createImageData(n, n);
  const px = output.data,
    rgba = original.data;
  let seed = 517;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const edge = new Float32Array(n * n);
  const release = new Float32Array(n * n);
  for (let i = 0; i < edge.length; i++) {
    if (rgba[i * 4 + 3] > 80 && i >= n && i % n) edge[i] = 1 + Math.min(edge[i - 1], edge[i - n]);
  }
  for (let i = edge.length - n - 1; i >= 0; i--)
    edge[i] = Math.min(edge[i], 1 + Math.min(edge[i + 1], edge[i + n]));
  // Different scales keep the fronts ragged without turning the mark into static.
  const grid = Float32Array.from({ length: 128 * 128 }, () => random() - 0.5);
  function noise(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      i = a + b * 128;
    const u = smooth(x - a),
      v = smooth(y - b);
    return (grid[i] * (1 - u) + grid[i + 1] * u) * (1 - v) + (grid[i + 128] * (1 - u) + grid[i + 129] * u) * v;
  }
  const fires = [
    [0.26, 0.32, 0.18],
    [0.62, 0.21, 0.24],
    [0.83, 0.57, 0.16],
    [0.48, 0.55, 0.3],
    [0.32, 0.79, 0.25],
    [0.71, 0.74, 0.36],
    [0.15, 0.59, 0.33],
    [0.51, 0.41, 0.44],
  ];
  const dust = [];
  let last = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (!rgba[i * 4 + 3]) continue;
      const u = x / n,
        v = y / n;
      const fold =
        0.32 * noise(u * 10, v * 10) +
        0.135 * noise(u * 23, v * 23) +
        0.071 * noise(u * 47, v * 47) +
        0.037 * noise(u * 103, v * 103);
      let time = 0.24 + edge[i] / 23 + 0.32 * noise(u * 5, v * 5);
      let direction = Math.atan2(v - 0.5, u - 0.5);
      for (const [fx, fy, at] of fires) {
        const burn = at + 2.5 * Math.hypot(u - fx, v - fy);
        if (burn >= time) continue;
        time = burn;
        direction = Math.atan2(fy - v, fx - u);
      }
      release[i] = Math.max(0.096, time + fold);
      last = Math.max(last, release[i]);
      if (rgba[i * 4 + 3] < 72) continue;
      dust.push({ x: u - 0.5, y: v - 0.5, i, early: edge[i] <= 2, direction });
    }
  // Keep fine flecks from monopolising the last few frames. The inner
  // islands burn through at different times, leaving separate torn tips.
  for (let i = 0; i < release.length; i++) release[i] = last * (release[i] / last) ** 0.81;
  // Light the original silver without filling its cutouts. The blue glass
  // picks up violet from below and a cold reflection along the bevel.
  for (const { i, x, y } of dust) {
    const p = i * 4;
    const rim = 1 - smooth(edge[i] / 3.5);
    const tilt = y + 0.46 * x;
    const light = 1 - smooth(Math.abs(tilt + 0.23) / 0.31);
    const violet = smooth(tilt + 0.43);
    rgba[p] *= 0.52 + 0.27 * light + 0.22 * violet + 0.19 * rim;
    rgba[p + 1] *= 0.76 + 0.16 * light - 0.19 * violet + 0.16 * rim;
    rgba[p + 3] *= 0.7 + 0.17 * light + 0.11 * rim;
  }
  // Sample a fixed share of the existing silver snow. A slow download must
  // neither exhaust it early nor emit a second generation from the same pixel.
  const sparks: (Omit<ManaGrain, 'born'> & { at: number })[] = [];
  const step = dust.length / grains.length;
  for (let j = 0; j < grains.length && dust.length; j++) {
    const d = dust[Math.floor((j + random()) * step)];
    const threshold = release[d.i] / last;
    const at = d.early ? Math.min(threshold, 0.052 + (threshold - 0.052) * random()) : threshold;
    const angle = d.direction + (random() - 0.5) * 3.6;
    const speed = 0.08 + 0.43 * random() ** 1.55;
    sparks.push({
      at,
      x: d.x,
      y: d.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      curl: (random() - 0.5) * 0.11,
    });
  }
  sparks.sort((a, b) => a.at - b.at);
  // Keep the first glints on the contour even on small displays.
  if (sparks.length) sparks[0].at = Math.min(sparks[0].at, 0.064);
  let next = 0;
  return (t: number, seconds: number, melt: number) => {
    while (next < sparks.length && sparks[next].at <= t) {
      const { at, ...d } = sparks[next];
      grains[next++] = { ...d, born: seconds - Math.max(0, 0.095 - at) * 1.2 };
    }
    if (t >= 1) return;
    for (let i = 0; i < release.length; i++) {
      const p = i * 4;
      if (!rgba[p + 3]) continue;
      const left = release[i] / last - t;
      const heat = smooth(1 - left / (0.046 + 0.058 * melt)) * smooth(t * 14);
      px[p] = rgba[p] + heat * 224;
      px[p + 1] = rgba[p + 1] + heat * 244;
      px[p + 2] = rgba[p + 2] + heat * 255;
      px[p + 3] = rgba[p + 3] * smooth(left / (0.018 + 0.066 * melt));
    }
    src.putImageData(output, 0, 0);
  };
}

// Loading owns the clock. No promise, delay after 100%, or second logo pass.
// Airborne fragments outlive their source and can coexist with the start cue.
export function manaDissolve(dial: HTMLElement, grains: ManaCloud) {
  const img = dial.querySelector('img');
  let paint: ReturnType<typeof prepare> | undefined;
  const canvas = document.createElement('canvas');
  canvas.className = 'rift-mana';
  return (value: number, seconds: number) => {
    if (!img?.naturalWidth) return;
    if (!paint) {
      if (value >= 1) return;
      paint = prepare(img, canvas, grains);
      dial.append(canvas);
      img.style.visibility = 'hidden';
    }
    // Preserve the eye through the charge. Only the airborne silver
    // survives the brief collapse between 60% and 65%.
    const charge = smooth((value - 0.48) / 0.118);
    const burst = clamp((value - 0.58) / 0.07);
    const phase = 0.068 * smooth(value / 0.12) + 0.143 * charge + 0.789 * burst ** 1.55;
    paint(value >= 0.65 ? 1 : phase, seconds, 0.24 * charge + 0.76 * burst);
    if (value < 0.65) return false;
    canvas.remove();
    dial.classList.add('rift-residue');
    return true;
  };
}
