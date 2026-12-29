import { drift, flightDistance, smooth, type Fracture } from './riftFracture';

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

// Use the opening surface itself as the near plane, in both renderers.
// Project the same world-space dust through the moving lens at each end
// of a short exposure, so the trails shrink as the camera brakes.
export function flightDust(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const span = Math.min(h, w * 1.23);
  const dust = Array.from({ length: 470 }, () => {
    const angle = Math.random() * 2 * Math.PI, radius = 0.15 + Math.random() * 1.5;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: 0.7 + Math.random() * 10 };
  });
  return (arrival: number) => {
    const distance = flightDistance(arrival);
    const shutter = distance - flightDistance(Math.max(0, arrival - 0.006));
    ctx.save();
    ctx.translate(w / 2, h * 0.415);
    ctx.globalCompositeOperation = 'lighter';
    const exposure = smooth(arrival / 0.12) * smooth((1 - arrival) / 0.29);
    for (const { x, y, z } of dust) {
      const depth = z - distance;
      if (depth < 0.12 || depth > 4) continue;
      const head = span / depth;
      const u = x * head / w, v = y * head / h - 0.085;
      const border = Math.max(Math.abs(u), Math.abs(v));
      if (border > 0.68) continue;
      const rim = smooth((border - 0.23) / 0.26);
      const tail = span / (depth + shutter * (1 + 2.35 * rim));
      const alpha = exposure * Math.min(0.76, 0.46 / depth) * smooth((4 - depth) * 0.5);
      const brightness = alpha * (0.28 + 0.72 * rim);
      const width = Math.max(0.7, head * 0.00145);
      ctx.beginPath();
      ctx.moveTo(x * tail, y * tail);
      ctx.lineTo(x * head, y * head);
      if (rim > 0 && shutter > 0) {
        // A faint, defocused tail follows the same projected mote as it
        // crosses the frame. Keep its energy low as the exposure stretches.
        const tint = ctx.createLinearGradient(x * tail, y * tail, x * head, y * head);
        tint.addColorStop(0, '#657ed000');
        tint.addColorStop(0.77, '#94c3ff85');
        tint.addColorStop(1, '#dfedffeb');
        ctx.strokeStyle = tint;
        ctx.globalAlpha = brightness * rim * 0.2;
        ctx.lineWidth = width * 4.2;
        ctx.stroke();
      } else ctx.strokeStyle = '#c5e5ff';
      ctx.globalAlpha = brightness;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    ctx.restore();
  };
}
