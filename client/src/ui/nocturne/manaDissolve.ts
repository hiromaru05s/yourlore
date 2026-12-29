// A release time for every opaque pixel of Twin Moons. Erode the real contour
// (including interior cutouts), then perforate the two crescents and the eye.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

function prepare(image: HTMLImageElement, canvas: HTMLCanvasElement) {
  const n = 192,
    size = n * 4,
    mid = size / 2;
  const tile = document.createElement('canvas');
  tile.width = tile.height = n;
  const src = tile.getContext('2d', { willReadFrequently: true })!;
  src.drawImage(image, 0, 0, n, n);
  const original = src.getImageData(0, 0, n, n);
  const output = src.createImageData(n, n);
  const px = output.data,
    rgba = original.data;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  let seed = 517;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const edge = new Float32Array(n * n);
  const release = new Float32Array(n * n);
  for (let i = 0; i < edge.length; i++) {
    if (rgba[i * 4 + 3] > 80 && i >= n && i % n) edge[i] = 1 + Math.min(edge[i - 1], edge[i - n]);
  }
  for (let i = edge.length - n - 1; i >= 0; i--)
    edge[i] = Math.min(edge[i], 1 + Math.min(edge[i + 1], edge[i + n]));
  // Different scales keep the fronts ragged without turning the mark into static.
  const grid = Float32Array.from({ length: 128 * 128 }, () => random() - 0.5);
  function noise(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y),
      i = a + b * 128;
    const u = smooth(x - a),
      v = smooth(y - b);
    return (grid[i] * (1 - u) + grid[i + 1] * u) * (1 - v) + (grid[i + 128] * (1 - u) + grid[i + 129] * u) * v;
  }
  const fires = [
    [0.26, 0.32, 0.18],
    [0.62, 0.21, 0.24],
    [0.83, 0.57, 0.16],
    [0.48, 0.55, 0.3],
    [0.32, 0.79, 0.25],
    [0.71, 0.74, 0.36],
    [0.15, 0.59, 0.33],
    [0.51, 0.41, 0.44],
  ];
  const dust = [];
  let last = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      if (!rgba[i * 4 + 3]) continue;
      const u = x / n,
        v = y / n;
      const fold =
        0.32 * noise(u * 10, v * 10) +
        0.135 * noise(u * 23, v * 23) +
        0.071 * noise(u * 47, v * 47) +
        0.037 * noise(u * 103, v * 103);
      let time = 0.24 + edge[i] / 23 + 0.32 * noise(u * 5, v * 5);
      let direction = Math.atan2(v - 0.5, u - 0.5);
      for (const [fx, fy, at] of fires) {
        const burn = at + 2.5 * Math.hypot(u - fx, v - fy);
        if (burn >= time) continue;
        time = burn;
        direction = Math.atan2(fy - v, fx - u);
      }
      release[i] = Math.max(0.096, time + fold);
      last = Math.max(last, release[i]);
      if (rgba[i * 4 + 3] < 72 || random() > (edge[i] <= 2 ? 0.34 : 0.086)) continue;
      const angle = direction + (random() - 0.5) * 2.9;
      const speed = 0.11 + random() ** 2 * 0.71;
      const mote = random();
      dust.push({
        x: mid + x - n * 0.5,
        y: mid + y - n * 0.5,
        i,
        early: edge[i] <= 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.055,
        lift: 0.04 + 0.38 * random(),
        curl: (random() - 0.5) * 0.21,
        phase: random() * 6.28,
        life: 0.32 + 0.61 * random(),
        r: 1.05 + mote ** 3 * 4.1,
        flake: mote > 0.935,
      });
    }
  // Keep fine flecks from monopolising the last few frames. The inner
  // islands burn through at different times, leaving separate torn tips.
  for (let i = 0; i < release.length; i++) release[i] = last * (release[i] / last) ** 0.81;
  const sparks = dust.map((d) => {
    const threshold = release[d.i] / last;
    // Stagger edge shedding across the entire lead-in. Interior specks
    // detach from the advancing holes at their exact erosion threshold.
    const at = d.early ? Math.min(threshold, 0.052 + (threshold - 0.052) * random()) : threshold;
    return { ...d, at, born: -1 };
  });
  return (t: number, age: number, melt: number) => {
    ctx.clearRect(0, 0, size, size);
    if (t < 1) {
      for (let i = 0; i < release.length; i++) {
        const p = i * 4;
        if (!rgba[p + 3]) continue;
        const left = release[i] / last - t;
        const heat = smooth(1 - left / (0.046 + 0.058 * melt)) * smooth(t * 14);
        px[p] = rgba[p] + heat * 224;
        px[p + 1] = rgba[p + 1] + heat * 244;
        px[p + 2] = rgba[p + 2] + heat * 255;
        px[p + 3] = rgba[p + 3] * smooth(left / (0.018 + 0.066 * melt));
      }
      src.putImageData(output, 0, 0);
      ctx.drawImage(tile, mid - n / 2, mid - n / 2);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const d of sparks) {
      // Faster erosion releases more motes, but cannot accelerate ones
      // that already left the surface. Seed a little drift on frame one.
      if (t < d.at) continue;
      if (d.born < 0) d.born = age;
      const elapsed = age - d.born + Math.max(0, 0.095 - d.at) * 1200;
      const f = elapsed / (d.life * 750);
      if (f >= 1) continue;
      const flow = 1 - (1 - f) ** 1.65,
        wave = Math.sin(f * 6 + d.phase);
      const x = d.x + n * (d.vx * flow + f * d.curl * wave);
      const y = d.y + n * (d.vy * flow - f * f * d.lift + f * d.curl * Math.cos(d.phase + f * 4));
      const r = d.r * (1 - 0.68 * f * f);
      ctx.globalAlpha = (1 - smooth((f - 0.43) / 0.57)) * (0.75 + 0.25 * wave);
      ctx.fillStyle = t < 0.38 || wave > -0.4 ? '#fff' : '#cceaff';
      if (d.flake) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(f * 4 + d.phase);
        ctx.scale(0.44 + 0.56 * Math.abs(wave), 1);
        ctx.beginPath();
        ctx.moveTo(-r, -0.6 * r);
        ctx.lineTo(0.4 * r, -r);
        ctx.lineTo(0.76 * r, 0.15 * r);
        ctx.lineTo(-0.55 * r, 1.24 * r);
        ctx.fill();
        ctx.restore();
      } else ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };
}

