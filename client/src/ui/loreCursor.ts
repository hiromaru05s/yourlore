import { preference } from './devicePreferences';
import '../styles/loreCursor.css';
import { clickLifetime, clickSurface, paintClick } from './clickBurst';
import { CursorPress, paintPress } from './cursorPress';
import { box, createDialPainter } from './cursorDial';

function layer(name: string) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lore-cursor-' + name;
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  return canvas;
}

// Do not capture the pointer: the board, deck and dialogs own the gesture.
function raise(canvas: HTMLCanvasElement) {
  if (!canvas.showPopover || !canvas.isConnected) return;
  canvas.popover = 'manual';
  if (canvas.matches(':popover-open')) canvas.hidePopover();
  canvas.showPopover();
}

export function installLoreCursor(): () => void {
  const root = document.documentElement;
  const dial = layer('dial'),
    press = layer('press');
  const brush = press.getContext('2d'),
    clock = dial.getContext('2d', { willReadFrequently: true });
  const hand = new CursorPress();
  const fine = matchMedia('(any-pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const options = { capture: true, passive: true, signal: events.signal };
  const bursts = new Map<HTMLCanvasElement, { start: number; reduced: boolean; ctx: CanvasRenderingContext2D }>();
  let painter: ReturnType<typeof createDialPainter> = null;
  let busy = false,
    hot = false,
    frame = 0;
  let modal: Element | null = null;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  function stopPress() {
    hand.cancel();
    delete root.dataset.lorePress;
    if (press.popover) press.popover = null;
  }
  function renderDial(now: number) {
    if (!busy || !clock || !painter) return;
    const size = Math.round(box * Math.min(4, devicePixelRatio || 1));
    if (dial.width !== size) dial.width = dial.height = size;
    painter(clock, reduced.matches ? 0 : now);
  }
  // CSS also changes when loading finishes under a stationary mouse.
  const visibility = new ResizeObserver(([entry]) => {
    busy = entry.contentRect.width > 0;
    if (!busy) return;
    if (hand.down) stopPress();
    renderDial(performance.now());
    if (!reduced.matches) schedule();
  });
  visibility.observe(dial);
  function renderPress(now: number) {
    if (!brush || !root.hasAttribute('data-lore-press')) return;
    const state = hand.sample(now, reduced.matches);
    if (!state.active) {
      stopPress();
      return;
    }
    const size = Math.round(48 * Math.min(4, Math.max(2, devicePixelRatio || 1)));
    if (press.width !== size) press.width = press.height = size;
    const d = size / 48;
    brush.setTransform(d, 0, 0, d, 4 * d, 4 * d);
    brush.clearRect(-4, -4, 48, 48);
    paintPress(brush, state, hot);
  }
  function draw(now: number) {
    frame = 0;
    for (const [canvas, burst] of bursts) {
      const duration = burst.reduced ? 125 : clickLifetime;
      const t = Math.max(0, (now - burst.start) / duration);
      if (t >= 1) {
        canvas.remove();
        bursts.delete(canvas);
      } else paintClick(burst.ctx, t, burst.reduced);
    }
    renderDial(now);
    renderPress(now);
    if (bursts.size || (!reduced.matches && (busy || root.hasAttribute('data-lore-press')))) schedule();
  }
  function fire(x: number, y: number) {
    const canvas = layer('burst');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      return;
    }
    canvas.dataset.clickStyle = 'flare';
    canvas.width = canvas.height = Math.ceil(clickSurface * Math.min(3, devicePixelRatio || 1));
    canvas.style.width = canvas.style.height = clickSurface + 'px';
    canvas.style.left = x - clickSurface / 2 + 'px';
    canvas.style.top = y - clickSurface / 2 + 'px';
    raise(canvas);
    bursts.set(canvas, { start: performance.now(), reduced: reduced.matches, ctx });
    paintClick(ctx, 0, reduced.matches);
    schedule();
  }
  function hide() {
    delete root.dataset.loreMouse;
    stopPress();
    if (dial.popover) dial.popover = null;
    modal = null;
    // The ResizeObserver owns busy. A same-frame leave/re-entry may keep the same size.
  }
  function reset() {
    hide();
    cancelAnimationFrame(frame);
    frame = 0;
    for (const canvas of bursts.keys()) canvas.remove();
    bursts.clear();
  }
  function locate(e: PointerEvent) {
    if (e.pointerType !== 'mouse' || !fine.matches) {
      hide();
      return;
    }
    const target = e.target;
    if (!(target instanceof Element)) return;
    const x = e.clientX,
      y = e.clientY;
    if (clock && !painter && typeof Path2D === 'function') painter = createDialPainter();
    if (painter && !root.hasAttribute('data-lore-mouse')) root.dataset.loreMouse = '';
    dial.style.transform = `translate3d(${x - box / 2}px,${y - box / 2}px,0)`;
    const dialog = target.closest('dialog:modal');
    if (dialog && dialog !== modal) {
      raise(dial);
      if (hand.down) raise(press);
    }
    modal = dialog;
    if (e.type !== 'pointermove')
      hot = getComputedStyle(target).getPropertyValue('--lore-actionable').trim() === '1';
    if (e.type === 'pointerdown' || root.hasAttribute('data-lore-press')) {
      press.style.transform = `translate3d(${x - 4}px,${y - 4}px,0)`;
    }
    if (hand.down) {
      const now = performance.now();
      if (!(e.buttons & 1)) {
        hand.finish(now);
        schedule();
      } else if (e.type === 'pointermove') hand.move(now, x, y);
    }
  }
  window.addEventListener('pointermove', locate, options);
  window.addEventListener('pointerover', locate, options);
  window.addEventListener('pointerup', locate, options);
  window.addEventListener(
    'pointerdown',
    (e) => {
      locate(e);
      if (e.pointerType !== 'mouse' || e.button !== 0 || !fine.matches) return;
      const target = e.target;
      if (!(target instanceof Element) || target.closest(':disabled,[aria-disabled="true"],[data-block-reason]'))
        return;
      if (getComputedStyle(target).getPropertyValue('--lore-pointer-dial-display').trim() === 'block') return;
      if (preference('clicks') === 'off') return;
      fire(e.clientX, e.clientY);
      if (!brush) return;
      hand.begin(performance.now(), e.clientX, e.clientY);
      root.dataset.lorePress = '';
      renderPress(performance.now());
      raise(press);
    },
    options,
  );
  window.addEventListener(
    'pointerout',
    (e) => {
      if (!e.relatedTarget) hide();
    },
    options,
  );
  window.addEventListener('pointercancel', reset, options);
  window.addEventListener('blur', reset, { signal: events.signal });
  window.addEventListener('pagehide', reset, options);
  document.addEventListener('visibilitychange', reset, options);
  fine.addEventListener('change', reset, options);
  reduced.addEventListener('change', schedule, options);
  window.addEventListener('resize', schedule, options);
  return () => {
    events.abort();
    visibility.disconnect();
    reset();
    press.remove();
    dial.remove();
  };
}
