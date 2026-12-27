import { starPath } from './dial';

const tau = Math.PI * 2;
const fract = (n: number) => n - Math.floor(n);
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (n: number) => {
  const v = clamp(n);
  return v * v * (3 - 2 * v);
};
const inks = ['#79ceff', '#e1f6ff', '#a69bff', '#ffe69f'];

// Pre-render the fine core and the soft foreground halo once.
function lens(color: string, soft: boolean) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const halo = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (soft) {
    halo.addColorStop(0, '#ffffffcc');
    halo.addColorStop(0.21, color + 'aa');
    halo.addColorStop(0.31, color + '77');
    halo.addColorStop(0.47, color + '31');
  } else {
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.08, '#ffffff');
    halo.addColorStop(0.13, color);
    halo.addColorStop(0.21, color + '83');
    halo.addColorStop(0.35, color + '31');
  }
  halo.addColorStop(0.69, color + '0e');
  halo.addColorStop(1, color + '00');
  g.fillStyle = halo;
  g.fillRect(0, 0, 64, 64);
  return c;
}

function sparkle(color: string) {
  const c = lens(color, false);
  const g = c.getContext('2d')!;
  g.translate(32, 32);
  g.scale(0.92, 1.42);
  g.translate(-20, -20);
  g.fillStyle = '#ffffff';
  g.fill(new Path2D(starPath));
  return c;
}

// The rising particles pass in front of the menu, the banner, friends and the dock.
// Use the viewport rather than live button bounds so hovering and tabbing never
// pull a moving glint along with a control.
function foreground(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  scale: number,
  soft: HTMLCanvasElement,
  core: HTMLCanvasElement,
  star: HTMLCanvasElement,
) {
  ctx.clearRect(0, 0, w, h);
  const portrait = h > w;
  const desktop = w > 1100 && h > 560 && !portrait;
  function drift(x: number, y: number, cycle: number, offset: number, tilt: number, size: number) {
    const phase = t / cycle + offset;
    const age = fract(phase);
    const pass = Math.floor(phase);
    const u = age - 0.5;
    const wind = Math.sin(t * 0.65 + offset * 13);
    const radius = scale * size * (0.93 + 0.09 * wind);
    const dx = (tilt * u + 0.014 * wind + 0.022 * Math.sin(2.4 * pass + offset)) * w;
    const dy = -u * Math.min(340, h * 0.44) + 5 * wind;
    const fade = smooth(age * 5) * smooth((1 - age) * 5);
    const pulse = 0.5 + 0.5 * Math.cos(t * 1.63 + offset * 8);
    const focus = 0.5 + 0.5 * Math.sin(t * 0.83 + offset * 16);
    const light = fade * (0.72 + 0.24 * pulse);
    ctx.save();
    ctx.translate(x * w + dx, y * h + dy);
    // A broader translucent bloom leads into focus. The sharp core stays small
    // enough to pass over a label without hiding the word.
    ctx.globalAlpha = light * (0.53 - 0.18 * focus);
    ctx.drawImage(soft, -radius, -radius, 2 * radius, 2 * radius);
    const r = radius * (0.62 + 0.19 * focus);
    ctx.globalAlpha = light;
    ctx.drawImage(core, -r, -r, 2 * r, 2 * r);
    const tip = radius * (0.22 + 0.3 * focus);
    ctx.globalAlpha = light * (0.25 + 0.75 * pulse) * focus;
    ctx.drawImage(star, -tip, -tip, tip * 2, tip * 2);
    ctx.restore();
  }
  drift(portrait ? 0.14 : 0.079, portrait ? 0.47 : 0.395, 10.8, 0.54, 0.065, 27);
  drift(portrait ? 0.43 : desktop ? 0.212 : 0.25, portrait ? 0.772 : 0.81, 13.2, 0.435, -0.16, 32);
  drift(portrait ? 0.785 : desktop ? 0.881 : 0.843, portrait ? 0.185 : desktop ? 0.2 : 0.24, 11.7, 0.26, -0.12, 23);
  drift(0.55, 0.91, 15.4, 0.02, 0.17, 24);
  if (!portrait) drift(0.714, 0.6, 17.2, 0.77, -0.18, 20);
}

export function skyParticles() {
  const spark = inks.map(sparkle);
  const sprites = inks.map((ink) => lens(ink, false));
  const haze = lens(inks[0], true);
  let seed = 93091;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const points = Array.from({ length: 880 }, () => ({
    x: random(),
    y: random(),
    z: random(),
    phase: random() * tau,
    rate: random(),
    hue: random(),
    size: 0.54 + random() ** 2 * 1.23,
  }));
  return function render(
    back: CanvasRenderingContext2D,
    front: CanvasRenderingContext2D | null,
    t: number,
    w: number,
    h: number,
    span: number,
  ) {
    const scale = Math.max(0.76, Math.min(1.38, span / 800));
    // Keep 22% of the original silver snow, including the foreground passes.
    const count = Math.min(points.length, Math.round(0.22 * (610 + (w * h) / 510)));
    const nearest = h > w ? 4 : 5;
    back.save();
    for (let i = 0; i < count - nearest; i++) {
      const p = points[i];
      const flicker =
        0.5 + 0.5 * Math.cos(p.phase + t * (1.03 + p.rate * 1.82) + 0.65 * Math.sin(t * 0.71 + p.phase));
      const flash = flicker ** 5;
      const wave = Math.sin(p.phase + t * (0.26 + 0.32 * p.rate));
      const z = clamp(p.z ** 3 + 0.084 * wave);
      const q = fract(p.y - t * (0.004 + 0.024 * p.z ** 4) * (0.45 + p.rate));
      const x = p.x * w + span * (0.004 + 0.047 * z) * wave + span * 0.017 * Math.sin(q * 8 + t * 0.3);
      const y = q * (h + 70) - 35;
      const color = p.hue < 0.48 ? 0 : p.hue < 0.85 ? 1 : p.hue < 0.96 ? 2 : 3;
      const r = scale * p.size * (3.1 + z * 6.5) * (1 + 0.28 * flash);
      const alpha = (0.18 + 0.35 * flicker + 0.37 * flash) * smooth(q * 10) * smooth((1 - q) * 10);
      const sprite = i % 9 === 1 ? spark[color] : sprites[color];
      back.globalAlpha = alpha * (0.89 - 0.27 * z);
      back.drawImage(sprite, x - r, y - r, r * 2, r * 2);
    }
    back.restore();
    if (front) foreground(front, t, w, h, scale, haze, sprites[0], spark[1]);
  };
}
