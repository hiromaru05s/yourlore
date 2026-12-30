import { getEffectsVolume } from '../sound';
import type { LiveFrame } from './bridge';
import './attune.css';

const instances = new WeakMap<HTMLElement, ReturnType<typeof create>>();
export function attune(cover: HTMLElement) {
  let instance = instances.get(cover);
  if (!instance) {
    instance = create(cover);
    instances.set(cover, instance);
  }
  return instance;
}

function create(cover: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const height = Math.max(innerHeight, screen.height) * devicePixelRatio;
  const quality = height > 1650 ? 2160 : height > 1150 ? 1440 : 1080;
  const life = new AbortController(),
    opts = { signal: life.signal };
  const meter = cover.querySelector('progress')!;
  const digits = cover.querySelector('b')!;
  const label = document.createElement('span');
  label.className = 'inscription-meter';
  const layer = document.createElement('div');
  layer.className = 'attune';
  layer.ariaHidden = 'true';
  function movie(id: string) {
    const v = document.createElement('video');
    v.playsInline = true;
    v.preload = 'auto';
    v.disablePictureInPicture = true;
    if (!reduce.matches) v.src = '/art/attune-v1/' + id + '-' + quality + '.mp4';
    layer.append(v);
    return v;
  }
  const draw = movie('draw'),
    open = movie('open');
  cover.classList.add('inscribing');
  cover.prepend(layer, label);
  open.style.visibility = 'hidden';
  const volume = () => {
    open.volume = draw.volume = getEffectsVolume() ** 2;
  };
  volume();
  document.addEventListener('lore:volume-change', volume, opts);
  let raf = 0,
    canFinish = false,
    failed = false,
    started = false,
    whiteTimer = 0;
  let resolve!: () => void, leave: (() => void) | undefined;
  const drawn = new Promise<void>((r) => {
    resolve = r;
  });
  const percent = (n: number) => {
    if (label.textContent === n + '%') return;
    meter.value = n;
    digits.textContent = label.textContent = n + '%';
  };
  function cancel() {
    if (life.signal.aborted) return;
    life.abort();
    cancelAnimationFrame(raf);
    resolve();
    leave?.();
    clearTimeout(whiteTimer);
    for (const v of [draw, open]) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
    layer.remove();
    label.remove();
    cover.classList.remove('inscribing', 'awaiting', 'white-hold', 'passing');
    instances.delete(cover);
  }
  const still = () => {
    layer.classList.add('still');
    layer.style.backgroundImage = 'url("/art/attune-v1/hold.webp")';
  };
  const fail = () => {
    cancelAnimationFrame(raf);
    draw.pause();
    failed = true;
    draw.style.visibility = 'hidden';
    still();
    resolve();
  };
  const watch = () => {
    if (life.signal.aborted) return;
    if (draw.error) {
      fail();
      return;
    }
    const f = Math.min(177, Math.floor(draw.currentTime * 60));
    cover.dataset.frame = String(Math.min(176, f));
    percent(Math.min(99, Math.floor((100 * f) / 177)));
    if (!canFinish && f >= 142 && !draw.paused) draw.playbackRate = Math.max(0.3, (169 - f) / 27);
    if (!canFinish && f >= 169 && !draw.paused) draw.pause();
    if (draw.ended) {
      resolve();
      return;
    }
    raf = requestAnimationFrame(watch);
  };
  function playDraw() {
    draw.play().catch((e) => {
      if (life.signal.aborted || e.name === 'AbortError') return;
      if (e.name !== 'NotAllowedError') return fail();
      draw.muted = true;
      draw.play().catch((e) => {
        if (e.name !== 'AbortError') fail();
      });
      cover.addEventListener(
        'pointerdown',
        () => {
          draw.muted = false;
        },
        { ...opts, once: true },
      );
    });
  }
  percent(0);
  if (reduce.matches) {
    still();
    resolve();
  } else {
    playDraw();
    watch();
  }
  function prompt() {
    const frame = document.querySelector<LiveFrame>('#nocturne-home');
    const lang = frame?.loreHome?.data.language ?? document.documentElement.lang;
    label.className = 'invitation';
    label.textContent =
      lang === 'ko' ? '클릭하여 시작' : lang === 'en' ? 'Click to start' : 'クリックでスタート';
    cover.classList.add('awaiting');
    cover.setAttribute('role', 'button');
    cover.setAttribute('aria-label', label.textContent);
    cover.tabIndex = 0;
    cover.focus({ preventScroll: true });
    layer.classList.add('holding');
    return new Promise<void>((done) => {
      leave = done;
      function begin() {
        if (started || life.signal.aborted) return;
        started = true;
        label.remove();
        cover.classList.replace('awaiting', 'passing');
        cover.setAttribute('aria-disabled', 'true');
        if (failed || reduce.matches || !frame?.contentDocument || open.error) {
          done();
          return;
        }
        let previous = 0, last = performance.now();
        const tick = (now: number) => {
          if (life.signal.aborted) return;
          const elapsed = open.currentTime * 60;
          if (elapsed > previous) {
            previous = elapsed;
            last = now;
          }
          if (open.error || now - last > 4000 || !cover.isConnected) {
            done();
            return;
          }
          // F178..289 + 56 output frames for F290..373 + F374..542.
          // Start the hold on the rendered white frame, independent of buffering.
          if (elapsed >= 337 || open.ended) {
            open.pause();
            cover.dataset.frame = '543';
            cover.classList.add('white-hold');
            whiteTimer = window.setTimeout(done, 1000);
            return;
          }
          if (elapsed > 0 && open.style.visibility) {
            open.style.visibility = '';
            draw.style.visibility = 'hidden';
            layer.classList.remove('holding');
          }
          const source = elapsed < 112 ? 178 + elapsed : elapsed < 168 ? 290 + (elapsed - 112) * 1.5 : 206 + elapsed;
          cover.dataset.frame = String(Math.floor(source));
          raf = requestAnimationFrame(tick);
        };
        open.play().catch(() => done());
        raf = requestAnimationFrame(tick);
        document.addEventListener(
          'visibilitychange',
          () => {
            if (document.hidden) done();
          },
          opts,
        );
        reduce.addEventListener('change', () => done(), opts);
      }
      cover.addEventListener('click', begin, opts);
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.repeat) return;
          if (started && e.key === 'Escape') done();
          else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            begin();
          }
        },
        opts,
      );
    });
  }
  return {
    cancel,
    open: prompt,
    async finish(signal: AbortSignal, ready: () => void, opening?: () => Promise<void> | undefined) {
      signal.addEventListener('abort', cancel, { once: true });
      if (!opening) {
        percent(100);
        ready();
        return;
      }
      canFinish = true;
      draw.playbackRate = 1;
      if (draw.paused && !draw.ended && draw.currentTime >= 2.7 && !reduce.matches) playDraw();
      const guard = setTimeout(fail, 12000);
      await drawn;
      clearTimeout(guard);
      if (signal.aborted) return;
      percent(100);
      cover.dataset.frame = '177';
      ready();
      await opening();
    },
  };
}
