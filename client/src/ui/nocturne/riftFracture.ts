import type { Point } from './riftCuts';
export type Seam = { line: Point[]; start: number; end: number; power: number };
export type Shard = {
  edge: Point[];
  x: number;
  y: number;
  radius: number;
  delay: number;
  speed: number;
  spin: number;
  roll: number;
  angle: number;
};
export type Fracture = { width: number; height: number; shards: Shard[] };
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

// Build one graph in screen pixels. Every edge is walked in opposite
// directions by its two neighbours, including the small conchoidal chips.
export function fracture(width: number, height: number) {
  let state = 716;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const s = Math.min(width, height);
  const center: Point = [width * 0.5 + s * 0.023, height * 0.415 - s * 0.019];
  const seams: Seam[] = [],
    shards: Shard[] = [];
  // A scored edge can stay intact until the burst. Keep its whole path
  // for the two adjacent prisms, exposing only the advancing crack to
  // the light pass. Always consume the same random samples for the mesh.
  function fissure(a: Point, b: Point, start: number, end: number, power: number, reach = 1) {
    const line: Point[] = [a];
    const split = (p: Point, q: Point, depth: number) => {
      const dx = q[0] - p[0],
        dy = q[1] - p[1];
      if (!depth || Math.hypot(dx, dy) < s * 0.014) {
        line.push(q);
        return;
      }
      const m = lerp(p, q, 0.25 + 0.5 * rand());
      const k = (rand() - 0.5) * (depth > 3 ? 0.14 : 0.25);
      m[0] -= dy * k;
      m[1] += dx * k;
      split(p, m, depth - 1);
      split(m, q, depth - 1);
    };
    split(a, b, 5);
    const tip = Math.round((line.length - 1) * reach);
    if (tip > 0) {
      const timeAt = (i: number) => mix(start, end, i / (line.length - 1));
      // Finish an arrested crack with a hairline, without a bevel or bloom.
      const lip = reach === 1 ? tip : Math.floor(tip * 0.78);
      if (lip) seams.push({ line: reach === 1 ? line : line.slice(0, lip + 1), start, end: timeAt(lip), power });
      if (lip < tip)
        seams.push({ line: line.slice(lip, tip + 1), start: timeAt(lip), end: timeAt(tip), power: 0.19 });
    }
    if (power > 0.39)
      for (let i = 1; i < line.length - 1; i++) {
        if (rand() > 0.16) continue;
        const [x, y] = line[i],
          [px, py] = line[i - 1];
        const dir = Math.atan2(y - py, x - px) + (rand() < 0.5 ? -1 : 1) * (0.41 + rand() * 0.84);
        const span = s * (0.009 + 0.072 * rand() ** 2);
        const branch: Point[] = [line[i]];
        for (let j = 1; j <= 4; j++) {
          const a = dir + (rand() - 0.5) * 0.24;
          branch.push([x + (span * Math.cos(a) * j) / 4, y + (span * Math.sin(a) * j) / 4]);
        }
        const at = mix(start, end, i / (line.length - 1));
        if (i < tip) seams.push({ line: branch, start: at, end: Math.min(1, at + 0.045), power: power * 0.27 });
      }
    return line;
  }
  function shard(...sides: Point[][]) {
    const points = sides.flatMap((side) => side.slice(0, -1));
    // The pivot uses corners, so a densely chipped edge cannot pull it off-centre.
    const x = sides.reduce((n, line) => n + line[0][0], 0) / sides.length;
    const y = sides.reduce((n, line) => n + line[0][1], 0) / sides.length;
    const radius = Math.max(1, ...points.map(([u, v]) => Math.hypot(u - x, v - y)));
    const edge = points.map(([u, v]): Point => [(u - x) / radius, (v - y) / radius]);
    const distance = Math.hypot(x - center[0], y - center[1]) / s;
    shards.push({
      x: x / width,
      y: y / height,
      radius: radius / s,
      edge,
      delay: 0.009 + rand() * 0.045 + Math.min(0.087, distance * 0.109),
      angle: Math.atan2(y - center[1], x - center[0]) + (rand() - 0.5) * 0.47,
      spin: (rand() < 0.5 ? -1 : 1) * (0.73 + rand() * 2.7),
      roll: (rand() - 0.5) * 2.35,
      speed: 0.68 + rand() * 0.76,
    });
  }
  const reverse = (line: Point[]) => line.slice().reverse();
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const perimeter: Point[] = [];
  // Uneven spacing leaves broad quiet faces between fans of narrow splinters.
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % 4];
    const stops = i % 2 === Number(width > height) ? [0, 0.29, 0.78] : [0, 0.16, 0.39, 0.54, 0.62, 0.85];
    for (const f of stops) perimeter.push(lerp(corner, next, f + (f ? (rand() - 0.5) * 0.065 : 0)));
  });
  // One vein per fan reaches the centre. The others end at different
  // depths so they don't outline a second concentric ring around the eye.
  const reach = [
    0.65, 1, 0.84, 0.52, 1, 0.73, 0.44, 1, 0.82,
    1, 0.59, 0.78, 0.48, 1, 0.66, 0.81, 1, 0.53,
  ];
  const hub = perimeter
    .filter((_, i) => i % 3 === 1)
    .map(([x, y], i): Point => {
      const r = [0.055, 0.032, 0.046, 0.041, 0.029, 0.042][i] * s;
      return lerp(center, [x, y], r / Math.hypot(x - center[0], y - center[1]));
    });
  const core = hub.map((point, i) =>
    fissure(point, hub[(i + 1) % hub.length], 0.796 + i * 0.019, 0.917 + i * 0.016,
      0.32 + 0.16 * rand(), i % 2 === 0 ? 1 : 0),
  );
  shard(...core);
  const rays = perimeter.map((point, i) => {
    const length = Math.hypot(point[0] - center[0], point[1] - center[1]);
    const outer = lerp(center, point, 0.41 + rand() * 0.34);
    const inner = lerp(center, point, Math.min(0.32, (s * (0.057 + 0.108 * rand())) / length));
    const start = i === 2 ? 0 : 0.02 + 0.52 * rand();
    const middle = start + (0.64 - start) * (0.26 + 0.23 * rand());
    const arrival = 0.455 + start * 0.59 + 0.055 * rand();
    const tip = 0.715 + 0.25 * rand();
    const power = i % 3 === 0 ? 0.38 : 0.5 + rand() * 0.5;
    const outerLine = fissure(point, outer, start, middle, power);
    const middleLine = fissure(outer, inner, middle, arrival, power * 0.92, reach[i]);
    const tipLine = fissure(inner, hub[Math.floor(i / 3)], arrival,
      Math.max(arrival + 0.055, tip), power * 0.78, reach[i] === 1 ? 1 : 0);
    return { point, outer, inner, middle, arrival, outerLine, middleLine, tipLine };
  });
  rays.forEach((a, i) => {
    const b = rays[(i + 1) % rays.length];
    const border = [a.point, b.point];
    // Start a transverse crack at the spoke that reached it first.
    function join(x: Point, y: Point, tx: number, ty: number, end: number, power: number, extent = 1) {
      return tx <= ty ? fissure(x, y, tx, end, power, extent) : reverse(fissure(y, x, ty, end, power, extent));
    }
    const outer = join(
      a.outer,
      b.outer,
      a.middle,
      b.middle,
      Math.max(a.middle, b.middle) + 0.16,
      0.17 + rand() * 0.32,
    );
    const inner = join(
      a.inner,
      b.inner,
      a.arrival,
      b.arrival,
      Math.max(a.arrival, b.arrival) + 0.119,
      0.23 + rand() * 0.4,
      0, // The small inner facets only separate at the moment of impact.
    );
    shard(border, b.outerLine, reverse(outer), reverse(a.outerLine));
    if (rand() < 0.46) {
      const cross = fissure(
        a.outer,
        b.inner,
        a.middle + 0.04,
        Math.max(a.middle + 0.15, b.arrival + 0.06),
        0.24 + rand() * 0.2,
        reach[(i + 1) % rays.length] * 0.82,
      );
      shard(outer, b.middleLine, reverse(cross));
      shard(cross, reverse(inner), reverse(a.middleLine));
    } else shard(outer, b.middleLine, reverse(inner), reverse(a.middleLine));
    if (i % 3 === 2) shard(inner, b.tipLine, reverse(core[Math.floor(i / 3)]), reverse(a.tipLine));
    else shard(inner, b.tipLine, reverse(a.tipLine));
  });
  return { seams, shards, width, height, hub, rays };
}

// Distance travelled by the lens, in short viewport spans. Integrate a
// short acceleration, a long glide at speed, then brake into the HOME orbit.
export function flightDistance(t: number) {
  const ramp = 0.1, brake = 0.61;
  if (t < ramp) return 12 * t * t / (2 * ramp);
  const coast = Math.max(0, t - brake);
  return 12 * (t - ramp / 2 - coast * coast / (2 * (1 - brake)));
}

// The pressure front reaches the rim later. Drag damps translation and
// rotation before the glass enters the slower current around HOME.
export function drift(piece: Shard, t: number) {
  const u = clamp((t - piece.delay) / (1 - piece.delay));
  const k = 1 - (1 - u) ** (3.15 * piece.speed);
  const parallax = flightDistance(u) * 0.17;
  const r = (0.44 + piece.speed * 0.44) * k * (1 + parallax);
  return {
    k,
    dx: Math.cos(piece.angle) * r,
    dy: Math.sin(piece.angle) * r + 0.058 * k * k,
    zoom: 1 + k * (piece.speed - 0.32 + parallax),
    alpha: 1 - smooth((u - 0.31) / 0.65),
  };
}
