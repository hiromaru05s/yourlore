// Sample the approved Twin Moons itself. A single erosion time field drives
// the holes, their incandescent boundaries and the release of the same pixels.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
function prepare(image: HTMLImageElement, canvas: HTMLCanvasElement) {
  const n = 176,
    size = 4 * n,
    mid = size / 2;
  const tile = document.createElement('canvas');
  tile.width = tile.height = n;
  const src = tile.getContext('2d')!;
  src.drawImage(image, 0, 0, n, n);
  const original = src.getImageData(0, 0, n, n);
  const output = src.createImageData(n, n);
  const px = output.data,
    rgba = original.data;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  let seed = 517;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const dust: {
    x: number;
    y: number;
    time: number;
    dx: number;
    dy: number;
    phase: number;
    life: number;
    radius: number;
  }[] = [];
  const ice = new Float32Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (!rgba[i * 4 + 3]) continue;
      const u = x / n - 0.5,
        v = y / n - 0.5;
      // Branches advance inward from the rim, opening islands on either crescent.
      const angle = Math.atan2(v, u);
      const fold =
        0.079 * Math.sin(15 * u + Math.sin(11 * v) * 1.8) +
        0.064 * Math.cos(v * 19 - u * 8) +
        0.046 * Math.sin(42 * u + 32 * v) +
        0.035 * Math.sin(65 * v - 43 * u);
      const time = clamp(0.58 - 0.83 * Math.hypot(u, v) - 0.23 * u - 0.15 * v + fold + 0.09 * (random() - 0.5));
      ice[i] = time;
      if (random() > 0.12 || rgba[i * 4 + 3] < 80) continue;
      const a = angle + 0.68 * (random() - 0.5);
      const spark = random();
      dust.push({
        x: mid + u * n,
        y: mid + v * n,
        time,
        dx: Math.cos(a) * (0.13 + random() * 0.63) + 0.42,
        dy: Math.sin(a) * 0.53 - 0.57 - random() * 0.36,
        phase: random() * 6.28,
        life: 0.36 + random() * 0.38,
        radius: 1 + spark ** 5 * 5.8,
      });
    }
  return (t: number) => {
    const front = t * 1.18 - 0.05;
    for (let i = 0; i < ice.length; i++) {
      const p = i * 4;
      if (!rgba[p + 3]) continue;
      const d = ice[i] - front;
      if (d < 0) {
        px[p + 3] = 0;
        continue;
      }
      const heat = smooth((0.115 - d) / 0.115) * smooth(t * 12);
      px[p] = rgba[p] + heat * 162;
      px[p + 1] = rgba[p + 1] + heat * 225;
      px[p + 2] = rgba[p + 2] + heat * 255;
      px[p + 3] = rgba[p + 3];
    }
    src.putImageData(output, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(tile, mid - n / 2, mid - n / 2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const d of dust) {
      const f = (front - d.time) / d.life;
      if (f < 0 || f >= 1) continue;
      const flow = f * (1.42 - 0.42 * f),
        wave = Math.sin(f * 6 + d.phase);
      const x = d.x + n * (d.dx * flow + 0.13 * f * wave),
        y = d.y + n * (d.dy * flow + 0.08 * f * Math.cos(d.phase + f * 4));
      const r = d.radius * (1 - f ** 2) * (0.78 + 0.27 * wave);
      ctx.globalAlpha = (1 - smooth((f - 0.4) / 0.6)) * (1 - smooth((t - 0.78) / 0.22));
      ctx.fillStyle = wave > 0.25 ? '#e9ffff' : '#97dfff';
      ctx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      if (d.radius > 4.8) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - r * 1.55, y - 0.55, r * 3.1, 1.1);
        ctx.fillRect(x - 0.55, y - r * 1.55, 1.1, r * 3.1);
      }
    }
    ctx.restore();
  };
}

export async function dissolveMark(dial: HTMLElement, signal: AbortSignal, reduced: MediaQueryList) {
  const img = dial.querySelector('img');
  if (!img?.naturalWidth || reduced.matches || document.hidden || signal.aborted) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'rift-mana';
  const paint = prepare(img, canvas);
  paint(0);
  dial.append(canvas);
  img.style.visibility = 'hidden';
  try {
    await new Promise<void>((resolve) => {
      const zero = performance.now();
      let frame = 0;
      const finish = () => {
        cancelAnimationFrame(frame);
        signal.removeEventListener('abort', finish);
        document.removeEventListener('visibilitychange', finish);
        reduced.removeEventListener('change', finish);
        resolve();
      };
      const tick = (now: number) => {
        const f = clamp((now - zero) / 640);
        if (f === 1 || !dial.isConnected) return finish();
        try {
          paint(f);
        } catch {
          return finish();
        }
        frame = requestAnimationFrame(tick);
      };
      signal.addEventListener('abort', finish);
      document.addEventListener('visibilitychange', finish);
      reduced.addEventListener('change', finish);
      frame = requestAnimationFrame(tick);
    });
  } finally {
    canvas.remove();
  }
}
