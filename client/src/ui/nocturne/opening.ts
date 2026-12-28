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

/** B06 — use the actual first HOME paint. Other destinations keep their short fade. */
export function homeOpening(cover: HTMLElement, signal: AbortSignal) {
  const draw = openingPane(cover);
  return () => {
    const frame = document.querySelector<LiveFrame>('#nocturne-home');
    const hud = frame?.contentDocument;
    const scene = hud?.querySelector('.home-sky');
    const dial = cover.querySelector<HTMLElement>('.loading-dial');
    const info = cover.querySelector<HTMLElement>('.loading-info');
    if (
      !frame ||
      frame.loreHome?.tab !== 'home' ||
      !hud ||
      !scene ||
      !dial ||
      !info ||
      signal.aborted ||
      document.hidden
    )
      return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;
    return new Promise<void>((resolve) => {
      const events = new AbortController();
      const opts = { signal: events.signal };

      let next = 0;
      const finish = () => {
        if (events.signal.aborted) return;
        events.abort();
        window.clearTimeout(timeout);
        cancelAnimationFrame(next);
        controls(hud, 1);
        resolve();
      };
      const timeout = window.setTimeout(finish, 2000);
      const tick = (now: number) => {
        if (!scene.isConnected || !cover.isConnected || signal.aborted) return finish();
        const t = span(now - start, 0, 970);
        if (t >= 1) return finish();
        const leave = step(t, 0, 0.28);
        const size = Math.min(innerHeight, innerWidth);

        info.style.opacity = String(1 - step(t, 0, 0.16));
        info.style.translate = '0 ' + step(t, 0, 0.21) * 8 + 'px';
        dial.style.opacity = String(1 - step(t, 0.015, 0.19));
        dial.style.scale = String(1 + 0.046 * leave);
        dial.style.filter = 'blur(' + leave * size * 0.011 + 'px)';
        if (draw) {
          cover.classList.add('rift-breaking');
          try {
            draw(1, t);
          } catch {
            return finish();
          }
        } else cover.style.opacity = String(1 - step(t, 0.24, 0.62));
        controls(hud, t);
        next = requestAnimationFrame(tick);
      };
      signal.addEventListener('abort', finish, opts);
      reduced.addEventListener('change', finish, opts);
      document.addEventListener('visibilitychange', finish, opts);
      cover.addEventListener('click', finish, opts);
      window.addEventListener(
        'keydown',
        (e) => {
          if (['Escape', ' ', 'Enter', 'Tab'].includes(e.key)) finish();
        },
        opts,
      );
      const start = performance.now();
      tick(start);
    });
  };
}
