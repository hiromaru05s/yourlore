import { flatLettering } from './type';
import { echoes, stops, travel as orbit, project, resting } from '../riftPath';
import { cuts } from '../riftCuts';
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
  defocus: 0,
  typeOffset: 0,
  typePulse: 0,
  rowScale: [1, 1, 1],
  solidLight: 0,
  typeEnter: 1,
  lookX: 0,
  lookY: 0,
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
// Top, outlined return, bottom. Durations start when the incoming ink
// first appears, independent of the camera settling after 480 ms.
const entrances = [
  [[1.15, 400], [0.90, 800], [1.25, 600]],
  [[0.80, 800], [1.10, 400], [0.85, 600]],
];
export function attune() {
  const sky = document.querySelector<HTMLElement>('.home-sky')!;
  const dust = document.querySelector<HTMLElement>('.sky-front')!;
  const near = sky.lastElementChild as HTMLElement;
  const fallback = document.createElement('div');
  fallback.className = 'sky-library';
  const letters = document.createElement('div');
  letters.className = 'rift-type';
  fallback.append(letters);
  const masks = cuts.map(
    (points) => 'polygon(' + points.map(([x, y]) => 50 + 39 * x + '% ' + (50 + 39 * y) + '%').join(',') + ')',
  );
  const images = visions.map((src) => {
    const im = new Image();
    im.alt = '';
    im.src = src;
    const plane = document.createElement('div');
    plane.style.cssText = 'position:absolute;inset:0';
    plane.append(im);
    fallback.append(plane);
    return im;
  });
  const shards = echoes.map((pair, i) =>
    pair.map(([, , , , , , u, v], j) => {
      const part = document.createElement('i');
      const width = i === 0 ? 0.244 : 0.292;
      const pos = (f: number) => (100 * (f - width / 2)) / (1 - width) + '%';
      part.style.background = 'url(' + visions[i] + ') ' + pos(u) + ' ' + pos(v) + '/' + 100 / width + '% auto';
      part.style.clipPath = masks[(i + 2 + j * 3) % masks.length];
      fallback.append(part);
      return part;
    }),
  );
  let camera = stops[0],
    depart = camera;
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
  // Accumulate extra distance, never multiply the global clock by a changing speed.
  let phase = 0,
    lastFrame = 0,
    blurFrom = 0,
    pulseFrom = 0;
  let boost = 0,
    inkStart = -Infinity;
  let displayedSize = 1,
    sizeFrom = 1;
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
    // Retarget from the dominant image and actual rim size, even on rapid sweeps.
    sizeFrom = displayedSize;
    if (view.direction && view.coverage < 0.5) {
      view.index = view.previous;
      view.scale = view.pastScale;
    }
    blurFrom = view.defocus;
    phase = view.typeOffset;
    pulseFrom = view.typePulse;
    view.direction = i < 5 && view.index < 5 ? Math.sign(i - view.index) : 0;
    boost = view.direction && !reduce.matches ? 0.88 : 0;
    outgoingScale = view.scale;
    depart = camera;
    view.previous = view.index;
    view.index = i;
    transition = i >= 5 || view.previous >= 5 ? 290 : 480;
    // Going back before the fade must not trigger a panel wipe.
    change = i === view.previous || reduce.matches ? -5000 : now;
    inkStart = view.direction && !reduce.matches ? now + (entrances[i] ? 96 : 240) / rate : -Infinity;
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

    const follow = goal ? 0.09 : 1 - Math.exp(-Math.min(50, Math.max(0, now - lastFrame)) / 100);
    lastFrame = now;
    px = reduce.matches ? 0 : mix(px, tx, follow);
    py = reduce.matches ? 0 : mix(py, ty, follow);
    if (pending !== view.index) begin(pending, now);
    const f = reduce.matches ? 1 : clamp(((now - change) * rate) / transition);
    const mode = view.direction !== 0;
    const shift = mode ? clamp(f / 0.65) : smooth(f / 0.84);
    // Fade the enlarged plate over a solid backing, then ease it into place.
    // The separate travel of the lettering and the four room wipes stay intact.
    const ms = f * transition;
    const coverage = mode ? smooth((ms - 16) / 150) : shift;
    const scale = mode ? 1 + 0.22 * (1 - clamp((ms - 48) / 272)) ** 2.4 : 1;
    const defocus = mode ? mix(blurFrom, 0.36, smooth(ms / 76)) * (1 - smooth((ms - 76) / 142)) : 0;
    const pastScale = mix(outgoingScale, 1, coverage);
    const typePulse = mode ? mix(pulseFrom, 1, smooth(ms / 90)) * (1 - smooth((ms - 90) / 325)) : 0;
    const inkAge = (now - inkStart) * rate;
    const rows = entrances[view.index];
    const typeEnter = mode && rows ? smooth((ms - 96) / 162) : smooth(((mode ? f : shift) - 0.5) / 0.485);
    for (let i = 0; i < 3; i++) {
      const row = rows?.[i];
      view.rowScale[i] = row && inkAge < row[1] ? mix(row[0], 1, smooth(inkAge / row[1])) : 1;
    }
    // The original focus pulse peaks while the new title is still hidden.
    // Add a short crest on the filled runs as they become legible.
    view.solidLight = smooth(inkAge / 175) * (1 - smooth((inkAge - 175) / 350));
    view.typeEnter = typeEnter;
    const typeOffset = phase + boost * (1 - (1 - f) ** 3);
    const sweep = Math.sin(Math.PI * shift);
    const homeX = w * centerX,
      homeY = h * centerY;
    const travel = reduce.matches ? 1 : clamp(((now - since) * rate) / 365);
    pose = travel === 1 ? target : from.map((v, i) => mix(v, target[i], smooth(travel)));
    const span = Math.max(1, Math.min(h, w * 1.23));
    const drift = reduce.matches ? 0 : span * (port ? 0.72 : 1);
    const cx =
      mix(homeX + drift * pose[0], port ? w * 0.57 : Math.min(w * 0.426, w * 0.039 + h * 0.555), p) + px * 4 * p;
    const cy = mix(homeY + drift * pose[1], h * (port ? 0.373 : 0.57), p) + py * 3 * p;
    const angle = ((-9 * p - 3 * kick) * Math.PI) / 180;
    const zoom = mix(port ? 0.99 : 1.06, port ? 1.93 : 2.235, p) + kick * 0.23;
    // Absolute peak per destination, so repeating a hover cannot compound the zoom.
    displayedSize = pose[2];
    if (mode && !reduce.matches) {
      const peak = target[2] * 1.04;
      displayedSize =
        ms < 76 ? mix(sizeFrom, peak, smooth(ms / 76)) : mix(peak, target[2], 1 - (1 - clamp((ms - 76) / 244)) ** 2.4);
    }
    const radius = mix(spanRatio * (reduce.matches ? 1 : displayedSize), port ? 0.225 : 0.249, p);
    const look = Math.min(1, span / 760) * (1 - p);
    const lookX = 2 * px * look,
      lookY = 2 * py * look;
    const boxRadius = Math.min(h, w * 1.23) * radius * zoom;
    focus.style.cssText =
      'left:' + cx + 'px;top:' + cy + 'px;width:' + 1.91 * boxRadius + 'px;height:' + 1.86 * boxRadius + 'px;';
    focus.hidden = !!goal || p > 0.01;
    const u = clamp(((now - highlight) * rate) / 470);
    const light = reduce.matches ? 0 : Math.sin(u * Math.PI) ** 3;
    Object.assign(view, {
      defocus,
      typePulse,
      typeOffset,
      lookX: lookX / span,
      lookY: lookY / span,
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
      progress: mode ? f : shift,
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
        (cx - homeX - drift * pose[0] * (1 - p) + lookX * (m === 1 ? 5 : 13)) +
        'px,' +
        (cy - homeY - drift * pose[1] * (1 - p) + lookY * (m === 1 ? 5 : 13)) +
        'px,0) rotate(' +
        angle * m +
        'rad) scale(' +
        (1 + (zoom - 1) * m) +
        ')';
      layer.style.opacity = String(1 - p * 0.96);
    }
    if ((sky.firstElementChild as HTMLElement).hidden) {
      const leaving = mode && f < 0.19;
      flatLettering(letters, leaving ? view.previous : view.index);
      letters.style.opacity = String(0.45 * (leaving ? 1 - smooth(f / 0.19) : typeEnter));
      Array.from(letters.children).forEach((band, i) => {
        const style = (band as HTMLElement).style;
        style.scale = String(leaving ? 1 : view.rowScale[i]);
        if (i !== 1) style.opacity = String(leaving ? 0.76 : 0.76 + 0.24 * view.solidLight);
      });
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
        'px;filter:drop-shadow(0 0 12px #5858d488);border-radius:0;mask:none;overflow:visible';
      camera = orbit(depart, stops[view.index], smooth(1 - (1 - f) ** 1.45));
      const unit = Math.min(h, w * 1.23);
      const at = (x: number, y: number) => x * unit + 'px ' + y * unit + 'px';
      shards.forEach((pair, i) =>
        pair.forEach((part, j) => {
          const [x, y, z, size, tilt, roll] = echoes[i][j];
          const weight = i === view.index ? coverage : i === view.previous ? 1 - coverage : 0;
          part.hidden = !weight || p >= 0.99;
          if (part.hidden) return;
          const face = project(camera, i, x, y, z);
          part.style.position = 'absolute';
          part.style.zIndex = z < 0 ? '3' : '0';
          part.style.inset = '0';
          part.style.margin = 'auto';
          part.style.width = part.style.height = size * face.scale * unit * (port ? 1.52 : 2) + 'px';
          part.style.translate = at(face.x, face.y);
          part.style.transform = 'rotate(' + roll + 'rad) rotateY(' + (face.yaw + tilt) + 'rad)';
          part.style.opacity = String(0.48 * weight * (1 - p));
          part.style.filter = 'saturate(.7) brightness(.85)';
        }),
      );
      images.forEach((im, i) => {
        const incoming = i === view.index;
        const opacity = incoming ? coverage : i === view.previous && coverage < 1 ? (mode ? 1 : 1 - coverage) : 0;
        const face = project(camera, i),
          a = resting[i];
        const plane = im.parentElement!;
        plane.style.translate = at(face.x, face.y);
        plane.style.scale = String(face.scale);
        plane.style.transform = `perspective(${unit * 1.38}px) rotateZ(${a[2]}rad) rotateY(${-face.yaw - a[1]}rad) rotateX(${face.pitch + a[0]}rad)`;
        plane.style.zIndex = incoming ? '2' : '1';
        plane.hidden = opacity === 0;
        im.style.cssText = `position:absolute;inset:0;transform:translate(${lookX * 8}px,${lookY * 8}px) scale(${incoming ? scale : pastScale});
          opacity:${opacity};z-index:${Number(incoming && mode)};clip-path:${masks[i] ?? masks[0]};
          filter:saturate(${0.89 - 0.17 * p}) brightness(${0.8 - 0.4 * p}) blur(${defocus * 4}px);transition:none`;
      });
    }
    view.refresh?.();
    const inMotion = inkAge < (rows ? 800 : 525) || travel < 1 || f < 1 || k < 1 || u < 1;
    if (!reduce.matches && (inMotion || Math.abs(px - tx) + Math.abs(py - ty) > 0.002))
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
    } else if (!goal && !reduce.matches && performance.now() > inkStart + 800 / rate) {
      // Hovering the default ranked selection has no camera change.
      inkStart = performance.now();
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
    inkStart = -Infinity;
    change = -5000;
    duration = goal ? (swap ? 380 : 528) : 415;
    start = performance.now();
    highlight = goal ? start : -5000;
    redraw();
  }
  sky.firstElementChild?.addEventListener('webglcontextlost', () => requestAnimationFrame(redraw));
  window.addEventListener('resize', () => {
    measure();
    redraw();
  });
  function gaze(x: number, y: number) {
    tx = x;
    ty = y;
    if (!request && !reduce.matches) {
      lastFrame = performance.now();
      request = requestAnimationFrame(render);
    }
  }
  const center = () => gaze(0, 0);
  document.addEventListener('pointermove', (e) => {
    if (goal || reduce.matches || document.documentElement.hasAttribute('data-menu')) return;
    if (e.pointerType === 'mouse') gaze(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  });
  document.documentElement.addEventListener('mouseleave', center);
  window.addEventListener('blur', center);
  reduce.addEventListener('change', () => {
    tx = ty = 0;
    phase = view.typeOffset;
    boost = 0;
    inkStart = -Infinity;
    change = since = start = highlight = -5000;
    redraw();
  });
  redraw();
  return {
    move,
    pulse() {
      highlight = performance.now();
      redraw();
    },
    follow(x: number, y: number) {
      if (goal && !reduce.matches) gaze(x / innerWidth - 0.5, y / innerHeight - 0.5);
    },
  };
}
