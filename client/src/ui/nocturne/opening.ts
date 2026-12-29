import { openingPane } from '../loadingMotion';
import { starPath } from './dial';
import type { LiveFrame } from './bridge';

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// The HUD can redraw while friend and rank responses arrive. Target its live nodes.
function controls(hud: Document, t: number) {
  function enter(selector: string, start: number, dx: number, dy: number, delay = 0) {
    hud.querySelectorAll<HTMLElement>(selector).forEach((el, i) => {
      const at = start + delay * i;
      const distance = (1 - span(t, at, at + 0.198)) ** 3;
      el.style.opacity = distance ? String(1 - distance) : '';
      el.style.translate = distance ? dx * distance + 'px ' + dy * distance + 'px' : '';
    });
  }
  enter('header', 0.328, 0, -12);
  enter('.sigils', 0.4, 0, 0);
  enter('.mode-list', 0.31, 0, 0);
  enter('.mode', 0.35, 0, 7, 0.033);
  enter('.company', 0.595, 16, 0);
  enter('.foot', 0.598, 0, 10);
  enter('.feature2', 0.565, -12, 0);
}

/** The only gate is the first ready HOME. Reconnects, login and duel loaders
 * have separate destinations and keep their existing automatic completion. */
export function homeOpening(cover: HTMLElement, signal: AbortSignal) {
  return async () => {
    if (signal.aborted || !cover.isConnected) return;
    const frame = document.querySelector<LiveFrame>('#nocturne-home');
    const hud = frame?.contentDocument;
    const pane = openingPane(cover);
    const dial = cover.querySelector<HTMLElement>('.loading-dial');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    cover.classList.add('rift-complete');
    if (dial) dial.style.visibility = 'hidden';
    const cue = document.createElement('span');
    cue.className = 'rift-start ui-support';
    const language = frame?.loreHome?.data.language ?? document.documentElement.lang;
    const label =
      language === 'ja' ? 'クリックでスタート' : language === 'ko' ? '클릭하여 시작' : 'Click to start';
    const caption = document.createElement('span');
    caption.textContent = label;
    const star = document.createElement('i');
    star.className = 'rift-twin';
    star.setAttribute('aria-hidden', 'true');
    star.innerHTML =
      '<svg viewBox="0 0 40 40" preserveAspectRatio="none" fill="#f0fcff">' +
      `<path d="${starPath}"/>` +
      `<path d="${starPath}" transform="translate(20 20) scale(.74 .5) rotate(45) translate(-20 -20)" opacity=".74"/>` +
      '</svg>';
    cue.append(caption, star, star.cloneNode(true));
    cover.append(cue);
    cover.classList.add('rift-ready');
    cover.setAttribute('role', 'button');
    cover.setAttribute('aria-label', label);
    cover.tabIndex = 0;
    cover.focus({ preventScroll: true });
    return new Promise<void>((resolve) => {
      const events = new AbortController(),
        opts = { signal: events.signal };
      let raf = 0,
        timeout = 0,
        started = false;
      let animate: ((progress: number) => void) | undefined;
      const finish = () => {
        if (events.signal.aborted) return;
        events.abort();
        cancelAnimationFrame(raf);
        clearTimeout(timeout);
        try {
          animate?.(1);
        } catch {
          /* The HUD is still usable after context loss. */
        }
        if (hud && started) controls(hud, 1);

        cue.remove();
        resolve();
      };
      function start() {
        if (started || signal.aborted) return;
        started = true;
        cover.setAttribute('aria-disabled', 'true');
        cover.classList.add('rift-playing');
        if (
          !hud ||
          !frame?.loreHome ||
          frame.loreHome.tab !== 'home' ||
          !dial ||
          !pane ||
          reduced.matches ||
          document.hidden
        ) {
          const fade = cover.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 125, fill: 'forwards' });
          if (fade) fade.finished.then(finish, finish);
          else finish();
          return;
        }
        try {
          const library = hud.querySelector<HTMLElement>('.sky-library');
          const burst = pane.launch(frame.loreHome.launchRift);
          animate = (progress) => {
            burst(progress);
            if (!library || !hud.querySelector('.home-sky canvas[hidden]')) return;
            const travel = span(progress, 0.1, 1);
            const k = travel ** 3 * (4 - 3 * travel);
            library.style.opacity = progress === 1 ? '' : String(k);
            library.style.scale = progress === 1 ? '' : String(0.22 + 0.78 * k);
          };
        } catch {
          finish();
          return;
        }
        let last = performance.now(),
          elapsed = 0;
        cover.classList.add('rift-breaking');
        timeout = window.setTimeout(finish, 2900);
        const tick = (now: number) => {
          // Don't skip a whole wave of debris on a GPU stall.
          elapsed += Math.min(65, Math.max(0, now - last));
          last = now;
          const t = span(elapsed, 0, 2070);
          if (t >= 1 || !cover.isConnected || !hud.body || signal.aborted) return finish();
          try {
            animate!(t);
          } catch {
            return finish();
          }
          controls(hud, span(t, 0.6, 1));
          raf = requestAnimationFrame(tick);
        };
        reduced.addEventListener('change', finish, opts);
        document.addEventListener('visibilitychange', finish, opts);
        tick(last);
      }
      signal.addEventListener('abort', finish, opts);
      cover.addEventListener(
        'click',
        (e) => {
          if ((e.target as Element).closest('#startup-reload,.asset-retry')) return;
          start();
        },
        opts,
      );
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.repeat) return;
          if (started && e.key === 'Escape') finish();
          if (!started && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            start();
          }
        },
        opts,
      );
    });
  };
}