// Loading owns the clock. No promise, delay after 100%, or second logo pass.
// Airborne fragments outlive their source and can coexist with the start cue.
export function manaDissolve(dial: HTMLElement) {
  const img = dial.querySelector('img');
  let paint: ReturnType<typeof prepare> | undefined;
  let tail = 0,
    start = 0;
  const canvas = document.createElement('canvas');
  canvas.className = 'rift-mana';
  return (value: number, now: number) => {
    if (!img?.naturalWidth) return;
    if (!paint) {
      if (value >= 1) return;
      paint = prepare(img, canvas);
    }
    if (!start) {
      start = now;
      dial.append(canvas);
      img.style.visibility = 'hidden';
    }
    // Expose white edge motes on the first frame, leaving the interior
    // legible until the individual burn fronts catch up with them.
    const age = now - start;
    // Keep the release tied to the visible meter even on slow transfers.
    // Only the lifetime of each airborne mote uses elapsed time.
    const p = clamp(value / 0.76);
    // Thin the outer rims first. As the holes meet, their softened edges
    // retreat together, leaving just a few isolated silver tips.
    const melt = smooth((p - 0.705) / 0.295) ** 1.65;
    const phase = 0.095 + 0.39 * (1 - (1 - p) ** 1.45) + 0.515 * melt;
    if (p >= 1 && !tail) {
      tail = now;
      canvas.className = 'rift-residue';
    }
    if (tail && now - tail >= 714) {
      canvas.remove();
      return true;
    }
    paint(phase, age, melt);
    return false;
  };
}
