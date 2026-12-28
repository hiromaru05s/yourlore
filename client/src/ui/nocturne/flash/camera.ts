import { observer } from './observation';
import type { Kind } from './controller';

export const visions = [
  '/art/home/flash/rank.webp',
  '/art/home/flash/normal.webp',
  '/art/home/flash/story.webp',
  '/art/home/flash/league.webp',
  '/art/home/flash/bag.webp',
  '/art/home/flash/mail.webp',
  '/art/home/flash/achievements.webp',
  '/art/home/flash/pass.webp',
  '/art/home/flash/quests.webp',
];
const rooms = { mail: 5, achievements: 6, pass: 7, quests: 8 };
export const view = {
  x: 0.652,
  y: 0.5,
  zoom: 1.05,
  angle: 0,
  amount: 0,
  dx: 0,
  dy: 0,
  light: 0,
  radius: 0.181,
  anchorX: 0.652,
  anchorY: 0.5,
  direction: 0,
  previous: 0,
  index: 0,
  progress: 1,
  scale: 1,
  pastScale: 1,
  coverage: 1,
  shift: 0,
  refresh: undefined as (() => void) | undefined,
  select: undefined as ((i: number) => void) | undefined,
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - (1 - v) ** 4;
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
export function attune() {
  const sky = document.querySelector<HTMLElement>('.home-sky')!;
  const dust = document.querySelector<HTMLElement>('.sky-front')!;
  const near = sky.lastElementChild as HTMLElement;
  const fallback = document.createElement('div');
  fallback.className = 'sky-library';
  const images = visions.map((src) => {
    const im = new Image();
    im.alt = '';
    im.src = src;
    fallback.append(im);
    return im;
  });
  near.before(fallback);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let px = 0,
    py = 0,
    tx = 0,
    ty = 0,
    origin = 0,
    goal = 0,
    start = -5000,
    duration = 1;
  let highlight = -5000,
    request = 0,
    change = -5000,
    pending = 0,
    chosen = 0;
  // Offsets are in units of the viewport's short span. Keep the distant
  // field anchored, and retarget from the actual position on interruption.
  const poses = [
    [0, 0, 1],
    [0.009, 0.006, 0.978],
    [0.003, -0.008, 1.016],
    [-0.009, -0.003, 1.031],
    [-0.005, 0.007, 0.991],
  ];
  let pose = poses[0],
    from = pose,
    target = pose,
    since = -5000;
  let transition = 240,
    outgoingScale = 1;
  const rate = document.body.dataset.slow === 'true' ? 0.25 : 1;
  const focus = document.createElement('button');
  focus.type = 'button';
  focus.className = 'vision-focus';
  focus.ariaLabel =
    document.documentElement.lang === 'ja'
      ? '景色を拡大'
      : document.documentElement.lang === 'ko'
        ? '장면 확대'
        : 'View artwork';
  document.querySelector('#world')!.append(focus);
  const openPlate = observer(visions);
  focus.addEventListener('click', () => openPlate(chosen));
  function begin(i: number, now: number) {
    if (i < poses.length && target !== poses[i]) {
      from = pose;
      target = poses[i];
      since = now;
    }
    view.direction = i < 5 && view.index < 5 ? Math.sign(i - view.index) : 0;
    outgoingScale = view.scale;
    view.previous = view.index;
    view.index = i;
    transition = i >= 5 || view.previous >= 5 ? 290 : 320;
    change = now;
  }
  // Use the rest position of the HOME controls. Their compact pose during
  // delivery must never move the target the camera will return to.
  let centerX = 0.652,
    centerY = 0.5,
    spanRatio = 0.253;
  function measure() {
    const list = document.querySelector<HTMLElement>('.mode-area');
    const labels = document.querySelectorAll<HTMLElement>('.mode-label');
    const w = innerWidth,
      h = innerHeight;
    if (!list || !labels.length || !w || !h || document.body.dataset.mail) return;
    const edge = Math.max(...Array.from(labels, (e) => e.getBoundingClientRect().right));
    const panel = list.getBoundingClientRect();
    if (w < h) {
      centerX = Math.max(0.722, Math.min(0.749, (w + edge) / (2 * w)));
      centerY = Math.max(0.455, Math.min(0.539, (panel.top + panel.bottom) / (2 * h)));
      spanRatio = Math.min(0.203, (1 - centerX - 0.006) / 1.32);
    } else {
      const left = Math.max(edge + Math.min(w * 0.06, 92), Math.min(panel.right, w * 0.339));
      centerX = Math.max(0.624, Math.min(0.677, 0.5 + left / (2 * w)));
      centerY = 0.504;
      spanRatio = 0.253;
    }
    redraw();
  }

  const events = new MutationObserver(() => {
    if (!document.body.dataset.mail) measure();
  });
  events.observe(document.body, { attributes: true, attributeFilter: ['data-mail'] });
  document.fonts.ready.then(measure);
  requestAnimationFrame(measure);
  function render(now: number) {
    request = 0;
    const w = innerWidth || 1,
      h = innerHeight || 1,
      port = w < h;

    const k = reduce.matches ? 1 : clamp(((now - start) * rate) / duration);
    // Carry the horizon past the band before the lettering splits at 200ms.
    const j = goal ? ease(k * (0.48 + 0.52 * k)) : ease(k);
    const p = mix(origin, goal, j);
    const kick = Math.sin(Math.PI * k) * (1 - k) ** 2 * 2 * Math.abs(goal - origin);

    px = mix(px, tx, 0.09);
    py = mix(py, ty, 0.09);
    let f = reduce.matches ? 1 : clamp(((now - change) * rate) / transition);
    // The sky does not participate in the page turn. For rapid hover,
    // keep just the most recent choice instead of replaying every stop.
    if (pending !== view.index && (reduce.matches || f >= (view.direction ? 0.22 : 0.84))) {
      begin(pending, now);
      f = reduce.matches ? 1 : 0;
    }
    const shift = view.direction ? clamp(f / 0.84) : smooth(f / 0.84);
    // Reveal at the near plane, then let the image recede inside a stable
    // rim. Carry the last displayed scale into a rapid change of selection.
    const coverage = view.direction ? smooth(shift / 0.22) : shift;
    const settle = clamp((shift - 0.075) / 0.925);
    const scale = view.direction ? 1 + 0.42 * (1 - settle) ** 2.4 : 1;
    const pastScale = mix(outgoingScale, 1, 0.32 * coverage);
    const sweep = Math.sin(Math.PI * shift);
    const homeX = w * centerX,
      homeY = h * centerY;
    const travel = reduce.matches ? 1 : clamp(((now - since) * rate) / 365);
    pose = travel === 1 ? target : from.map((v, i) => mix(v, target[i], smooth(travel)));
    const span = Math.min(h, w * 1.23);
    const drift = reduce.matches ? 0 : span * (port ? 0.72 : 1);
    const cx =
      mix(homeX + drift * pose[0], port ? w * 0.57 : Math.min(w * 0.426, w * 0.039 + h * 0.555), p) +
      px * 4 * p;
    const cy = mix(homeY + drift * pose[1], h * (port ? 0.373 : 0.57), p) + py * 3 * p;
    const angle = ((-9 * p - 3 * kick) * Math.PI) / 180;
    const zoom = mix(port ? 0.99 : 1.06, port ? 1.93 : 2.235, p) + kick * 0.23;
    const radius = mix(spanRatio * (reduce.matches ? 1 : pose[2]), port ? 0.225 : 0.249, p);
    const boxRadius = Math.min(h, w * 1.23) * radius * zoom;
    focus.style.cssText =
      'left:' +
      cx +
      'px;top:' +
      cy +
      'px;width:' +
      1.91 * boxRadius +
      'px;height:' +
      1.86 * boxRadius +
      'px;';
    focus.hidden = !!goal || p > 0.01;
    const u = clamp(((now - highlight) * rate) / 470);
    const light = reduce.matches ? 0 : Math.sin(u * Math.PI) ** 3;
    Object.assign(view, {
      anchorX: centerX,
      anchorY: centerY,
      x: cx / w,
      y: cy / h,
      zoom,
      angle,
      radius,
      amount: p,
      dx: px * p,
      dy: py * p,
      light,
      progress: shift,
      scale,
      pastScale,
      coverage,
      shift: sweep,
    });
    for (const [layer, m] of [
      [near, 1],
      [dust, 1.18],
    ] as const) {
      layer.style.transformOrigin = homeX + 'px ' + homeY + 'px';
      layer.style.transform =
        'translate3d(' +
        (cx - homeX - drift * pose[0] * (1 - p)) +
        'px,' +
        (cy - homeY - drift * pose[1] * (1 - p)) +
        'px,0) rotate(' +
        angle * m +
        'rad) scale(' +
        (1 + (zoom - 1) * m) +
        ')';
      layer.style.opacity = String(1 - p * 0.96);
    }
    if ((sky.firstElementChild as HTMLElement).hidden) {
      const r = Math.min(h, w * 1.23) * radius * zoom;
      fallback.style.cssText =
        'left:' +
        cx +
        'px;top:' +
        cy +
        'px;width:' +
        2.08 * r +
        'px;height:' +
        1.94 * r +
        'px;filter:saturate(' +
        (0.89 - 0.17 * p) +
        ') brightness(' +
        (0.95 - 0.55 * p) +
        ');box-shadow:0 0 4px 2px white,0 0 23px 6px #4ebcff;border:2px solid #c0faff;mask:none';
      images.forEach(
        (im, i) =>
          (im.style.cssText =
            'position:absolute;inset:0;margin:auto;transform:scale(' +
            (i === view.index ? scale : pastScale) +
            ');opacity:' +
            (i === view.index ? coverage : i === view.previous ? 1 - coverage : 0)),
      );
    }
    view.refresh?.();
    if (
      !reduce.matches &&
      (travel < 1 || f < 1 || k < 1 || u < 1 || (goal && Math.abs(px - tx) + Math.abs(py - ty) > 0.002))
    )
      request = requestAnimationFrame(render);
  }
  function redraw() {
    cancelAnimationFrame(request);
    render(performance.now());
  }
  view.select = (i) => {
    if (i < 0 || i >= 5) return;
    chosen = i;
    if (!goal && pending !== i) {
      pending = i;
      redraw();
    }
  };
  function move(kind?: Kind, swap = false) {
    origin = view.amount;
    goal = kind ? 1 : 0;
    pending = kind ? rooms[kind] : chosen;
    // A panel can interrupt the first few frames of a hover.
    if (view.coverage < 0.5) {
      view.index = view.previous;
      view.scale = view.pastScale;
    }
    change = -5000;
    duration = goal ? (swap ? 380 : 528) : 415;
    start = performance.now();
    highlight = goal ? start : -5000;
    redraw();
  }
  window.addEventListener('resize', () => {
    measure();
    redraw();
  });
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
