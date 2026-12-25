// The moving, tapered rim needs area filtering even when the destination is GPU-backed.
type Edge = (t: number, s: number) => number;
export const box = 56;
const sampling = 8;
export function createDialPainter() {
  const lens = document.createElement('canvas');
  lens.width = lens.height = box * sampling;
  const g = lens.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  return (ctx: CanvasRenderingContext2D, ms: number) => {
    paintCrescent(g, ms);
    ctx.globalCompositeOperation = 'copy';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(lens, 0, 0, ctx.canvas.width, ctx.canvas.height);
  };
}
function paintCrescent(g: CanvasRenderingContext2D, ms: number) {
  const tau = Math.PI * 2,
    p = ((ms % 1440) / 1440) * tau;
  const light = 0.5 + 0.5 * Math.cos(p + 0.52);
  const span = 4.46 + 0.36 * Math.sin(p - 0.7);
  g.setTransform(sampling, 0, 0, sampling, (box * sampling) / 2, (box * sampling) / 2);
  g.clearRect(-28, -28, 56, 56);
  g.rotate(-0.81 + p + 0.19 * Math.sin(p));
  g.lineJoin = 'round';
  const fill = (path: Path2D, col: string | CanvasGradient) => {
    g.fillStyle = col;
    g.fill(path);
  };
  function ramp(stops: [number, string][]) {
    const gradient = g.createConicGradient(-span - 0.16, 0, 0);
    for (const [x, color] of stops) gradient.addColorStop((0.16 + span * x) / tau, color);
    return gradient;
  }
  // The outer rim stays circular. As the inner cut turns towards it the two edges meet in a fine point.
  function facet(start: number, end: number, outer: Edge, inner: Edge, cap = false) {
    const path = new Path2D(),
      n = 112;
    for (let i = 0; i <= n; i++) {
      const s = i / n,
        t = start + s * (end - start),
        a = (t - 1) * span,
        rad = outer(t, s);
      path.lineTo(rad * Math.cos(a), rad * Math.sin(a));
    }
    if (cap) {
      path.quadraticCurveTo(21.44, -1.7, 23.53, 0);
      path.quadraticCurveTo(20.09, 1, 18.61, 6.4);
      path.quadraticCurveTo(18.38, 1.2, 13.64, 0);
      path.quadraticCurveTo(17.75, -0.78, inner(end, 1) * Math.cos(-0.26), inner(end, 1) * Math.sin(-0.26));
    }
    for (let i = n; i >= 0; i--) {
      const s = i / n,
        t = start + s * (end - start),
        a = (t - 1) * span,
        rad = inner(t, s);
      path.lineTo(rad * Math.cos(a), rad * Math.sin(a));
    }
    path.closePath();
    return path;
  }
  const edge = (t: number) => 21.68 - 0.31 * (1 - t);
  const breadth = (t: number) => (4.2 + 0.33 * light) * Math.sin(t * 1.99) * (0.48 + 0.52 * t);
  const inner = (t: number) => edge(t) - breadth(t);
  const ridge = (t: number) => edge(t) - breadth(t) * (0.29 + 0.13 * Math.cos(5 * t + p));
  const end = 1 - 0.26 / span;
  const trim = (t: number) => 0.63 * Math.min(1, t * 5);
  const body = facet(0, end, edge, inner, true);
  fill(
    facet(
      0,
      end,
      (t) => edge(t) + trim(t),
      (t) => inner(t) - trim(t),
    ),
    '#071d3fe6',
  );
  g.save();
  g.clip(new Path2D('M8 -6.8H27V9H8Z'));
  g.strokeStyle = '#071d3fe6';
  g.lineWidth = 1.26;
  g.stroke(body);
  g.restore();
  fill(
    body,
    ramp([
      [0, '#1c60b6'],
      [0.31, '#113d91'],
      [0.58, '#236beb'],
      [0.73, '#329af4'],
      [0.92, '#91f1ff'],
      [1, '#f8ffff'],
    ]),
  );
  fill(
    facet(0.002, end, edge, ridge),
    ramp([
      [0, '#3f9ffd'],
      [0.33, '#76c6ff'],
      [0.57, '#efffff'],
      [0.76, '#9deaff'],
      [1, '#fff'],
    ]),
  );
  const flash = 0.48 + 0.22 * Math.sin(p - 0.63);
  fill(
    facet(flash - 0.18, flash + 0.18, edge, (t, s) => edge(t) - breadth(t) * 0.82 * Math.sin(Math.PI * s)),
    ramp([
      [0, '#ffffff00'],
      [flash - 0.16, '#ffffff00'],
      [flash, '#ecffffca'],
      [flash + 0.16, '#d6faff00'],
    ]),
  );
  fill(
    facet(0.36, end, (t, s) => inner(t) + 0.45 * Math.sin(s * Math.PI), inner),
    '#6ee6ff',
  );
  // A folded leading edge and light travel together. The bright tip is part of the silhouette.
  g.save();
  g.clip(body);
  const cut = g.createLinearGradient(0, -9, 0, 2);
  cut.addColorStop(0, '#efffff00');
  cut.addColorStop(0.61, '#cdffff');
  cut.addColorStop(1, '#f4ffff');
  g.fillStyle = cut;
  g.fillRect(11, -9, 16, 17);
  fill(new Path2D('M16.25 -7 L19.22 -.07 13.2 .1Z'), '#60c8fa');
  fill(new Path2D('M13.2 .04 18.55 6.75 19.22 -.07Z'), '#2676de');
  fill(new Path2D('M19.22 -.07 23.8 -.05 18.55 6.75Z'), '#a6f2ff');
  fill(new Path2D('M19.22 -.07 21.01 -7.5 24.08 0Z'), '#fff');
  g.restore();
  g.save();
  g.translate(19.22, 0);
  g.scale(0.84 + 0.15 * light, 0.84 + 0.15 * light);
  fill(new Path2D('M0 -6.2 Q.43 -.45 4.26 0 Q.29 .48 -.54 6 Q-.6 .45 -5.46 0 Q-.35 -.54 0 -6.2Z'), '#fff');
  g.restore();
}
