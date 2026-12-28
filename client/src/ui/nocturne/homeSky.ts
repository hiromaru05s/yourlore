import { skyParticles } from './skyParticles';
import type { LiveFrame } from './bridge';
import { starPath } from './dial';
import { view as lensView } from './flash/camera';
import { indigoField } from './indigoField';

const colors = ['#94e4ff', '#a0b8ff', '#e2cbff', '#ffe4ad'];
const star = new Path2D(starPath);
const tau = Math.PI * 2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

function catalog() {
  // A repeatable sky keeps the positions stable on account refresh and resize.
  let seed = 147;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 1250 }, (_, i) => ({
    x: random(),
    y: random(),
    phase: random(),
    period: 3.2 + random() * 7.2,
    radius: i < 82 ? 3 + random() ** 2 * 13 : 0.24 + random() ** 3 * 0.95,
    color: colors[Math.floor(random() * 3.24)],
  }));
}

function glint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, light: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.2);
  halo.addColorStop(0, color);
  halo.addColorStop(0.085, color + 'a6');
  halo.addColorStop(0.32, color + '30');
  halo.addColorStop(1, color + '00');
  ctx.fillStyle = halo;
  ctx.globalAlpha = light * 0.78;
  ctx.fillRect(-4 * r, -4 * r, 8 * r, 8 * r);
  if (r > 6) {
    // The two tips bloom last. Keep the horizontal axis shorter than the vertical.
    ctx.globalAlpha = Math.min(1, (r - 6) / 9) * light ** 3;
    const flare = ctx.createLinearGradient(0, -2.55 * r, 0, 2.55 * r);
    flare.addColorStop(0, color + '00');
    flare.addColorStop(0.5, '#ffffff');
    flare.addColorStop(1, color + '00');
    ctx.fillStyle = flare;
    ctx.fillRect(-0.47, -2.55 * r, 0.94, 5.1 * r);
    ctx.save();
    ctx.rotate(Math.PI * 0.5);
    ctx.scale(0.72, 0.62);
    ctx.fillRect(-0.47, -2.55 * r, 0.94, 5.1 * r);
    ctx.restore();
  }
  ctx.globalAlpha = light;
  ctx.scale(0.035 * r, (0.036 + 0.024 * light) * r);
  ctx.translate(-20, -20);
  ctx.fillStyle = color;
  ctx.fill(star);
  ctx.translate(4, 4);
  ctx.scale(0.8, 0.8);
  ctx.fillStyle = '#fff';
  ctx.fill(star);
  ctx.restore();
}

function meteor(ctx: CanvasRenderingContext2D, w: number, h: number, scale: number, t: number) {
  const cycle = (t + 34) % 37;
  const index = cycle < 10 ? 0 : cycle < 24 ? 1 : 2;
  const age = cycle - [0, 10, 24][index];
  if (age > 1.65) return;
  const x0 = [0.83, 0.68, 0.96][index] * w,
    y0 = [0.045, 0.18, 0.41][index] * h;
  const vx = Math.min(0.57 * w, 0.92 * h),
    vy = [0.49, 0.36, 0.25][index] * h;
  const x = (p: number) => x0 - vx * p;
  // Curve the trajectory toward the same focus as the refracted sky.
  const y = (p: number) =>
    y0 +
    vy * p * (0.82 + 0.18 * p) +
    (index === 0 ? 0.024 : -0.016) * h * Math.exp(-(((p - 0.44) * 4.2) ** 2));
  const head = Math.min(age, 1.08);
  const power = smooth(age / 0.24) * smooth((1.12 - age) / 0.39);
  const tail = Math.max(0, age - 0.58);
  if (head <= tail) return;
  const color = index === 1 ? '#ffd19c' : '#94e6ff';
  ctx.save();
  ctx.globalAlpha = smooth(age / 0.18) * smooth((1.65 - age) / 0.87);
  for (const [width, tint, opacity, split] of [
    [15, color, 0.095, 0],
    [6, color, 0.24, 0],
    [2.8, color, 0.54, 0],
    [1.15, '#ffffff', 1, 0],
    [0.88, color, 0.56, 8],
  ] as const) {
    const trail = ctx.createLinearGradient(x(tail), y(tail), x(head), y(head));
    const rgba = (light: number) =>
      tint +
      Math.round(255 * opacity * light)
        .toString(16)
        .padStart(2, '0');
    trail.addColorStop(0, rgba(0));
    trail.addColorStop(0.64, rgba(0.49));
    trail.addColorStop(1, rgba(power));
    ctx.fillStyle = trail;
    ctx.beginPath();
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 24; i++) {
        const s = sign < 0 ? i / 24 : 1 - i / 24;
        const p = tail + (head - tail) * s;
        ctx.lineTo(x(p), y(p) + scale * (width * sign * s * 0.59 + split * Math.sin(Math.PI * s)));
      }
    }
    ctx.fill();
  }
  for (let i = 1; i < 22; i++) {
    const p = 0.045 * i;
    const lag = age - p;
    if (lag < 0 || lag > 0.52) continue;
    const a = smooth(lag / 0.08) * smooth(1 - lag / 0.52) * smooth((1 - p) * 3);
    glint(
      ctx,
      x(p) - lag * vx * 0.15,
      y(p) + lag * (vy * 0.15 + 32 * Math.sin(i * 41)),
      scale * (i % 4 === 1 ? 4 : 2.2),
      0.82 * a,
      color,
    );
  }
  if (power > 0) glint(ctx, x(head), y(head), scale * (7 + 10 * power), power, color);
  ctx.restore();
}

