// The same jagged edges guide the growing fracture and cut the sky into solids.
type V = [number, number];
const tau = Math.PI * 2;
const bound = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => bound(n) ** 2 * (3 - 2 * bound(n));
function fracture(w: number, h: number) {
  let state = 157;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const s = Math.min(w, h),
    ox = w * 0.5,
    oy = h * 0.43,
    n = 19;
  const cracks: { line: V[]; start: number; end: number; weight: number }[] = [];
  function split(a: V, b: V, start: number, end: number, weight: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const line = [a];
    const steps = 3 + Math.floor(Math.hypot(dx, dy) / (0.028 * s));
    for (let i = 1; i < steps; i++) {
      const f = (i + rand() * 0.62 - 0.31) / steps;
      const shift = ((rand() - 0.5) * 0.29) / steps + Math.sin(f * Math.PI) * 0.024;
      line.push([a[0] + dx * f - dy * shift, a[1] + dy * f + dx * shift] as V);
    }
    line.push(b);
    cracks.push({ line, start, end, weight });
    return line;
  }
  const spokes = Array.from({ length: n }, (_, i) => {
    const a = ((i + rand() * 0.69) * tau) / n;
    const reach = Math.min(
      (w * 0.5) / Math.abs(Math.cos(a)),
      (h * (Math.sin(a) < 0 ? 0.43 : 0.57)) / Math.abs(Math.sin(a)),
    );
    const start = i % 3 === 0 ? rand() * 0.042 : 0.035 + rand() * 0.32;
    const times = [0, 0.066, 0.204, 0.472, 0.72, 1].map((t) => start + (0.51 + rand() * 0.06) * t);
    const dots: V[] = [[ox, oy]];
    for (const f of [0.098, 0.228, 0.436, 0.71, 1.68]) {
      const r = f > 1 ? Math.hypot(w, h) : reach * f * (0.81 + rand() * 0.32),
        angle = a + (rand() - 0.5) * 0.109;
      dots.push([ox + r * Math.cos(angle), oy + r * Math.sin(angle)]);
    }
    const power = i % 3 === 0 ? 1 : 0.26 + rand() * 0.41;
    const rays = dots
      .slice(1)
      .map((v, j) => split(dots[j], v, times[j], times[j + 1], power * (1.05 - rand() * 0.33)));
    return { rays, dots, times };
  });
  const seams = spokes.map(({ dots, times }, i) =>
    dots.map((v, j) => {
      const to = spokes[(i + 1) % n],
        t = Math.min(times[j], to.times[j]);
      const start = Math.min(0.87, t + 0.035 + rand() * 0.115);
      return j === 0 ? [v] : split(v, to.dots[j], start, start + 0.115, 0.13 + rand() ** 2 * 0.49);
    }),
  );
  const pieces = spokes.flatMap((spoke, i) =>
    spoke.rays.map((edge, j) => {
      const next = spokes[(i + 1) % n];
      const vertices = [
        ...edge,
        ...seams[i][j + 1],
        ...next.rays[j].slice().reverse(),
        ...seams[i][j].slice().reverse(),
      ];
      const path = new Path2D();
      vertices.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
      path.closePath();
      const x = vertices.reduce((sum, v) => sum + v[0], 0) / vertices.length;
      const y = vertices.reduce((sum, v) => sum + v[1], 0) / vertices.length;
      const dx = x - ox,
        dy = y - oy,
        angle = Math.atan2(dy, dx);
      return {
        path,
        x,
        y,
        dx,
        dy,
        angle,
        delay: j * 0.016 + rand() * 0.027,
        spin: (rand() > 0.5 ? 1 : -1) * (1.6 + rand() * 3.1),
        roll: (rand() - 0.5) * 1.58,
        speed: 0.64 + rand() * 0.95,
      };
    }),
  );
  return { cracks, pieces };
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
    oy = h * 0.43;
  const { cracks, pieces } = fracture(w, h);
  const sheet = document.createElement('canvas');
  sheet.width = w;
  sheet.height = h;
  const sky = sheet.getContext('2d')!;
  const light = document.createElement('canvas');
  light.width = Math.ceil(w / 5);
  light.height = Math.ceil(h / 5);
  const haze = light.getContext('2d')!;
  const image = new Image();
  image.src = '/art/home/rift/sky.webp';
  let baked = false;
  function cosmos() {
    // Full-resolution bake of HOME's strata shader. Match its viewport anchor.
    baked = !!image.naturalWidth;
    sky.fillStyle = '#06051a';
    sky.fillRect(0, 0, w, h);
    if (baked) {
      const dw = Math.max(w, (h * 16) / 9),
        dh = (dw * 9) / 16;
      sky.drawImage(image, (w - dw) * (w < h ? 0.52 : 0.621), (h - dh) * 0.456, dw, dh);
    }
    const pool = sky.createRadialGradient(ox, oy, 0, ox, oy, s * 0.55);
    pool.addColorStop(0, '#8489ff55');
    pool.addColorStop(0.39, '#382c9761');
    pool.addColorStop(1, '#16074700');
    sky.fillStyle = pool;
    sky.fillRect(0, 0, w, h);
    let seed = 121;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 660; i++) {
      const x = rand() * w,
        y = rand() * h,
        r = s * (0.00036 + 0.0013 * rand() ** 5);
      if (i < 22) {
        const halo = sky.createRadialGradient(x, y, 0, x, y, r * 13);
        halo.addColorStop(0, '#ebffffdc');
        halo.addColorStop(0.16, '#80beff82');
        halo.addColorStop(1, '#6635e000');
        sky.fillStyle = halo;
        sky.fillRect(x - r * 13, y - r * 13, 26 * r, 26 * r);
      }
      sky.fillStyle = i % 3 ? '#b9d8ff89' : '#f7e3ffba';
      sky.beginPath();
      sky.arc(x, y, r, 0, tau);
      sky.fill();
    }
  }
  cosmos();
  function exposure(f: number, hold: number) {
    const release = ease((f - 0.33) / 0.62) + hold * 0.56;
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    const glints: V[] = [];
    for (const { line, start, end, weight } of cracks) {
      if (f <= start) continue;
      const p = bound((f - start) / (end - start)) * (line.length - 1);
      const path = paths[weight > 0.66 ? 2 : weight > 0.32 ? 1 : 0];
      path.moveTo(...line[0]);
      for (let i = 1; i <= p; i++) path.lineTo(...line[i]);
      const j = Math.floor(p),
        a = line[j],
        b = line[j + 1];
      if (b) path.lineTo(a[0] + (b[0] - a[0]) * (p - j), a[1] + (b[1] - a[1]) * (p - j));
      if (weight > 0.66 && end < f && start > 0.08) glints.push(a);
    }
    haze.clearRect(0, 0, light.width, light.height);
    haze.save();
    haze.scale(0.2, 0.2);
    for (const [i, path] of paths.entries()) {
      const gain = [0.16, 0.49, 1][i];
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#02061ede';
      ctx.lineWidth = ratio * (1.3 + gain * 3);
      ctx.stroke(path);
      ctx.strokeStyle = 'rgba(195,225,255,' + Math.min(1, 0.32 + gain * 0.53 + release * 0.48) + ')';
      ctx.lineWidth = ratio * (0.49 + gain * (0.56 + release * 1.12));
      ctx.stroke(path);
      if (release) {
        haze.strokeStyle = 'rgba(126,173,255,' + gain * 0.43 + ')';
        haze.lineWidth = (7 + gain * 9) * ratio;
        haze.stroke(path);
      }
    }
    haze.restore();
    if (!release) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, release * 0.87);
    ctx.filter = 'blur(' + Math.max(3, s * 0.008) + 'px)';
    ctx.drawImage(light, 0, 0, w, h);
    ctx.filter = 'none';
    for (const [x, y] of glints) {
      const r = s * (0.022 + 0.039 * release) * (0.62 + 0.38 * Math.sin(x));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, '#fffffff7');
      g.addColorStop(0.09, '#c5ebffbe');
      g.addColorStop(0.35, '#669fff46');
      g.addColorStop(1, '#626afa00');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }
  let previous = 0;
  function draw(f: number, burst = 0) {
    if (baked && !burst && f > 0 && f < 1 && Math.abs(previous - f) < 0.006) return;
    previous = f;
    if (!baked && image.naturalWidth && !burst) cosmos();
    ctx.clearRect(0, 0, w, h);
    const t = (burst - 0.172) / 0.828;
    if (t <= 0) {
      ctx.drawImage(sheet, 0, 0);
      if (f > 0) exposure(f, ease(burst / 0.172));
    } else {
      for (const item of pieces) {
        const { path, x, y, dx, dy, angle, delay, roll, spin, speed } = item;
        const u = bound((t - delay) / 0.78);
        if (u >= 1) continue;
        const k = u * (1.5 - 0.5 * u),
          tilt = k * spin;
        const scale = 1 + speed * k * 0.56,
          travel = k * speed;
        ctx.save();
        ctx.translate(
          x + (dx * 0.68 + Math.cos(angle) * s * 0.54) * travel,
          y + (dy * 0.68 + Math.sin(angle) * s * 0.54) * travel + s * 0.34 * u * u,
        );
        ctx.rotate(roll * k + angle);
        ctx.scale(scale * Math.cos(tilt), scale);
        ctx.rotate(-angle);
        ctx.translate(-x, -y);
        ctx.globalAlpha = 1 - ease((u - 0.47) / 0.53);
        ctx.strokeStyle = '#87adff';
        ctx.lineWidth = ratio * (1.1 + 4.4 * Math.abs(Math.sin(tilt)));
        ctx.stroke(path);
        ctx.save();
        ctx.clip(path);
        ctx.drawImage(sheet, 0, 0);
        const flash = Math.pow(Math.abs(Math.sin(tilt * 1.65)), 16);
        ctx.fillStyle = 'rgba(178,200,255,' + (0.6 * flash + 0.12 * Math.abs(Math.sin(tilt))) + ')';
        ctx.fill(path);
        ctx.restore();
        ctx.lineWidth = ratio * (0.8 + 1.65 * (1 - ease(t * 4)));
        ctx.strokeStyle = 'rgba(244,251,255,' + (0.4 + 0.6 * (1 - ease(t * 4))) + ')';
        ctx.stroke(path);
        ctx.restore();
      }
    }
    // The light behind the cracks persists briefly as their edges separate.
    if (t>0 && t<.14) {
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=.8*(1-ease(t/.14));
      ctx.filter='blur('+Math.max(4,s*.012)+'px)';
      ctx.drawImage(light,0,0,w,h);
      ctx.restore();
    }
    if (burst > 0) {
      const peak = ease(burst / 0.205) * (1 - ease((burst - 0.205) / 0.27));
      if (!peak) return;
      const b = ctx.createRadialGradient(ox, oy, 0, ox, oy, s * 0.84);
      b.addColorStop(0, '#ffffff');
      b.addColorStop(0.12, '#dbf1ffbf');
      b.addColorStop(0.43, '#8abfff39');
      b.addColorStop(1, '#7161ff00');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = peak;
      ctx.fillStyle = b;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
  draw(0);
  image.onload = () => {
    if (canvas.isConnected && !baked && !canvas.closest('.rift-breaking')) draw(previous);
  };
  return draw;
}
