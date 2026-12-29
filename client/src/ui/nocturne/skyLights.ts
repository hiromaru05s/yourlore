import { starPath } from './dial';
import { skyParticles, type ManaCloud } from './skyParticles';

const colors = ['#94e4ff', '#a0b8ff', '#e2cbff', '#ffe4ad'];
let star: Path2D;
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
  ctx.globalAlpha = light * 0.57;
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
  ctx.fill((star ??= new Path2D(starPath)));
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
    y0 + vy * p * (0.82 + 0.18 * p) + (index === 0 ? 0.024 : -0.016) * h * Math.exp(-(((p - 0.44) * 4.2) ** 2));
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

// Both the unbroken sheet and the HOME sky use these same light sources.
export function skyLights() {
  const particles = skyParticles();
  const stars = catalog();
  return (
    ctx: CanvasRenderingContext2D,
    front: CanvasRenderingContext2D | null,
    t: number,
    w: number,
    h: number,
    span: number,
    cx: number,
    cy: number,
    shooting: boolean,
    mana?: Readonly<ManaCloud>,
  ) => {
    ctx.globalCompositeOperation = 'lighter';
    const scale = Math.max(0.68, Math.min(1.65, span / 840));
    particles(ctx, front, t, w, h, span, mana);
    const count = Math.round(0.22 * Math.min(stars.length, Math.round((w * h) / 2000) + 120));
    const glints = Math.round(0.108 * Math.max(w < h ? 62 : 46, Math.min(82, ((w * h) / 2000 + 120) * 0.083)));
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
    ctx.globalAlpha = 1;
    if (shooting) meteor(ctx, w, h, scale, t);
  };
}