export function homeSky(scene: HTMLElement, world: HTMLElement, client: NonNullable<LiveFrame['loreHome']>) {
  const far = document.createElement('canvas');
  const near = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'home-sky';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(far, near);
  scene.prepend(layer);
  const gl = far.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  let field = gl && indigoField(gl);
  const surface = near.getContext('2d');
  if (!surface) {
    field?.dispose();
    far.hidden = true;
    return () => {};
  }

  const overlay = document.createElement('canvas');
  overlay.className = 'sky-front';
  overlay.setAttribute('aria-hidden', 'true');
  world.append(overlay);
  const front = overlay.getContext('2d');
  const particles = skyParticles();
  // WebGL discards its buffer after compositing. Refresh it immediately before
  // the one-off upload for the B06 transition instead of retaining every frame.
  client.skyFrame = () => {
    if (!field || !w) return;
    field.draw(t);
    return far;
  };
  const ctx = surface;
  const stars = catalog();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false,
    visible = true,
    request = 0,
    last = 0,
    t = 0;
  let w = 0,
    h = 0,
    span = 0,
    cx = 0,
    cy = 0;

  function paint() {
    far.hidden = !field;
    field?.draw(t);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const scale = Math.max(0.68, Math.min(1.65, span / 840));
    particles(ctx, front, t, w, h, span);
    const count = Math.round(0.22 * Math.min(stars.length, Math.round((w * h) / 2000) + 120));
    const glints = Math.round(0.32 * Math.max(w < h ? 62 : 46, Math.min(82, ((w * h) / 2000 + 120) * 0.083)));
    for (let i = 0; i < count; i++) {
      const large = i < glints;
      const s = stars[large ? i : 82 + i - glints];
      const phase = (s.phase + t / s.period) % 1;
      const rise = 0.5 - 0.5 * Math.cos(tau * phase);
      const pulse = rise ** 4;
      const light = large
        ? (i % 3 === 0 ? smooth((rise - 0.17) * 1.7) : 0.28 + 0.49 * rise) + 0.22 * pulse
        : 0.14 + 0.62 * rise;
      if (light < 0.012) continue;
      const dx = s.x * w - cx,
        dy = s.y * h - cy;
      const d = Math.hypot(dx, dy) / span;
      const drag = Math.exp(-32 * d * d);
      const a = drag * (0.54 + 0.38 * Math.sin(0.54 * t + 8 * d));
      const x = cx + dx * Math.cos(a) - dy * Math.sin(a);
      const y = cy + dy * Math.cos(a) + dx * Math.sin(a);
      if (large) {
        const r = scale * s.radius * (0.39 + 0.32 * rise + 0.47 * pulse);
        glint(ctx, x, y, r, Math.min(1, light) * smooth((d - 0.058) * 15), s.color);
      } else {
        ctx.globalAlpha = light;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x, y, s.radius * scale, 0, tau);
        ctx.fill();
      }
    }
    // Tiny fragments follow the same turning stream, speeding up toward the throat.
    if (field) {
      const axis = -0.41 - 0.039 * Math.sin(t * 0.24);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(axis);
      for (let i = 0; i < 34; i++) {
        const s = stars[i];
        const phase = (s.phase + t / (s.period + 6)) % 1;
        const r = 0.066 + 0.31 * (1 - phase) ** 1.5;
        const angle = (i % 2) * Math.PI + 0.31 * (s.y - 0.5) + 0.94 * phase ** 3;
        const pulse = Math.sin(Math.PI * phase);
        const x = span * r * Math.cos(angle),
          y = span * r * Math.sin(angle) * 0.69;
        const v = 0.42 + 0.57 * Math.cos(s.period * t * 0.42) ** 2;
        ctx.globalAlpha = pulse * pulse * v * 0.81;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.ellipse(x, y, scale * (0.62 + s.x * 1.5), scale * (0.35 + 0.39 * s.y), angle - 0.55, 0, tau);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (!reduced.matches) meteor(ctx, w, h, scale, t);
  }

  function tick(now: number) {
    if (!active || !visible || document.hidden || reduced.matches) return;
    if (!last || now - last >= 1000 / 60 - 1) {
      if (last) t += Math.min(0.1, (now - last) / 1000);
      last = now;
      paint();
    }
    request = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);
    last = 0;
    if (!visible || !active || document.hidden) return;
    const width = layer.clientWidth,
      height = layer.clientHeight;
    if (!width || !height) return;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      const portrait = w < h;
      span = Math.min(h, w * 1.23);
      cx = w * (portrait ? 0.747 : 0.621);
      cy = h * (portrait ? 0.53 : 0.456);
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
      const density = Math.min(ratio, Math.sqrt(1900000 / (w * h)));
      near.width = Math.round(w * ratio);
      near.height = Math.round(h * ratio);
      far.width = Math.round(w * density);
      far.height = Math.round(h * density);
      ctx.setTransform(near.width / w, 0, 0, near.height / h, 0, 0);
      overlay.width = near.width;
      overlay.height = near.height;
      front?.setTransform(near.width / w, 0, 0, near.height / h, 0, 0);
      field?.resize(cx / w, cy / h, span / w);
    }
    paint();
    if (!reduced.matches) request = requestAnimationFrame(tick);
  }
  lensView.refresh = () => { if (reduced.matches && active && visible && w) paint(); };
  const bounds = new ResizeObserver(sync);
  bounds.observe(layer);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  view.observe(layer);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  far.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    field = undefined;
    sync();
  });
  far.addEventListener('webglcontextrestored', () => {
    field = gl && indigoField(gl);
    w = 0;
    sync();
  });
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    lensView.refresh = undefined;
    bounds.disconnect();
    view.disconnect();
    cancelAnimationFrame(request);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    field?.dispose();
  });
  return (home: boolean) => {
    if (home !== active) {
      active = home;
      sync();
    }
  };
}
