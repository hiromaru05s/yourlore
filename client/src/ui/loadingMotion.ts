import {riftPane} from './nocturne/riftOpening';
const panes = new WeakMap<HTMLElement, NonNullable<ReturnType<typeof riftPane>>>();
export const openingPane = (cover:HTMLElement) => panes.get(cover);

// The displayed percentage is an estimate. Reserve the end for the destination's
// actual readiness signal, including its first image decode. Times in ms.
type Stop = [time: number, fraction: number];
const waiting: Stop[] = [
  [0, 0], [140, .043], [360, .16], [650, .30], [1100, .46], [1850, .60],
  [3100, .72], [5100, .81], [8500, .89], [13500, .94], [23000, .98], [60000, .995],
];

function sample(stops: Stop[], time: number) {
  for (let i = 1; i < stops.length; i++) {
    const [end, b] = stops[i];
    if (time > end) continue;
    const [start, a] = stops[i - 1];
    return a + (b - a) * (time - start) / (end - start);
  }
  return stops.at(-1)![1];
}

export function loadingMotion(element: HTMLElement) {
  const meter = element.querySelector('progress');
  const number = element.querySelector<HTMLElement>('.loading-progress b');
  const parts = element.querySelectorAll<HTMLElement>('[data-gauge]');
  // A recovery-only document or a browser without Web Animations must
  // still reach login, expose errors and release the inert root.
  if (!meter || !number || !parts.length || !element.animate || !document.timeline) {
    return {
      cancel() {},
      async finish(signal: AbortSignal, ready: () => void, opening?: () => Promise<void> | undefined) {
        if (signal.aborted) return;
        if (meter) meter.value = 100;
        if (number) number.textContent = '100%';
        ready();
        await opening?.();
      },
    };
  }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let tracks: Animation[] = [];
  let stops = waiting;
  let last = -1;

  const digits = document.createTextNode('0');
  const unit = document.createElement('span');
  unit.textContent = '%';
  number.replaceChildren(digits, unit);
  const paint = (value: number) => {
    if (!reduced?.matches && panes.has(element)) {
      try { panes.get(element)?.draw(value); }
      catch { panes.delete(element); }
    }
    const percent = value === 1 ? 100 : Math.min(99, Math.floor(value * 100));
    if (percent === last) return;
    last = percent;
    meter.value = percent;
    digits.data = String(percent);
  };

  function position() {
    return sample(stops, Number(tracks[0]?.currentTime ?? 0));
  }
  function count() {
    paint(position());
    frame = requestAnimationFrame(count);
  }
  function cancel() {
    cancelAnimationFrame(frame);
    tracks.forEach(animation => animation.cancel());
    tracks = [];
  }

  // Only the integer label needs JS on each change. Both semicircles and
  // their leading star move on the compositor even while HOME mounts.
  function play(path: Stop[]) {
    cancel();
    stops = path;
    const duration = path.at(-1)![0];
    const points = path.slice();
    const split = path.findIndex(([, value]) => value > .5);
    if (split > 0) {
      const [t, a] = path[split - 1], [end, b] = path[split];
      points.splice(split, 0, [t + (end - t) * (.5 - a) / (b - a), .5]);
    }
    for (const part of parts) {
      const keys = points.map(([time, fraction]) => {
        const angle = fraction * 360;
        const transform = part.dataset.gauge === 'right' ? `rotate(${Math.min(180, angle)}deg)`
          : part.dataset.gauge === 'left' ? `rotate(${Math.max(0, angle - 180)}deg)`
          : part.dataset.gauge === 'line' ? `translate3d(${100 * fraction}%,0,0)`
          : `rotate(${angle}deg)`;
        return { offset: time / duration, transform };
      });
      const track = part.animate(keys, { duration, fill: 'both' });
      track.startTime = document.timeline.currentTime;
      tracks.push(track);
    }
    count();
  }
  play(waiting);

  return {
    cancel,
    async finish(signal: AbortSignal, ready: () => void, opening?: () => Promise<void> | undefined) {
      const from = position();
      const duration = reduced?.matches ? 110 : Math.round(180 + 320 * (1 - from));
      const path: Stop[] = [0, .12, .28, .45, .62, .78, .9, 1].map(t =>
        [t * duration, from + (1 - from) * t * t * (3 - 2 * t)]);
      // Reserve a visible final stretch on fast warm starts. Slow downloads
      // use the same fraction, so no crack ever retracts as assets arrive.
      if (opening && panes.has(element) && !reduced?.matches) {
        const lift = Math.max(0, .10 - from) * 610;
        const fracture = Math.max(0, 1 - Math.max(.10,from)) / .90;
        const span = Math.max(120, fracture * 1410);
        path.length = 0;
        if (lift > 0) path.push([0, from]);
        const start = Math.max(.10,from);
        for (const [x,y] of [[0,0],[.19,.16],[.37,.41],[.59,.58],[.78,.84],[1,1]])
          path.push([lift+x*span,start+(1-start)*y]);
      }
      const skip = () => { if (document.hidden) cancel(); };
      document.addEventListener('visibilitychange', skip);
      signal.addEventListener('abort', cancel, { once: true });
      try {
        if (!document.hidden && !signal.aborted) {
          play(path);
          await tracks[0].finished.catch(() => {});
        }
        if (signal.aborted) return;
        cancelAnimationFrame(frame);
        paint(1);
        ready();
        const transition = opening?.();
        if (transition) {
          await transition;
          return;
        }
        if (document.hidden || !tracks.length) return;
        const reveal = element.animate([{opacity: 1}, {opacity: 0}],
          { duration: reduced?.matches ? 65 : 190, easing: 'ease-in-out', fill: 'forwards' });
        tracks.push(reveal);
        await reveal.finished.catch(() => {});
      } finally {
        document.removeEventListener('visibilitychange', skip);
        signal.removeEventListener('abort', cancel);
        cancel();
      }
    },
  };
}

const active = new WeakMap<HTMLElement, ReturnType<typeof loadingMotion>>();
// Paint the sky under the studio fade without spending the first part of
// the progress bar or advancing the dissolve while the emblem is hidden.
export function prepareRift(element: HTMLElement) {
  if (panes.has(element)) return;
  const canvas = element.querySelector<HTMLCanvasElement>('.rift-pane');
  if (!canvas) return;
  try {
    const draw = riftPane(canvas);
    if (draw) panes.set(element, draw);
  } catch { /* The CSS sky and progress display remain usable. */ }
}

export function screenMotion(element: HTMLElement) {
  let motion = active.get(element);
  if (!motion) {
    prepareRift(element);
    motion = loadingMotion(element);
    active.set(element, motion);
  }
  return motion;
}
