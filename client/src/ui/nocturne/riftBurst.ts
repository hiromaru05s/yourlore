import { drift, smooth, type Fracture } from './riftFracture';

// Canvas fallback for devices without WebGL2. Use the same shared edges,
// pressure delays and drag curve as the HOME prisms.
export function flight(ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, mesh: Fracture) {
  const { width: w, height: h } = mesh;
  const s = Math.min(w, h);
  const shapes = mesh.shards.map((piece) => {
    const path = new Path2D();
    piece.edge.forEach(([x, y], i) => {
      const u = piece.x * w + x * piece.radius * s,
        v = piece.y * h + y * piece.radius * s;
      if (i) path.lineTo(u, v);
      else path.moveTo(u, v);
    });
    path.closePath();
    return path;
  });
  const sky = ctx.createPattern(sheet, 'no-repeat');
  return (t: number) => {
    mesh.shards.forEach((piece, i) => {
      const { k, dx, dy, zoom, alpha } = drift(piece, t);
      if (!alpha) return;
      const x = piece.x * w,
        y = piece.y * h,
        tilt = piece.spin * k;
      const path = shapes[i];
      ctx.save();
      ctx.translate(x + dx * s, y + dy * s);
      ctx.rotate(piece.angle + piece.roll * k);
      ctx.scale(Math.cos(tilt) * zoom, zoom);
      ctx.rotate(-piece.angle);
      ctx.translate(-x, -y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sky ?? '#090b23';
      ctx.fill(path);
      const r = piece.radius * s,
        l = Math.sin(tilt) * r;
      const reflection = ctx.createLinearGradient(x - r + l, y - r, x + r + l, y + r);
      reflection.addColorStop(0, '#171532');
      reflection.addColorStop(0.44, '#34395f');
      reflection.addColorStop(0.48, '#a6c5fd');
      reflection.addColorStop(0.51, '#272e56');
      reflection.addColorStop(1, '#080920');
      ctx.globalAlpha = alpha * smooth(k * 3) * 0.82;
      ctx.fillStyle = reflection;
      ctx.fill(path);
      ctx.lineJoin = 'bevel';
      ctx.lineWidth = 1 + s * 0.004 * Math.abs(Math.sin(tilt));
      ctx.strokeStyle = '#7f91c289';
      ctx.stroke(path);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#dcfaff';
      ctx.stroke(path);
      ctx.restore();
    });
  };
}
