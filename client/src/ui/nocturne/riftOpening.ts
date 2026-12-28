import { skyLights } from './skyLights';
import type { Point as V } from './riftCuts';
import { flight, type Shard } from './riftBurst';
import { veilTexture } from './riftVeil';
const bound = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => bound(n) ** 2 * (3 - 2 * bound(n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
function pathOf(points: V[]) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.closePath();
  return path;
}
// Each seam is shared by two pieces so the cracks become the actual fracture.
function fracture(w: number, h: number) {
  let state = 716;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const s = Math.min(w, h),
    cx = w * 0.5,
    cy = h * 0.415;
  const times = [0.11, 0.38, 0.54, 0.17, 0.28, 0.02, 0.31, 0.56, 0, 0.34];
  const outline = times.map((_, i): V => {
    const angle = (i * 2 * Math.PI) / times.length + (rand() - 0.5) * 0.31;
    const r = s * (0.115 + rand() * 0.111);
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });
  const cracks: { line: V[]; start: number; end: number; power: number }[] = [];
  const pieces: Shard[] = [];
  function fissure(a: V, b: V, start: number, duration: number, power: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy);
    const count = Math.max(2, Math.min(21, Math.floor(len / (s * 0.043))));
    const line = [a];
    let drift = 0;
    for (let i = 1; i < count; i++) {
      const t = (i - 0.35 + rand() * 0.7) / count;
      drift = (drift * 0.53 + (rand() - 0.5) * 0.52) / 1.15;
      line.push([a[0] + dx * t - (dy * drift) / count, a[1] + dy * t + (dx * drift) / count]);
    }
    line.push(b);
    const end = start < 1 ? Math.min(1, start + duration) : start + duration;
    cracks.push({ line, start, end, power });
    // Crazing at points of high stress. These hairlines die inside the face.
    if (power > 0.34)
      for (let i = 1; i < count; i++) {
        if (rand() < 0.46) continue;
        const p = line[i],
          angle = Math.atan2(dy, dx) + (rand() < 0.5 ? -1 : 1) * (0.28 + 0.91 * rand());
        const length = Math.min(s * 0.103, len * 0.34) * (0.23 + rand() * 0.86);
        const branch = [p];
        for (let j = 1; j <= 4; j++) {
          const dir = angle + 0.32 * (rand() - 0.5);
          branch.push([p[0] + Math.cos(dir) * length * j * 0.25, p[1] + Math.sin(dir) * length * j * 0.25]);
        }
        const at = start + (end - start) * (i / count);
        cracks.push({ line: branch, start: at, end: Math.min(end, at + 0.085), power: power * 0.34 });
      }
    return line;
  }
  function piece(points: V[]) {
    const x = points.reduce((a, b) => a + b[0], 0) / points.length,
      y = points.reduce((a, b) => a + b[1], 0) / points.length;
    pieces.push({
      path: pathOf(points),
      x,
      y,
      angle: Math.atan2(y - cy, x - cx) + (rand() - 0.5) * 0.7,
      delay: rand() * 0.065,
      spin: (rand() > 0.5 ? 1 : -1) * (1.05 + rand() * 3.2),
      roll: (rand() - 0.5) * 1.7,
      speed: 0.78 + rand() * 0.78,
    });
  }
  const spokes = outline.map((v, i) => {
    const angle = Math.atan2(v[1] - cy, v[0] - cx) + (rand() - 0.5) * 0.21;
    const reach = Math.min(
      (w * 0.5) / Math.abs(Math.cos(angle)),
      (h * (Math.sin(angle) < 0 ? 0.415 : 0.585)) / Math.abs(Math.sin(angle)),
    );
    const length = Math.hypot(v[0] - cx, v[1] - cy);
    const pts = [v];
    for (const fraction of [0.09 + 0.33 * rand(), 0.49 + 0.44 * rand(), 2.8]) {
      const a = angle + (rand() - 0.5) * 0.15,
        d = mix(length, reach, fraction);
      pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d]);
    }
    const rays = pts.slice(1).map((b, k) => fissure(pts[k], b, times[i] + k * 0.112, 0.125, i % 3 === 1 ? 0.48 : 0.87));
    return { pts, rays };
  });
  const inner = outline.map((v, i) =>
    fissure(v, [cx + s * 0.014, cy - s * 0.021], 1 + i * 0.018, 0.21, i % 3 === 1 ? 0.85 : 0.44),
  );
  spokes.forEach(({ pts, rays }, i) => {
    const j = (i + 1) % outline.length,
      to = spokes[j];
    const start = Math.min(times[i], times[j]);
    let edge = fissure(pts[0], to.pts[0], start, 0.21, i % 3 === 1 ? 0.75 : 0.37);
    piece([...inner[i].slice().reverse(), ...edge, ...inner[j]]);
    for (let k = 0; k < 3; k++) {
      const next =
        k === 2
          ? [pts[3], to.pts[3]]
          : fissure(pts[k + 1], to.pts[k + 1], start + 0.18 + k * 0.16, 0.18, 0.2 + 0.36 * rand());
      const cross = fissure(pts[k], to.pts[k + 1], start + 0.12 + k * 0.145, 0.22, 0.22 + rand() * 0.43);
      piece([...rays[k], ...next, ...cross.slice().reverse()]);
      piece([...edge, ...to.rays[k], ...cross.slice().reverse()]);
      edge = next;
    }
  });
  return { cracks, pieces };
}

