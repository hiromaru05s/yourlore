import { clamp, lerp, smooth, type Fracture, type Seam } from './riftFracture';

// A fissure has two lips. The near one occludes the sky, the opposite
// bevel catches light. The deepest slivers transmit a narrow line of white.
export function exposure(
  ctx: CanvasRenderingContext2D,
  nebula: HTMLImageElement,
  skyFrame: DOMMatrix,
  mesh: Fracture & { seams: Seam[] },
  ratio: number,
) {
  const { width: w, height: h } = ctx.canvas,
    s = Math.min(w, h);
  const bloom = document.createElement('canvas');
  bloom.width = Math.ceil(w / 4);
  bloom.height = Math.ceil(h / 4);
  const low = bloom.getContext('2d')!;
  // A sliver of the star field is diverted at every facet. Build its
  // silhouette once. The split widens only as adjacent edges open.
  const panes = mesh.shards.map((piece) => {
    const face = new Path2D();
    piece.edge.forEach(([x, y], i) => {
      const u = piece.x * w + x * piece.radius * s,
        v = piece.y * h + y * piece.radius * s;
      if (i) face.lineTo(u, v);
      else face.moveTo(u, v);
    });
    face.closePath();
    const depth = piece.spin * ratio;
    const tint = ctx.createLinearGradient(
      piece.x * w - piece.radius * s,
      piece.y * h,
      piece.x * w + piece.radius * s,
      piece.y * h + depth * 7,
    );
    tint.addColorStop(0, '#020419');
    tint.addColorStop(0.54, '#08091c');
    tint.addColorStop(1, piece.spin > 0 ? '#88adf0' : '#9489f3');
    return { face, tint, depth };
  });
  const lines = mesh.seams.map(({ line, start, end, power }, i) => ({
    start,
    end,
    power,
    segments: line.slice(1).map((q, j) => {
      const p = line[j],
        dx = q[0] - p[0],
        dy = q[1] - p[1];
      const length = Math.hypot(dx, dy) || 1;
      const nx = -dy / length,
        ny = dx / length;
      const glint = Math.abs(Math.sin(0.011 * p[0] + 0.008 * p[1] + i * 32)) ** 6;
      const facing = nx * 0.47 + ny * 0.88;
      return { p, q, nx, ny, glint, facing };
    }),
  }));
  return (progress: number, tension: number, release = 0) => {
    if (!release) ctx.clearRect(0, 0, w, h);
    const shadow = new Path2D(),
      faces = new Path2D(),
      silver = new Path2D(),
      cores = new Path2D(),
      fine = new Path2D();
    const lit = new Path2D(),
      weak = new Path2D();
    const windows: [number, number, number][] = [];
    const strength = 0.19 + 0.81 * smooth(progress) + 0.85 * tension;
    for (const { segments, start, end, power } of lines) {
      if (progress <= start) continue;
      const age = clamp((progress - start) / (end - start)) * segments.length;
      const light = smooth((progress - start) * 5);
      const path = power > 0.54 ? cores : power > 0.29 ? silver : fine;
      path.moveTo(...segments[0].p);
      for (let j = 0; j < age; j++) {
        const { p, q, nx, ny, glint, facing } = segments[j];
        const b = lerp(p, q, Math.min(1, age - j));
        path.lineTo(...b);
        if (power < 0.27) continue;
        const opening = power * light * ratio * (0.7 + strength * (0.7 + glint * 2.6));
        const side = facing < 0 ? -1 : 1;
        const depth = opening * side;
        const x = nx * depth,
          y = ny * depth;
        const m = lerp(p, b, 0.28 + 0.34 * glint);
        // A dark back wall, offset in depth, paired with a polished sliver.
        shadow.moveTo(...p);
        shadow.lineTo(p[0] - x * 0.86, p[1] - y * 0.86);
        shadow.lineTo(b[0] - x * 1.28, b[1] - y * 1.28);
        shadow.lineTo(...b);
        shadow.closePath();
        const edge = Math.abs(facing) > 0.68 ? lit : weak;
        edge.moveTo(p[0] - x * 0.87, p[1] - y * 0.87);
        edge.lineTo(b[0] - x * 1.28, b[1] - y * 1.28);
        faces.moveTo(...p);
        faces.lineTo(m[0] + x, m[1] + y);
        faces.lineTo(...b);
        faces.closePath();
        if (glint > 0.94 && power > 0.62 && light > 0.05) windows.push([m[0], m[1], power * light * glint]);
      }
    }
    ctx.save();
    ctx.lineJoin = 'bevel';
    const fade = 1 - smooth(release / 0.072);
    const stress = (smooth((progress - 0.49) / 0.51) + tension * 0.47) * fade;
    if (stress > 0 && !release) {
      // This layer can stay cached indefinitely at 100%. Refract only the
      // nebula; copying the composited sky would freeze the released snow.
      const refraction = nebula.naturalWidth ? ctx.createPattern(nebula, 'no-repeat') : null;
      for (const { face, depth, tint } of panes) {
        if (refraction) {
          refraction.setTransform({
            a: skyFrame.a, d: skyFrame.d,
            e: skyFrame.e + depth * 3.6 * stress, f: skyFrame.f - depth * 2.38 * stress,
          });
          ctx.fillStyle = refraction;
          ctx.globalAlpha = 0.26 * stress;
          ctx.fill(face);
        }
        ctx.fillStyle = tint;
        ctx.globalAlpha = stress * 0.106;
        ctx.fill(face);
      }
    }
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#020414d6';
    ctx.lineWidth = ratio * 2.65;
    ctx.stroke(cores);
    ctx.fillStyle = '#020414df';
    ctx.fill(shadow);
    ctx.strokeStyle = '#7388cca6';
    ctx.lineWidth = 0.66 * ratio;
    ctx.stroke(weak);
    ctx.strokeStyle = '#d3e3ffde';
    ctx.stroke(lit);
    ctx.strokeStyle = '#b8cdff62';
    ctx.lineWidth = 0.58 * ratio;
    ctx.stroke(fine);
    ctx.strokeStyle = '#cde2ffd1';
    ctx.lineWidth = 0.73 * ratio;
    ctx.stroke(silver);
    ctx.strokeStyle = '#f3faff';
    ctx.lineWidth = (0.76 + tension * 0.72) * ratio;
    ctx.stroke(cores);
    ctx.fillStyle = '#f3fbff';
    ctx.fill(faces);
    // Scatter only from open edges, never from the emblem.
    low.clearRect(0, 0, bloom.width, bloom.height);
    low.save();
    low.scale(0.25, 0.25);
    low.lineWidth = ratio * (4 + 4 * tension);
    low.strokeStyle = '#84aeff9e';
    low.stroke(cores);
    low.fillStyle = '#c1ddff';
    low.fill(faces);
    low.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - smooth(release / 0.14)) * Math.min(0.88, strength * 0.5);
    ctx.drawImage(bloom, 0, 0, w, h);

    for (const [x, y, light] of windows) {
      const r = s * (0.009 + 0.034 * strength) * light;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.09, '#d8ebffad');
      glow.addColorStop(0.37, '#7197ff42');
      glow.addColorStop(1, '#585dff00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  };
}
