// One pane, cut into cells at the instant the HOME destination is ready.
// The pre-fracture sky is also the texture on every moving fragment.
type V = [number, number];
const tau = Math.PI * 2;
const bound = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => bound(n) ** 2 * (3 - 2 * bound(n));
function randomSequence() {
  let state = 87342;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function bisect(poly: V[], center: V, other: V): V[] {
  const x = other[0] - center[0],
    y = other[1] - center[1];
  const mid = (x * (center[0] + other[0]) + y * (center[1] + other[1])) * 0.5;
  const side = ([a, b]: V) => x * a + y * b - mid;
  const result: V[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length],
      da = side(a),
      db = side(b);
    if (da <= 0) result.push(a);
    if (da > 0 !== db > 0)
      result.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
  });
  return result;
}
function cracks(w: number, h: number) {
  const rand = randomSequence(),
    x = w * 0.5,
    y = h * 0.43;
  const points: V[] = [];
  for (let i = 0; i < 82; i++) {
    const a = rand() * tau,
      d = 0.014 + 0.54 * rand() ** 1.8;
    points.push(i < 48 ? [x + Math.cos(a) * w * d, y + Math.sin(a) * h * d] : [rand() * w, rand() * h]);
  }
  return points.map((c, i) => {
    let poly: V[] = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
    for (const p of points) if (c !== p) poly = bisect(poly, c, p);
    const path = new Path2D();
    poly.forEach(([u, v], j) => (j ? path.lineTo(u, v) : path.moveTo(u, v)));
    path.closePath();
    const dx = c[0] - x,
      dy = c[1] - y;
    return {
      path,
      dx,
      dy,
      x: c[0],
      y: c[1],
      delay: 0.04 + 0.27 * Math.hypot(dx / w, dy / h) + rand() * 0.04,
      axis: rand() * tau,
      roll: (rand() - 0.5) * 3,
      spin: (i % 2 ? -1 : 1) * (0.9 + rand() * 4),
      speed: 0.48 + rand() * 1.5,
    };
  });
}

