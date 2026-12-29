// Coordinates are measured in short viewport spans. The five subjects wind
// around a descending shaft. The four rooms face a separate gallery.
export type Vec = [number, number, number];
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; range: number };
function stop(yaw: number, y: number, r: number, pitch: number): Pose {
  return { x: r * Math.sin(yaw), y, z: -r * Math.cos(yaw), yaw, pitch, range: 1.38 };
}
export const stops: Pose[] = [
  stop(0, 0, 0.64, -0.06),
  stop(1.16, 0.61, 0.86, -0.34),
  stop(2.68, 1.05, 0.57, 0.22),
  stop(3.64, 1.87, 0.82, -0.23),
  stop(4.98, 2.27, 0.61, 0.32),
  ...[
    [1.83, 0.02, 0.12],
    [2.47, 0.99, -0.08],
    [1.74, 1.96, 0.17],
    [2.4, 2.94, 0.035],
  ].map(([x, y, z]) => ({ x, y, z, yaw: 0, pitch: 0, range: 1.38 })),
];
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const delta = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));
export function travel(from: Pose, to: Pose, f: number): Pose {
  if (f >= 1) return to;
  const arc = Math.sin(Math.PI * f);
  const turn = delta(to.yaw - from.yaw);
  const yaw = from.yaw + turn * f;
  const sweep = arc * Math.min(1, Math.abs(turn));
  const carry = 0.19 * sweep * Math.sign(turn);
  return {
    x: mix(from.x, to.x, f) + Math.cos(yaw) * carry,
    y: mix(from.y, to.y, f) + sweep * (to.pitch < 0 ? 0.24 : -0.14),
    z: mix(from.z, to.z, f) + Math.sin(yaw) * carry,
    yaw,
    pitch: mix(from.pitch, to.pitch, f) - sweep * 0.23,
    range: mix(from.range, to.range, f) + arc * 0.25 + sweep * 0.18,
  };
}
// Project fixed points through the same yaw and pitch as the viewing ray.
export function project(cam: Pose, index: number, x = 0, y = 0, z = 0) {
  const at = stops[index],
    c = Math.cos(at.yaw),
    s = Math.sin(at.yaw);
  const dx = at.x + x * c - z * s - cam.x,
    dy = at.y + y - cam.y,
    dz = at.z + x * s + z * c - cam.z;
  const side = dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw);
  const depth = dz * Math.cos(cam.yaw) - dx * Math.sin(cam.yaw);
  const up = dy * Math.cos(cam.pitch) + depth * Math.sin(cam.pitch);
  const distance = cam.range + depth * Math.cos(cam.pitch) - dy * Math.sin(cam.pitch);
  const scale = 1.38 / Math.max(0.72, distance);
  return { x: side * scale, y: up * scale, scale, yaw: delta(at.yaw - cam.yaw), pitch: cam.pitch - at.pitch, distance };
}
// Each facet carries a different approved Visual Book plate, in mode order.
export const echoArt = [
  'R1-P01', 'R2-L02', 'R1-L01', 'KV18-A', 'R5-O03', 'R5-F01', 'R5-M05', 'GM-16', 'L08', 'L12',
].map(id => '/art/home/rift/echo/' + id + '.webp');
// Local offset, radius, initial tilt and roll.
export const echoes = [
  [
    [-0.45, -0.19, 0.04, 0.122, -0.39, -0.38],
    [0.379, 0.234, 0.15, 0.087, 0.56, 0.52],
  ],
  [
    [-0.32, 0.275, -0.12, 0.082, 0.65, 0.64],
    [0.406, 0.277, 0.13, 0.09, -0.28, -0.47],
  ],
  [
    [-0.423, 0.06, -0.06, 0.115, -0.28, -0.19],
    [0.254, -0.44, 0.215, 0.095, 0.71, 0.49],
  ],
  [
    [-0.437, -0.234, 0.38, 0.095, 0.92, -0.74],
    [0.439, 0.235, 0.31, 0.065, -0.71, 0.17],
  ],
  [
    [-0.27, -0.364, 0.08, 0.079, 0.59, 0.78],
    [-0.443, 0.109, 0.17, 0.109, -0.38, -0.42],
  ],
];
// Drift in world space. Both renderers keep the pair moving out of view
// until the next visit, with independent angular momentum and no loop.
export function echoPose(i: number, j: number, age: number) {
  const [x, y, z, size, tilt, roll] = echoes[i][j];
  const spin = Math.sign(tilt) * age * (0.27 + 0.064 * j + 0.035 * Math.sin(i));
  const d = age * (0.018 + 0.005 * j + 0.0016 * age);
  return {
    x: x + Math.sign(x) * d * 0.72,
    y: y + Math.sign(y) * d + 0.021 * Math.sin(spin),
    z: z - d * 0.43, size,
    pitch: tilt * 0.46 + 0.58 * Math.sin(spin * 0.91),
    tilt: tilt + spin, roll: roll - spin * 0.37,
  };
}

export const resting = [
  [-0.14, 0.22, -0.051],
  [0.23, -0.406, 0.122],
  [-0.298, -0.24, -0.122],
  [0.107, 0.185, 0.041],
  [-0.2, 0.439, -0.146],
  [-0.1, 0.09, -0.06],
  [0.06, -0.14, 0.32],
  [-0.18, 0.13, 0.04],
  [0.16, -0.11, 0.25],
];
