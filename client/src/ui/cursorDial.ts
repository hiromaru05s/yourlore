export const box = 56;
const sampling = 6;
const cycleMs = 1580;

export function createDialPainter() {
  const lens = document.createElement('canvas');
  lens.width = lens.height = box * sampling;
  const g = lens.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  const star = new Path2D('M0 -1 Q.12 -.12 1 0 Q.12 .12 0 1 Q-.12 .12 -1 0 Q-.12 -.12 0 -1Z');

  return (ctx: CanvasRenderingContext2D, ms: number) => {
    const phase = (2 * Math.PI * (ms % cycleMs)) / cycleMs;
    const radius = 9.7 + 4.4 * (0.5 - 0.5 * Math.cos(phase));
    g.setTransform(sampling, 0, 0, sampling, lens.width / 2, lens.height / 2);
    g.clearRect(-box / 2, -box / 2, box, box);
    // Fourfold symmetry makes each eased quarter turn a seamless loop.
    g.rotate(0.25 * (phase - Math.sin(phase)));
    g.scale(radius, radius);
    g.lineJoin = g.lineCap = 'round';
    g.lineWidth = 0.14;
    g.strokeStyle = '#102f52df';
    g.stroke(star);
    g.fillStyle = '#e8f8ff';
    g.fill(star);

    ctx.globalCompositeOperation = 'copy';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(lens, 0, 0, ctx.canvas.width, ctx.canvas.height);
  };
}