function firmament(w: number, h: number) {
  const plate = document.createElement('canvas');
  plate.width = w;
  plate.height = h;
  const ctx = plate.getContext('2d')!,
    random = randomSequence(),
    s = Math.min(w, h),
    cx = w * 0.5,
    cy = h * 0.43;
  ctx.fillStyle = '#03030e';
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  function bloom(x: number, y: number, rx: number, ry: number, tint: string, alpha: number, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, tint);
    g.addColorStop(0.35, tint + '5c');
    g.addColorStop(1, tint + '00');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  bloom(cx, cy, w * 0.61, h * 0.72, '#352695', 0.59);
  bloom(cx, cy, s * 0.72, s * 0.3, '#324dce', 0.4, -0.52);
  for (let i = 0; i < 265; i++) {
    const d = random() - 0.5;
    const x = cx + w * d,
      y = cy - h * d * 0.74 + s * ((random() - 0.5) * 0.24 + 0.038 * Math.sin(d * 22));
    const size = (0.03 + random() * 0.28) * s;
    bloom(
      x,
      y,
      size,
      size * (0.11 + random() * 0.5),
      d < 0 ? '#7821dd' : '#2056fb',
      random() * 0.062,
      -0.48 + random() * 0.26,
    );
  }
  for (let i = 0; i < 2900; i++) {
    const x = w * random(),
      y = h * random(),
      r = s * (0.00022 + 0.0013 * random() ** 6);
    ctx.fillStyle = i % 4 ? '#b6caff' : '#f8d8ff';
    ctx.globalAlpha = 0.1 + random() ** 3 * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
    if (i % 71 === 0) {
      bloom(x, y, r * 14, r * 14, '#a287ff', 0.58);
      bloom(x, y, r * 2, r * 12, '#e0eaff', 0.84);
      bloom(x, y, r * 8, r * 1.3, '#a8dbff', 0.8);
    }
  }
  ctx.globalAlpha = 1;
  // Two reflected faults curve through the same observation point.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side, side);
    for (let i = 0; i < 34; i++) {
      const a = random();
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, s * (0.31 + a * 0.32));
      ctx.bezierCurveTo(-0.37 * s, 0.36 * s, -0.54 * s, -s * (0.02 + a * 0.12), -0.125 * s, -0.035 * s);
      ctx.bezierCurveTo(-s * 0.05, -s * 0.019, s * 0.055, -0.006 * s, 0.19 * s, -0.085 * s);
      ctx.lineWidth = (i % 4 === 0 ? 0.002 : 0.00065) * s;
      ctx.strokeStyle = side > 0 ? '#bf75ff' : '#72cbff';
      ctx.globalAlpha = 0.018 + random() * 0.1;
      ctx.stroke();
    }
    ctx.restore();
  }
  bloom(cx, cy, 0.005 * s, 0.89 * h, '#a0c5ff', 0.48);
  bloom(cx, cy, s * 0.54, s * 0.003, '#d09eff', 0.84);
  bloom(cx, cy, s * 0.32, s * 0.32, '#af8fff', 0.43);
  return plate;
}
export function riftPane(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(2350000 / (innerWidth * innerHeight)));
  const w = (canvas.width = Math.max(1, Math.round(innerWidth * ratio)));
  const h = (canvas.height = Math.max(1, Math.round(innerHeight * ratio)));
  const sheet = firmament(w, h);
  const pieces = cracks(w, h);
  function draw(t: number) {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (t < 0.19) ctx.drawImage(sheet, 0, 0);
    for (const item of pieces) {
      const { x, y, path, dx, dy, roll, axis, spin, speed, delay } = item;
      const u = bound((t - delay - 0.07) / 0.78);
      const burst = u * u * (2.5 - 1.5 * u);
      const light = ease((t - delay + 0.11) / 0.13) * (1 - ease((t - delay - 0.02) / 0.21));
      ctx.save();
      if (u > 0 || t >= 0.19) {
        // Tilt a solid plate around a local axis. Its projected thickness
        // remains visible for the two frames when it crosses edge-on.
        const tilt = spin * burst;
        const scale = 1 + burst * (speed - 0.8);
        const travel = burst * speed;
        ctx.translate(
          x + dx * travel * 2 + Math.sin(axis) * w * travel * 0.18,
          y + dy * travel * 2 + h * 0.15 * burst * burst,
        );
        ctx.rotate(roll * burst + axis);
        ctx.scale(scale, scale * Math.cos(tilt));
        ctx.rotate(-axis);
        ctx.translate(-x, -y);
        ctx.globalAlpha = 1 - ease((u - 0.44) / 0.56);
        ctx.strokeStyle = '#828aff';
        ctx.lineWidth = 1 + 5 * Math.abs(Math.sin(tilt));
        ctx.stroke(path);
        ctx.save();
        ctx.clip(path);
        ctx.drawImage(sheet, 0, 0);
        const flash = Math.pow(Math.abs(Math.sin(tilt)), 12);
        ctx.fillStyle =
          flash > 0.25
            ? 'rgba(221,231,255,' + flash * 0.89 + ')'
            : 'rgba(18,8,56,' + Math.abs(Math.sin(tilt)) * 0.52 + ')';
        ctx.fill(path);
        ctx.restore();
      }
      ctx.lineJoin = 'round';
      ctx.lineWidth = ratio * (0.6 + light * 0.68);
      ctx.strokeStyle = 'rgba(198,222,255,' + (0.028 + 0.94 * light + 0.32 * u) + ')';
      if (light > 0.06) {
        ctx.shadowBlur = ratio * 9;
        ctx.shadowColor = spin < 0 ? '#765aff' : '#73dfff';
      }
      ctx.stroke(path);
      ctx.restore();
    }
  }
  draw(0);
  return draw;
}
