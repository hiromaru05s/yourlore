// The contact point stays fixed while the free end follows drag velocity.
const clamp = (x: number) => Math.max(0, Math.min(1, x)),
  ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
const ink = '#08172b',
  navy = '#102d53',
  snow = '#f8fcff',
  pale = '#acf4ff',
  blue = '#1472df';
const blend = (a: number[], b: number[], v: number) => a.map((n, i) => n + (b[i] - n) * v);
function mix(a: string, b: string, f: number) {
  const n = parseInt(a.slice(1), 16),
    m = parseInt(b.slice(1), 16);
  return (
    'rgb(' + [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - f) + ((m >> s) & 255) * f)).join(',') + ')'
  );
}
export class CursorPress {
  down = false;
  private start = -1e5;
  private end = -1e5;
  private amount = 0;
  private before = 0;
  private speed = 0;
  private sway = 0;
  private lastMotion = -1e5;
  private x = 0;
  private y = 0;
  cancel() {
    this.down = false;
    this.start = -1e5;
    this.end = -1e5;
    this.amount = 0;
    this.before = 0;
    this.speed = 0;
    this.sway = 0;
    this.lastMotion = -1e5;
  }
  begin(now: number, x: number, y: number) {
    if (this.down) return;
    this.before = this.sample(now).v;
    this.start = now;
    this.down = true;
    this.x = x;
    this.y = y;
    this.lastMotion = now;
    this.speed = 0;
    this.sway = 0;
  }
  move(now: number, x: number, y: number) {
    if (!this.down) return;
    const dt = Math.max(4, now - this.lastMotion),
      dx = x - this.x,
      dy = y - this.y;
    const p = 1 - Math.exp(-dt / 30);
    this.sway += (Math.tanh(((dx - dy) / dt) * 0.7) - this.sway) * p;
    this.speed += (Math.tanh((Math.hypot(dx, dy) / dt) * 0.85) - this.speed) * p;
    this.x = x;
    this.y = y;
    this.lastMotion = now;
  }
  finish(now: number) {
    if (!this.down) return;
    this.amount = this.sample(now).v;
    this.down = false;
    this.end = now;
  }
  sample(now: number, reduce = false) {
    const ms = Math.max(0, now - this.start),
      r = Math.max(0, now - this.end);
    if (reduce) return { v: +this.down, light: 0, flow: 0, bend: 0, motion: 0, bounce: 0, active: this.down };
    const u = clamp(r / 155);
    const v = this.down ? 1 - (1 - this.before) * 0.79 * (1 - ease(ms / 95)) : this.amount * (1 - ease(u));
    const decay = Math.exp(-Math.max(0, now - this.lastMotion) / 72);
    const base = (Math.sin(((ms - 260) / 1880) * 2 * Math.PI) + 1) / 2;
    const light = v * (0.35 + base * 0.65);
    const flow = (ms % 2150) / 2150;
    const bounce = this.down
      ? -0.064 * Math.sin(Math.PI * clamp(ms / 126))
      : 0.043 * this.amount * Math.sin(Math.PI * u);
    return {
      v,
      light,
      flow,
      bounce,
      bend: this.sway * decay * v,
      motion: this.speed * decay * v,
      active: this.down || r < 155,
    };
  }
}
type Paint = string | CanvasGradient;
export function paintPress(c: CanvasRenderingContext2D, state: ReturnType<CursorPress['sample']>, hover: boolean) {
  const { v, light, flow, bounce, bend, motion } = state;
  const h = hover ? 1 - v : 0;
  const P = (d: string | Path2D, f: Paint | null, s?: Paint, w = 1) => {
    const q = typeof d === 'string' ? new Path2D(d) : d;
    if (f) {
      c.fillStyle = f;
      c.fill(q);
    }
    if (s && w > 0) {
      c.strokeStyle = s;
      c.lineWidth = w;
      c.stroke(q);
    }
    return q;
  };
  const line = (d: string, col: string, w = 1) => P(d, null, col, w);
  const poly = (a: number[], f: Paint | null, s?: Paint, w?: number) => P('M' + a.join(' ') + 'Z', f, s, w);
  const grad = (x: number, y: number, X: number, Y: number, ...cols: string[]) => {
    const g = c.createLinearGradient(x, y, X, Y);
    cols.forEach((a, i) => g.addColorStop(i / (cols.length - 1), a));
    return g;
  };
  const gem = (x: number, y: number, w: number, l: number, f: string, s: string, t = 1) =>
    poly([x, y - l, x + w, y, x, y + l, x - w, y], f, s, t);
  const group = (x: number, y: number, a: number, k: number, al: number, fn: () => void) => {
    if (al < 0.001 || k <= 0) return;
    c.save();
    c.globalAlpha *= clamp(al);
    c.translate(x, y);
    c.rotate(a);
    c.scale(k, k);
    fn();
    c.restore();
  };
  const sapphire = grad(5, 4, 23, 25, '#e1fdff', '#60eaff', '#1287ea', '#0e357e');

  const sheen = (shape: Path2D) => {
    const t = clamp(flow * 2.25);
    if (v <= 0.01 || t === 0 || t === 1) return;
    c.save();
    c.clip(shape);
    const x = 38 - 45 * t;
    c.globalAlpha *= v * (0.42 + 0.3 * motion);
    c.fillStyle = grad(
      x - 3,
      x - 3,
      x + 3,
      x + 3,
      '#ccfdff00',
      '#90eaff45',
      '#ffffffdd',
      '#afffff33',
      '#88ffff00',
    );
    c.fillRect(-3, -3, 42, 42);
    c.restore();
  };
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const scale = 1.15 * (1 - 0.1 * v + bounce);
  c.rotate(0.093 * bend);
  c.scale(scale, scale);
  c.translate(-3, -3);
  const shape = blend(
    [3, 3, 28.8, 14.4, 20.1, 17, 16.9, 23.9, 13.1, 31.4],
    [3, 3, 26.4, 11, 27, 20, 19.8, 27.4, 10.8, 27.9],
    v,
  );
  const q = poly(shape, navy, ink, 1.8);
  const inner = blend(
    [4.5, 4.7, 26.9, 14.3, 19.3, 16.3, 15.9, 23, 13.2, 29.1],
    [4.5, 4.5, 25.3, 11.6, 25.8, 19.5, 19.3, 26.2, 11.7, 26.7],
    v,
  );
  poly(inner, v > 0.03 ? sapphire : navy);
  // Same silhouette. On hover the two bevels catch blue-white light.
  const face = poly(
    [5.3, 5.6, 18 - v * 3, 16 - v * 2, inner[8], inner[9]],
    mix(hover ? blue : '#233e5c', '#0552b8', v),
  );
  poly([5.3, 5.6, inner[2], inner[3], 17.9 - 3 * v, 15.6 - 2 * v], mix(hover ? snow : pale, '#dafaff', v));
  if (h > 0.001) {
    c.save();
    c.globalAlpha *= h;
    P(face, grad(6, 6, 13, 28, '#d9f9ff', '#67d9ff', '#3296f7', '#135ad2'));
    poly([5.3, 5.6, 18, 15.65, inner[2], inner[3]], grad(5, 5, 24, 14, '#fff', '#f6ffff', '#a9eaff'));
    line('M5.5 5.7 17.85 15.77', '#f4ffff', 0.91);
    c.restore();
  }
  poly(inner, null, hover ? mix(snow, pale, v) : snow, 1.5);
  group(18, 18, 0, v, 1, () => {
    poly([-3, -4, 7, -6, 7, 1], pale);
    poly([-3, -4, 7, 1, 1, 8], navy);
    poly([-3, -4, 1, 8, -6, 7], blue);
    line('M-6 7 -3 -4 7 1', pale, 0.92);
  });
  // The inlay unfolds within the tail as the facets close. No satellite on idle.
  if (v > 0.05) {
    const f = clamp((v - 0.05) / 0.95);
    group(16.4 + 2.1 * f, 15.8 + 2.15 * f, 0, f, f, () => {
      gem(0, 0, 3.1, 4.7, mix(pale, snow, light), ink, 0.38);
      poly([0, -4.7, 3.1, 0, 0, 4.7], mix('#62bcff', snow, light * 0.76));
    });
  }
  sheen(q);
  c.restore();
}
