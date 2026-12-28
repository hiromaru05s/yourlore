import type { Kind } from './controller';

// The far sky and the book texture share the original HOME refraction.
export const view = {
  x: 0.621,
  y: 0.456,
  zoom: 1,
  angle: 0,
  amount: 0,
  dx: 0,
  dy: 0,
  light: 0,
  refresh: undefined as (() => void) | undefined,
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - v) ** 4;
export function attune() {
  const sky = document.querySelector<HTMLElement>('.home-sky')!;
  const dust = document.querySelector<HTMLElement>('.sky-front')!;
  const near = sky.lastElementChild as HTMLElement;
  const fallback = document.createElement('div');
  fallback.className = 'sky-library';
  fallback.innerHTML = '<img alt="" src="/art/lounge/v1/library.webp">';
  near.before(fallback);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    origin = 0,
    goal = 0,
    start = -1000,
    duration = 1,
    alt = 0,
    prev = 0,
    roll = 0;
  let highlight = -1000,
    request = 0;
  function render(now: number) {
    request = 0;
    const w = innerWidth,
      h = innerHeight,
      port = w < h;
    const k = reduce.matches ? 1 : clamp((now - start) / duration);
    const j = goal ? ease(k * k * (2 - k)) : ease(k);
    const kick = Math.sin(Math.PI * k) * (1 - k) ** 2 * 2;
    const p = mix(origin, goal, j);
    roll = mix(prev, alt, j);
    px = mix(px, tx, 0.09);
    py = mix(py, ty, 0.09);
    const homeX = w * (port ? 0.747 : 0.621),
      homeY = h * (port ? 0.53 : 0.456);
    const cx = mix(homeX, w * (port ? 0.153 : 0.301), p) + px * 8 * p;
    const cy = mix(homeY, h * (port ? 0.335 : 0.498), p) + py * 6 * p;
    const angle = ((-26 * p + roll - 15.86 * kick) * Math.PI) / 180;
    const zoom = 1 + p * (port ? 0.11 : 0.64) + kick * 0.49;
    const u = clamp((now - highlight) / 620);
    const light = reduce.matches ? 0 : Math.sin(u * Math.PI) ** 3;
    Object.assign(view, {
      x: cx / (w || 1),
      y: cy / (h || 1),
      zoom,
      angle,
      amount: p,
      dx: px,
      dy: py,
      light,
    });
    for (const [layer, m] of [
      [near, 1],
      [dust, 1.18],
    ] as const) {
      layer.style.transformOrigin = homeX + 'px ' + homeY + 'px';
      layer.style.transform = p
        ? `translate3d(${cx - homeX}px,${cy - homeY}px,0) rotate(${angle * m}rad) scale(${1 + (zoom - 1) * m})`
        : '';
    }
    const radius = Math.min(h, w * 1.23) * (0.083 + 0.138 * p) * zoom;
    fallback.style.cssText = `left:${cx}px;top:${cy}px;width:${2.22 * radius}px;height:${1.66 * radius}px;rotate:${angle - 0.41}rad;opacity:${p}`;
    view.refresh?.();
    if (!reduce.matches && (k < 1 || u < 1 || (goal && Math.abs(px - tx) + Math.abs(py - ty) > 0.002)))
      request = requestAnimationFrame(render);
  }
  function redraw() {
    cancelAnimationFrame(request);
    render(performance.now());
  }
  function move(kind?: Kind, swap = false) {
    origin = view.amount;
    goal = kind ? 1 : 0;
    prev = roll;
    alt = kind ? { mail: 0, pass: 8, quests: -9, achievements: 13 }[kind] : 0;
    duration = goal ? (swap ? 450 : 645) : 410;
    start = performance.now();
    highlight = goal ? start : -1000;
    redraw();
  }
  window.addEventListener('resize', redraw);
  reduce.addEventListener('change', redraw);
  redraw();
  return {
    move,
    pulse() {
      highlight = performance.now();
      redraw();
    },
    follow(x: number, y: number) {
      tx = x / innerWidth - 0.5;
      ty = y / innerHeight - 0.5;
      if (!request && goal && !reduce.matches) request = requestAnimationFrame(render);
    },
  };
}