// Decode while the studio mark is on screen. Do not gate startup on the artwork.
let backdrop: HTMLImageElement | undefined;
export function warmRift() {
  if (!backdrop) {
    backdrop = new Image();
    backdrop.src = '/art/home/rift/sky.webp';
    void backdrop.decode?.().catch(() => {});
  }
  return backdrop;
}

export function riftPane(canvas: HTMLCanvasElement) {
  const surface = canvas.getContext('2d');
  if (!surface) return;
  const ctx = surface;
  const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(2350000 / (innerWidth * innerHeight)));
  const w = (canvas.width = Math.max(1, Math.round(innerWidth * ratio)));
  const h = (canvas.height = Math.max(1, Math.round(innerHeight * ratio)));
  const s = Math.min(w, h),
    ox = w * 0.5,
    oy = h * 0.415;
  const { cracks, pieces } = fracture(w, h);
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const sky = sheet.getContext('2d')!;
  const light = document.createElement('canvas');
  light.width = Math.ceil(w / 5);
  light.height = Math.ceil(h / 5);
  const haze = light.getContext('2d')!;
  const image = warmRift();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lights = skyLights();
  const burstFrame = flight(ctx, sheet, pieces, ox, oy);
  const folds = veilTexture();
  const pool = sky.createRadialGradient(ox, oy, 0, ox, oy, s * 0.55);
  pool.addColorStop(0, '#020620cf');
  pool.addColorStop(0.39, '#0848724a');
  pool.addColorStop(1, '#16074700');
  // The sky moves independently under the fissures, so neither the cracks
  // nor their bloom need repainting while waiting for the first gesture.
  const started = performance.now();
  let last = -Infinity;
  // The logo protects the center until its pixels start to scatter.
  // Extend the timeline from 1 to 1.4 for those last inward fissures.
  let finalAt = 0;
  function cosmos(now: number) {
    const t = reduced.matches ? 0 : (now - started) / 1000;
    sky.save();
    sky.fillStyle = '#020917';
    sky.fillRect(0, 0, w, h);
    if (image.naturalWidth) {
      const dh = Math.hypot(w, h) * 1.1;
      sky.save();
      sky.translate(ox, oy);
      sky.rotate(-1.09 + 0.016 * Math.sin(0.38 * t));
      sky.globalAlpha = 0.49;
      sky.drawImage(image, -dh * 0.87, -dh * 0.5, (dh * 16) / 9, dh);
      sky.restore();
    }
    sky.save();
    sky.translate(ox + s * 0.018 * Math.sin(0.37 * t), oy + s * 0.012 * Math.sin(0.49 * t));
    sky.rotate(-0.27 + 0.046 * Math.sin(0.29 * t));
    const size = s * (1.04 + 0.035 * Math.sin(t * 0.55));
    sky.globalCompositeOperation = 'lighter';
    sky.globalAlpha = 0.83 + 0.13 * Math.sin(0.67 * t);
    sky.drawImage(folds, -size, -size * 0.5, 2 * size, size);
    sky.restore();
    sky.fillStyle = pool;
    sky.fillRect(0, 0, w, h);
    lights(sky, null, t + 2.25, w, h, s, ox, oy, !reduced.matches);
    sky.restore();
  }
  function drift(now: number) {
    if (!canvas.isConnected || canvas.closest('.rift-breaking,[data-startup-error]')) return;
    if (!document.hidden && now - last >= 1000 / 45 - 1) {
      cosmos(now);
      if (finalAt && now > finalAt + 280) {
        const end = bound((now - finalAt - 280) / 390);
        draw(1 + end * 0.4);
        if (end >= 1) finalAt = 0;
      }
      last = now;
    }
    if (!reduced.matches) requestAnimationFrame(drift);
  }
  sheet.className = 'rift-current';
  canvas.before(sheet);
  cosmos(started);
  if (!reduced.matches) requestAnimationFrame(drift);
  else if (!image.naturalWidth) image.addEventListener('load', () => cosmos(started), { once: true });
  function exposure(f: number, hold: number) {
    // Each fissure has an occluded lip, a narrow silver face and short,
    // overexposed sections. A second low-resolution pass scatters their light.
    const leak = 0.12 + 0.88 * ease(f) + hold * 1.35;
    const lips = new Path2D(),
      cores = new Path2D(),
      secondary = new Path2D(),
      fine = new Path2D();
    const glints: [number, number, number][] = [];
    for (const { line, start, end, power } of cracks) {
      if (f <= start) continue;
      const p = bound((f - start) / (end - start)) * (line.length - 1);
      const path = power > 0.7 ? cores : power > 0.3 ? secondary : fine;
      path.moveTo(...line[0]);
      for (let j = 0; j < p; j++) {
        const a = line[j],
          b = between(a, line[j + 1], Math.min(1, p - j));
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          length = Math.hypot(dx, dy) || 1;
        path.lineTo(...b);
        if (power < 0.28) continue;
        const intensity = 0.5 + 0.5 * Math.sin(a[0] * 0.8 + a[1] * 0.41);
        const width = ratio * power * leak * (0.36 + intensity ** 3 * 6.4);
        const u = 0.19 + 0.53 * intensity;
        lips.moveTo(...a);
        lips.lineTo(a[0] + dx * u - (dy * width) / length, a[1] + dy * u + (dx * width) / length);
        lips.lineTo(...b);
        lips.closePath();
        if (intensity > 0.8 && power > 0.59) glints.push([a[0], a[1], power * intensity]);
      }
    }
    ctx.save();
    ctx.lineJoin = 'bevel';
    ctx.lineWidth = ratio * 3;
    ctx.strokeStyle = '#010117c4';
    ctx.stroke(cores);
    ctx.fillStyle = '#eeffff';
    ctx.fill(lips);
    ctx.lineWidth = 0.55 * ratio;
    ctx.strokeStyle = '#dadfff80';
    ctx.stroke(fine);
    ctx.lineWidth = 0.76 * ratio;
    ctx.strokeStyle = '#a0c5faac';
    ctx.stroke(secondary);
    ctx.lineWidth = ratio * (0.76 + 0.42 * leak);
    ctx.strokeStyle = '#e3f5ffef';
    ctx.stroke(cores);
    ctx.restore();
    if (!leak) return;
    haze.clearRect(0, 0, light.width, light.height);
    haze.save();
    haze.scale(0.2, 0.2);
    haze.strokeStyle = '#469fffbd';
    haze.lineWidth = 14 * ratio;
    haze.stroke(cores);
    haze.fillStyle = '#a6edff';
    haze.fill(lips);
    haze.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, leak * 0.69);
    ctx.drawImage(light, 0, 0, w, h);
    ctx.globalAlpha = Math.min(1, leak);
    ctx.filter = 'blur(' + Math.max(3, s * 0.015) + 'px)';
    ctx.drawImage(light, 0, 0, w, h);
    ctx.filter = 'none';
    for (const [x, y, power] of glints) {
      const r = s * (0.023 + 0.069 * leak) * power;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.053, '#ddf8ffdc');
      g.addColorStop(0.19, '#95b9ff68');
      g.addColorStop(1, '#6e74ff00');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      // Project shafts away from the opening along the viewing direction.
      if (power > 0.72) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(y - oy, x - ox));
        const beam = ctx.createLinearGradient(0, 0, 3 * r, 0);
        beam.addColorStop(0, '#eeffff9c');
        beam.addColorStop(0.28, '#71caff42');
        beam.addColorStop(1, '#747bff00');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.036);
        ctx.lineTo(3 * r, -r * 0.44);
        ctx.lineTo(3 * r, r * 0.07);
        ctx.lineTo(0, r * 0.036);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  let previous = 0;
  function draw(f: number, burst = 0) {
    if (!burst && f > 0 && f < 1 && Math.abs(previous - f) < 0.006) return;
    if (f === 1 && !burst && previous < 1) finalAt = performance.now();
    if (burst || (previous > 1 && f === 1)) f = 1.4;
    previous = f;
    ctx.clearRect(0, 0, w, h);
    const t = (burst - 0.058) / 0.942;
    if (t <= 0) {
      if (f > 0) exposure(f, ease(burst / 0.058));
      return;
    }
    if (sheet.parentNode) sheet.remove();
    burstFrame(t);
    if (t < 0.095) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - ease(t / 0.095);
      ctx.drawImage(light, 0, 0, w, h);
      ctx.restore();
    }
  }
  draw(0);
  return { draw };
}
