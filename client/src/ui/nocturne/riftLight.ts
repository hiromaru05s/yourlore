import { clamp, smooth, type fracture } from './riftFracture';
type XY = [number, number];
type Mesh = ReturnType<typeof fracture>;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
// A single fissure cuts the small central face. Its two tips follow the
// actual vertices shared by adjacent shards, independent of aspect ratio.
export function transmittedLight(mesh: Mesh) {
  const { width: w, height: h, hub, rays } = mesh;
  const s = Math.min(w, h);
  const x = w * 0.5 + s * 0.011,
    y = h * 0.415 - s * 0.012;
  let seed = 2177;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const at = (a: number, b: number): XY => [x + s * a, y + s * b];
  const center = at(0, 0);
  function split(p: XY, q: XY, d = 3): XY[] {
    if (!d) return [q];
    const f = 0.32 + 0.35 * rand(),
      k = (rand() - 0.5) * 0.29;
    const m: XY = [mix(p[0], q[0], f) - (q[1] - p[1]) * k, mix(p[1], q[1], f) + (q[0] - p[0]) * k];
    return [...split(p, m, d - 1), ...split(m, q, d - 1)];
  }
  const joins = [
    at(-0.002, -0.009),
    at(0.011, -0.014),
    at(0.008, -0.006),
    at(0.013, 0.003),
    at(0.001, 0.004),
    at(-0.008, 0.005),
  ];
  const power = [0.46, 0.37, 1, 0.26, 0.61, 0.93];
  const delays = [0.027, 0.091, 0.01, 0.049, 0.095, 0];
  const tracks = hub.map((target, i) => {
    const a = joins[i],
      r = rays[i * 3 + 1];
    const path = [
      center,
      ...split(center, a, 2),
      ...split(a, target),
      ...r.tipLine.slice(0, -1).reverse(),
      ...r.middleLine.slice(0, -1).reverse(),
    ];
    let distance = 0;
    return path
      .slice(1)
      .map((q, j) => {
        const p = path[j],
          from = distance;
        distance += Math.hypot(q[0] - p[0], q[1] - p[1]) / s;
        return { p, q, from, to: distance, detail: 0.57 + 0.49 * rand(), k: power[i] };
      })
      .filter((t) => t.from < 0.33);
  });
  // Bake scattering from the narrow gaps, with separate near and far
  // penumbras. The long rays share the same aperture as the silver edge.
  function raysFrom(a: number, spread: number, reach: number, offset: XY, tint: string) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(256, Math.round(s * 0.64));
    const g = c.getContext('2d')!,
      r = c.width / 0.64;
    g.translate(c.width / 2, c.height / 2);
    g.scale(r, r);
    g.translate((offset[0] - x) / s, (offset[1] - y) / s);
    g.rotate(a);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 56; i++) {
      const angle = (rand() - 0.5) * spread;
      const near = (rand() - 0.5) * 0.006;
      const len = reach * (0.39 + 0.61 * rand()) * (1 - 0.7 * Math.abs(angle / spread));
      const width = i < 7 ? 0.016 + 0.045 * rand() : 0.0008 + 0.009 * rand() ** 3;
      g.save();
      g.rotate(angle);
      const l = g.createLinearGradient(0, 0, len, 0);
      l.addColorStop(0, '#f7feff');
      l.addColorStop(0.14, '#c2edffdc');
      l.addColorStop(0.35, tint + '8e');
      l.addColorStop(0.66, tint + '26');
      l.addColorStop(1, tint + '00');
      g.fillStyle = l;
      g.globalAlpha = i < 7 ? 0.11 : 0.048 + 0.19 * rand() ** 3;
      g.beginPath();
      g.moveTo(0, near - 0.0014);
      g.lineTo(len, near - width);
      g.lineTo(len, near + width);
      g.lineTo(0, near + 0.0014);
      g.fill();
      g.restore();
    }
    const out = document.createElement('canvas');
    out.width = out.height = c.width;
    const blur = out.getContext('2d')!;
    for (const [radius, level] of [
      [0.009, 0.56],
      [0.0009, 0.81],
    ]) {
      blur.filter = 'blur(' + Math.max(0.65, radius * r) + 'px)';
      blur.globalCompositeOperation = 'lighter';
      blur.globalAlpha = level;
      blur.drawImage(c, 0, 0);
    }
    return out;
  }
  const curtains = [
    { map: raysFrom(-0.46, 0.46, 0.293, joins[2], '#69caff'), gain: 0.76 },
    { map: raysFrom(2.91, 0.31, 0.24, joins[5], '#90c7ff'), gain: 0.64 },
    { map: raysFrom(1.97, 0.19, 0.156, joins[4], '#997fff'), gain: 0.45 },
    { map: raysFrom(-2.17, 0.56, 0.12, joins[0], '#829dff'), gain: 0.31 },
  ];
  return (g: CanvasRenderingContext2D, progress: number, t: number, tension: number, release: number) => {
    if (progress < 0.605) return;
    const reveal = smooth((progress - 0.605) / 0.058);
    const fade = 1 - smooth(release / 0.105);
    const flash = Math.exp(-(((progress - 0.652) / 0.024) ** 2));
    const swell = 0.76 + 0.105 * Math.sin(1.4 * t + 0.5) + 0.06 * Math.sin(2.17 * t);
    const energy = fade * reveal * (swell + 0.32 * flash + 0.35 * tension);
    const flow = smooth((progress - 0.625) / 0.315);
    g.save();
    function glow(u: number, v: number, rx: number, ry: number, angle: number, alpha: number, color: string) {
      g.save();
      g.translate(u, v);
      g.rotate(angle);
      g.scale(rx * s, ry * s);
      const l = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      l.addColorStop(0, '#f6ffff');
      l.addColorStop(0.085, '#b2eeffdf');
      l.addColorStop(0.29, color + '6d');
      l.addColorStop(0.58, color + '1b');
      l.addColorStop(1, color + '00');
      g.globalAlpha = clamp(alpha);
      g.fillStyle = l;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    glow(x, y, 0.201, 0.096, -0.34, 0.36 * energy, '#4568ff');
    glow(x, y, 0.102, 0.044, -0.26, 0.54 * energy, '#379dff');
    curtains.forEach(({ map, gain }, i) => {
      const size = s * 0.64 * (0.51 + 0.42 * reveal + 0.18 * flash + 0.04 * Math.sin(t * 1.25 + i * 5));
      g.globalAlpha = clamp(energy * gain * (0.96 + 0.16 * Math.sin(1.09 * t + i * 2)));
      g.drawImage(map, x - size / 2, y - size / 2, size, size);
    });
    g.lineCap = 'round';
    g.lineJoin = 'round';
    tracks.forEach((track, i) => {
      const front = 0.065 * smooth((progress - 0.607 - delays[i]) / 0.071) + 0.27 * flow;
      for (const { p, q, from, to, detail, k } of track) {
        if (front <= from) break;
        const f = clamp((front - from) / (to - from));
        const end: XY = [mix(p[0], q[0], f), mix(p[1], q[1], f)];
        const wave = 0.5 + 0.5 * Math.sin(t * 1.66 - from * 29 + i * 0.68);
        const lift = (0.76 + 0.32 * wave) * detail * k * Math.exp(-from * 16) * (1 - smooth((from - 0.16) / 0.14));
        const bright = energy * lift;
        const thickness = s * (0.00063 + 0.0045 * lift * reveal);
        for (const [ink, width, level] of [
          ['#566cff', 6, 0.1],
          ['#56cdff', 2.5, 0.37],
          ['#e7fdff', 1, 1.75],
        ] as const) {
          g.globalAlpha = clamp(bright * level);
          g.lineWidth = thickness * width;
          g.strokeStyle = ink;
          g.beginPath();
          g.moveTo(...p);
          g.lineTo(...end);
          g.stroke();
        }
      }
    });
    glow(x, y, 0.045, 0.011, -0.29, 0.56 * energy, '#86efff');
    g.restore();
  };
}
