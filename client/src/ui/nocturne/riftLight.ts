import { clamp, mix, smooth, type Fracture, type Seam } from './riftFracture';

// A chipped slit acts like a gobo. Project a nonuniform aperture into a fan,
// softening the penumbra with distance. Bake the scattering once per opening.
function scatter(seed: number) {
  const tile = document.createElement('canvas');
  const density = 48;
  const w = (tile.width = 3.5 * density),
    h = (tile.height = 3 * density);
  const ctx = tile.getContext('2d')!;
  const pixels = ctx.createImageData(w, h);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const gaps = Array.from({ length: 8 }, (_, i) => ({
    x: (i - 3.9 + rand() * 0.86) * 0.104,
    width: 0.013 + rand() ** 2 * 0.077,
    light: 0.21 + 0.7 * rand() ** 2,
  }));
  for (let j = 0; j < h; j++) {
    const y = j / density - 0.5;
    const z = Math.max(0, y);
    const falloff = Math.exp(-1.65 * z) * (1 - smooth((z - 1.1) / 1.35)) * smooth((y + 0.04) / 0.09);
    for (let i = 0; i < w; i++) {
      const x = (i - w / 2) / density;
      const u = x / (1 + z * 1.08);
      let beam = 0;
      for (const gap of gaps) {
        const q = (u - gap.x) / (gap.width + z * 0.018);
        if (Math.abs(q) < 3) beam += gap.light * Math.exp(-q * q);
      }
      const veil = Math.exp(-Math.hypot(x * 4.5, y * 8));
      const edge = Math.exp(-Math.hypot(x * 4, y * 17));
      const ray = falloff * (beam + 0.18 * Math.exp(-u * u * 9));
      const motes = rand() > 0.996 ? rand() * falloff * 0.45 : 0;
      const energy = (ray + veil * 0.74) * (1 + motes);
      const p = (j * w + i) * 4;
      // The fracture canvas overlays a second sky canvas. Keep empty
      // texels transparent even when adding their light to the front pane.
      const alpha = clamp(energy + 0.45 * veil + 1.78 * edge);
      pixels.data[p] = (214 * energy + 60 * edge) / alpha;
      pixels.data[p + 1] = (247 * energy + 420 * edge) / alpha;
      pixels.data[p + 2] = 255;
      pixels.data[p + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return tile;
}

export function transmittedLight(mesh: Fracture & { seams: Seam[] }) {
  const { width: w, height: h } = mesh;
  const s = Math.min(w, h);
  // Pick strong, well separated portions of the actual fracture, leaving
  // the emblem and the start cue in shadow even on a portrait display.
  const ports = mesh.seams.flatMap(({ line, power, start, end }, index) => {
    if (power < 0.49 || line.length < 5) return [];
    const mid = Math.floor(line.length / 2);
    const [x, y] = line[mid];
    if (
      x < w * 0.075 ||
      x > w * 0.925 ||
      y < h * 0.065 ||
      y > h * 0.735 ||
      Math.hypot(x - w / 2, y - h * 0.415) < s * 0.115
    )
      return [];
    let a = mid,
      b = mid;
    const distance = (i: number) => Math.hypot(line[i][0] - x, line[i][1] - y);
    while (a && distance(a) < s * 0.037) a--;
    while (b < line.length - 1 && distance(b) < s * 0.037) b++;
    if (distance(a) + distance(b) < s * 0.052) return [];
    const angle = Math.atan2(line[b][1] - line[a][1], line[b][0] - line[a][0]);
    const side = Math.sign((y - h * 0.43) * Math.cos(angle) - (x - w / 2) * Math.sin(angle)) || 1;
    const at = mix(start, end, b / (line.length - 1));
    return [{ x, y, angle, side, at, power, index, edge: line.slice(a, b + 1) }];
  });
  const spaced: typeof ports = [];
  // Vary depth and bearing without concentrating every shaft on one rim.
  for (const [u, v] of [
    [0.32, 0.48],
    [0.69, 0.24],
    [0.56, 0.65],
    [0.29, 0.14],
    [0.87, 0.58],
    [0.11, 0.65],
    [0.53, 0.31],
  ]) {
    // One peripheral slit catches light early, before the inner fan opens.
    const early = spaced.length === 3;
    const score = (p: (typeof ports)[number]) =>
      Math.hypot(p.x - w * u, p.y - h * v) + s * ((early ? 2.4 * p.at : 0) - p.power * 0.21);
    const port = ports
      .sort((a, b) => score(a) - score(b))
      .find((port) => spaced.every((p) => Math.hypot(p.x - port.x, p.y - port.y) > s * 0.26));
    if (port) spaced.push(port);
  }
  const lights = spaced.map(({ x, y, angle, side, at, power, index, edge }, i) => {
    const tile = scatter(113 + 7919 * index);
    const size = s * [0.16, 0.134, 0.105, 0.083, 0.062, 0.072, 0.055][i] * (0.64 + 0.36 * power);
    const slope = Math.sin(index * 4.5) * 0.54;
    const core = new Path2D();
    edge.forEach(([u, v], j) => (j ? core.lineTo(u, v) : core.moveTo(u, v)));
    return { x, y, angle, side, at, size, slope, tile, core, power, phase: index * 2.4 };
  });
  return (ctx: CanvasRenderingContext2D, progress: number, time: number, tension: number, release: number) => {
    const fade = 1 - smooth(release / 0.105);
    for (const { x, y, angle, side, at, size, slope, tile, core, power, phase } of lights) {
      if (progress <= at || !fade) continue;
      const open = smooth((progress - at) / Math.min(0.26, 1 - at));
      // Reflected light travels along each lip. Its penumbra sweeps farther
      // than the opening itself. Avoid pulsing all seven apertures together.
      const wave = Math.sin(time * 1.86 + phase + 0.67 * Math.sin(time * 2.71 + phase));
      const sweep = Math.sin(time * 1.17 + phase * 2.3);
      const caustic = (0.5 + 0.5 * Math.cos(time * 3.13 + phase + sweep)) ** 4;
      const flux = (0.78 + 0.31 * wave + 0.32 * caustic) * open * (0.27 + 0.73 * smooth(progress)) * (0.56 + 0.44 * power) * fade;
      ctx.save();
      ctx.globalAlpha = clamp(flux * (1.12 + tension * 0.7));
      ctx.translate(x, y);
      ctx.rotate(angle);
      const slide = size * sweep * 0.112;
      ctx.translate(slide, 0);
      const reach = size * (1.04 + 0.23 * wave + 0.22 * caustic) * (0.44 + 0.56 * open + 0.42 * tension);
      ctx.transform(size, 0, (slope + 0.34 * sweep) * reach, side * reach, 0, 0);
      ctx.drawImage(tile, -1.75, -0.5, 3.5, 3);
      ctx.restore();

      const u = x + Math.cos(angle) * slide, v = y + Math.sin(angle) * slide;
      const hot = ctx.createRadialGradient(u, v, 0, u, v, size * (0.4 + 0.1 * wave));
      hot.addColorStop(0, '#fff');
      hot.addColorStop(0.45, '#f4ffffd9');
      hot.addColorStop(1, '#95ecff00');
      ctx.globalAlpha = clamp(flux * 1.36);
      ctx.strokeStyle = hot;
      ctx.lineWidth = 1 + size * (0.053 + tension * 0.047) * open;
      ctx.stroke(core);
    }
  };
}
