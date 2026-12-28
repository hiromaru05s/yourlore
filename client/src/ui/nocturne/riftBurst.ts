export type Shard = {
  path: Path2D;
  x: number;
  y: number;
  angle: number;
  delay: number;
  spin: number;
  roll: number;
  speed: number;
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// Keep the camera on the impact point. The outer shell is the actual fractured
// sky. The second layer is a volume of smaller splinters behind the shell.
export function flight(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLCanvasElement,
  pieces: Shard[],
  ox: number,
  oy: number,
) {
  const { width: w, height: h } = sheet,
    s = Math.min(w, h);
  let seed = 713;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const debris = Array.from({ length: 465 }, (_, i) => {
    const angle = random() * Math.PI * 2;
    return {
      angle,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      delay: random() ** 2 * 0.39,
      depth: 0.34 + random() * 0.61,
      reach: 0.12 + random() ** 1.6 * 0.86,
      spin: (random() - 0.5) * 15,
      roll: random() * 6,
      aspect: 0.11 + random() * 0.46,
      size: i < 139 ? 0.012 + 0.093 * random() ** 2 : 0.0007 + random() * 0.002,
      offset: random() - 0.5,
    };
  });
  const voidLight = ctx.createRadialGradient(ox, oy, 0, ox, oy, Math.hypot(w, h) * 0.65);
  voidLight.addColorStop(0, '#828ffc');
  voidLight.addColorStop(0.08, '#324b99');
  voidLight.addColorStop(0.32, '#151948');
  voidLight.addColorStop(0.7, '#060821');
  voidLight.addColorStop(1, '#010314');
  const flare = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
  flare.addColorStop(0, '#ffffff');
  flare.addColorStop(0.09, '#c6ffff');
  flare.addColorStop(0.19, '#8fedffb0');
  flare.addColorStop(0.46, '#267cfc3c');
  flare.addColorStop(1, '#6b4aff00');
  let reflection: CanvasPattern | null = null;
  const cut = ctx.createLinearGradient(-0.8, -0.6, 0.68, 0.75);
  cut.addColorStop(0, '#cfedff');
  cut.addColorStop(0.09, '#26386f');
  cut.addColorStop(0.36, '#080b2d');
  cut.addColorStop(0.48, '#2a488e');
  cut.addColorStop(0.52, '#c0ffff');
  cut.addColorStop(0.54, '#404197');
  cut.addColorStop(0.83, '#080921');
  cut.addColorStop(1, '#898ce7');
  const blade = new Path2D();
  blade.moveTo(-0.9, 0);
  blade.lineTo(0.53, -0.63);
  blade.lineTo(1, 0.23);
  blade.lineTo(0.27, 0.52);
  blade.closePath();
  const facet = new Path2D();
  facet.moveTo(-0.9, 0);
  facet.lineTo(0.53, -0.63);
  facet.lineTo(0.27, 0.52);
  facet.closePath();
  return (t: number) => {
    reflection ??= ctx.createPattern(sheet, 'repeat');
    const veil = 1 - ease((t - 0.46) / 0.36);
    ctx.save();
    ctx.globalAlpha = veil;
    ctx.fillStyle = voidLight;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(ox, oy);
    ctx.globalCompositeOperation = 'lighter';
    const zoom = Math.hypot(w, h) / s + t * t * 2;
    ctx.globalAlpha = 0.49 * veil;
    ctx.save();
    ctx.rotate(-0.58 + t * 0.27);
    ctx.scale(zoom, zoom);
    ctx.drawImage(sheet, -ox, -oy);
    ctx.restore();
    // The advancing front opens a bright, narrow slit behind the glass.
    const flash = 1 - ease((t - 0.05) / 0.42);
    ctx.fillStyle = flare;
    ctx.globalAlpha = flash;
    const pulse = 0.34 + 0.87 * ease(t / 0.16);
    ctx.scale(pulse, pulse);
    ctx.fillRect(-s, -s, 2 * s, 2 * s);
    ctx.scale(2.8, 0.059);
    ctx.fillRect(-s, -s, 2 * s, 2 * s);
    ctx.restore();
    for (const { path, x, y, angle, delay, spin, roll, speed } of pieces) {
      const u = Math.max(0, t - delay) * speed;
      if (u > 0.73) continue;
      const k = 1 - Math.exp(-3.3 * u),
        tilt = spin * k * 1.56;
      const z = 1 / (1 - 0.84 * u);
      const travel = s * (0.54 * k + u * u);
      const a = 1 - ease((u - 0.32) / 0.41);
      const nx = ox + (x - ox + Math.cos(angle) * travel) * z,
        ny = oy + (y - oy + Math.sin(angle) * travel) * z + s * u * u * 0.32;
      ctx.save();
      ctx.translate(nx, ny);
      ctx.rotate(angle + roll * k);
      ctx.scale(z * Math.cos(tilt), z);
      ctx.rotate(-angle);
      ctx.translate(-x, -y);
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#8bbdff';
      ctx.lineWidth = 1 + s * 0.009 * Math.abs(Math.sin(tilt));
      ctx.stroke(path);
      ctx.fillStyle = reflection ?? '#0c1231';
      ctx.fill(path);
      // Tilt changes the reflected field and exposes the silver bevel.
      const spec = Math.abs(Math.sin(tilt * 1.34)) ** 16;
      const shine = ctx.createLinearGradient(x - s * 0.18, y - s * 0.15, x + s * 0.18, y + s * 0.15);
      shine.addColorStop(0, '#030920');
      shine.addColorStop(0.42, '#21225a');
      shine.addColorStop(0.47, '#9ff6ff');
      shine.addColorStop(1, '#334196');
      ctx.globalAlpha = a * (0.5 * Math.abs(Math.sin(tilt)) + 0.48 * spec);
      ctx.fillStyle = shine;
      ctx.fill(path);
      ctx.globalAlpha = a * spec * 0.8;
      ctx.fillStyle = '#dbf7ff';
      ctx.fill(path);
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#edffff';
      ctx.stroke(path);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(ox, oy);
    for (const p of debris) {
      const u = (t - p.delay) / p.depth;
      if (u < 0 || u >= 1) continue;
      const depth = 1 / (1 - 0.89 * u);
      const dist = (0.025 + u * p.reach) * s * depth;
      const x = p.dx * dist,
        y = p.dy * dist + s * p.offset * 0.26 * u * u;
      if (Math.abs(x) > w * 0.9 || Math.abs(y) > h) continue;
      const r = p.size * s * depth;
      const a = ease(u / 0.085) * (1 - ease((u - 0.68) / 0.32)) * (1 - ease((t - 0.59) / 0.36));
      ctx.globalAlpha = a;
      if (p.size < 0.01) {
        const trail = 0.013 * depth;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x * (1 - trail), y * (1 - trail));
        ctx.lineWidth = r * 0.65;
        ctx.strokeStyle = p.offset < 0 ? '#c6f9ff' : '#a49cff';
        ctx.stroke();
        continue;
      }
      ctx.save();
      const turn = u * p.spin + p.roll,
        spec = Math.abs(Math.sin(turn)) ** 12;
      ctx.translate(x, y);
      ctx.rotate(p.angle + p.offset * 3 + turn * 0.45);

      if (spec > 0.68) {
        const span = 2.3 * r;
        ctx.save();
        ctx.scale(span / s, span / s);
        ctx.fillStyle = flare;
        ctx.globalAlpha = a * (spec - 0.68) * 1.54;
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.restore();
      }
      ctx.scale(r, r * p.aspect * Math.cos(turn * 0.77));
      ctx.fillStyle = p.offset < 0 ? '#111638' : '#182c5d';
      ctx.fill(blade);
      ctx.globalAlpha = a * (0.55 + 0.42 * spec);
      ctx.fillStyle = cut;
      ctx.fill(blade);
      if (reflection) {
        // Sample different regions of the frozen sky as each facet turns.
        const m = 2 / s;
        reflection.setTransform({ a: m, d: m, e: Math.cos(turn) * 2, f: p.offset * 3 });
        ctx.fillStyle = reflection;
        ctx.globalAlpha = a * 0.65;
        ctx.fill(facet);
      }
      ctx.globalAlpha = a * (0.08 + 0.9 * spec);
      ctx.fillStyle = '#ccfaff';
      ctx.fill(facet);
      ctx.globalAlpha = a * (0.43 + 0.57 * spec);
      ctx.lineWidth = 0.019;
      ctx.strokeStyle = '#e2fcff';
      ctx.stroke(blade);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    reflection?.setTransform();
    ctx.globalAlpha = flash * 0.66;
    ctx.scale(1.4, 0.7);
    ctx.fillStyle = flare;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  };
}
