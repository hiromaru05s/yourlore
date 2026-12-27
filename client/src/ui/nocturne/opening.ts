import { openingClouds } from './openingClouds';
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
      const distance = (1 - span(t, at, at + .198)) ** 3;
      el.style.opacity = distance ? String(1 - distance) : '';
      el.style.translate = distance ? dx * distance + 'px ' + dy * distance + 'px' : '';
    });
  }
  enter('header', .53, 0, -12);
  enter('.sigils', .585, 0, 0);
  enter('.mode', .51, 0, 7, .033);
  enter('.company', .595, 16, 0);
  enter('.foot button', .598, 0, 10, .022);
  enter('.feature2', .665, -12, 0);
}

/** B06 — use the actual first HOME paint. Other destinations keep their short fade. */
export function homeOpening(cover: HTMLElement, signal: AbortSignal) {
  const sky = cover.querySelector<HTMLImageElement>('lore-west-bridge img');
  const place = cover.querySelector<HTMLElement>('.west-location');
  return () => {
    const frame = document.querySelector<LiveFrame>('#nocturne-home');
    const hud = frame?.contentDocument;
    const hero = hud?.querySelector<HTMLImageElement>('.scene img.live');
    const dial = cover.querySelector<HTMLElement>('.loading-dial');
    const lines = cover.querySelector<HTMLElement>('.loading-lines');
    const info = cover.querySelector<HTMLElement>('.loading-info');
    if (!frame || frame.loreHome?.tab !== 'home' || !hud || !hero?.naturalWidth ||
        !dial || !lines || !info || signal.aborted || document.hidden) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;
    return new Promise<void>(resolve => {
      const events = new AbortController();
      const opts = {signal: events.signal};
      let clouds: ReturnType<typeof openingClouds>;
      let next = 0;
      const finish = () => {
        if (events.signal.aborted) return;
        events.abort();
        window.clearTimeout(timeout);
        cancelAnimationFrame(next);
        controls(hud, 1);
        clouds?.dispose();
        resolve();
      };
      const timeout = window.setTimeout(finish, 2000);
      const tick = (now: number) => {
        if (!hero.isConnected || !cover.isConnected || signal.aborted) return finish();
        const t = span(now - start, 0, 1280);
        if (t >= 1) return finish();
        const leave = step(t, 0, .28);
        const size = Math.min(innerHeight, innerWidth);
        if (place) place.style.opacity = String(1 - step(t, 0, .21));
        info.style.opacity = String(1 - step(t, 0, .16));
        info.style.translate = '0 ' + step(t, 0, .21) * 8 + 'px';
        dial.style.opacity = String(1 - step(t, .015, .34));
        dial.style.scale = String(1 + .046 * leave);
        dial.style.filter = 'blur(' + leave * size * .011 + 'px)';
        lines.style.scale = String(1 + .085 * step(t, .01, .62));
        lines.style.filter = 'blur(' + step(t, .08, .46) * size * .008 + 'px)';
        cover.style.opacity = String(1 - step(t, .28, .61));
        controls(hud, t);
        try {
          clouds?.draw(t);
        } catch {
          clouds?.dispose();
          clouds = undefined;
        }
        next = requestAnimationFrame(tick);
      };
      signal.addEventListener('abort', finish, opts);
      reduced.addEventListener('change', finish, opts);
      document.addEventListener('visibilitychange', finish, opts);
      cover.addEventListener('click', finish, opts);
      window.addEventListener('keydown', e => {
        if (['Escape', ' ', 'Enter', 'Tab'].includes(e.key)) finish();
      }, opts);
      // GPU availability is independent of the menu's readiness.
      try { if (sky) clouds = openingClouds(hero, sky); } catch { /* Keep the focus transition. */ }
      const start = performance.now();
      tick(start);
    });
  };
}
