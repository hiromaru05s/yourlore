import { openingPane } from '../loadingMotion';
import type { LiveFrame } from './bridge';

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
function step(t: number, a: number, b: number) {
  const x = span(t, a, b);
  return x * x * (3 - 2 * x);
}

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
  enter('header', 0.425, 0, -12);
  enter('.sigils', 0.475, 0, 0);
  enter('.mode', 0.41, 0, 7, 0.033);
  enter('.company', 0.595, 16, 0);
  enter('.foot button', 0.598, 0, 10, 0.022);
  enter('.feature2', 0.565, -12, 0);
}

/** The only gate is the first ready HOME. Reconnects, login and duel loaders
 * have separate destinations and keep their existing automatic completion. */
export function homeOpening(cover: HTMLElement, signal: AbortSignal) {
  return () => {
    if (signal.aborted || !cover.isConnected) return;
    const frame = document.querySelector<LiveFrame>('#nocturne-home');
    const hud = frame?.contentDocument;
    const pane = openingPane(cover);
    const dial = cover.querySelector<HTMLElement>('.loading-dial');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rift-start';
    const language = frame?.loreHome?.data.language ?? document.documentElement.lang;
    const label = language === 'ja' ? 'クリックでスタート' : language === 'ko' ? '클릭하여 시작' : 'Click to start';
    const filigree =
      '<svg viewBox="0 0 100 22" aria-hidden="true"><path fill="currentColor" d="M0 11 60 10 64 11 60 12ZM69 11 74 7 79 11 74 15ZM80 11Q91 10 91 1Q92 10 100 11Q92 12 91 21Q91 12 80 11"/></svg>';
    button.innerHTML = '<span>' + filigree + '<b>' + label + '</b>' + filigree + '</span>';
    cover.append(button);
    cover.classList.add('rift-ready');
    cover.setAttribute('role', 'group');
    button.focus({ preventScroll: true });
    return new Promise<void>((resolve) => {
      const events = new AbortController(),
        opts = { signal: events.signal };
      let raf = 0,
        timeout = 0,
        started = false;
      const finish = () => {
        if (events.signal.aborted) return;
        events.abort();
        cancelAnimationFrame(raf);
        clearTimeout(timeout);
        if (hud && started) controls(hud, 1);
        frame?.loreHome?.entry?.(1);
        button.remove();
        resolve();
      };
      function start() {
        if (started || signal.aborted) return;
        started = true;
        button.disabled = true;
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
        const { draw, sheet } = pane,
          client = frame.loreHome;
        const zero = performance.now();
        cover.classList.add('rift-breaking');
        timeout = window.setTimeout(finish, 2100);
        const tick = (now: number) => {
          const t = span(now - zero, 0, 1240);
          if (t >= 1 || !cover.isConnected || !hud.body || signal.aborted) return finish();
          const release = step(t, 0, 0.13);
          dial.style.opacity = String(1 - release);
          dial.style.scale = String(1 - 0.24 * release);
          try {
            client.entry?.(t, t === 0 ? sheet : undefined);
            draw(1, t);
          } catch {
            return finish();
          }
          controls(hud, t);
          raf = requestAnimationFrame(tick);
        };
        reduced.addEventListener('change', finish, opts);
        document.addEventListener('visibilitychange', finish, opts);
        tick(zero);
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
