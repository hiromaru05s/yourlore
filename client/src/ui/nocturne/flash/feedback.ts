// A detached reflection lives through a list refresh without delaying the action.
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const live = new Map<HTMLElement, HTMLElement>();
function reflect(button: HTMLElement, press: boolean) {
  if (motion.matches || button.matches(':disabled,[aria-disabled=true]') || !button.isConnected) return;
  const r = button.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const last = live.get(button);
  if (!press && last?.classList.contains('fill')) return;
  last?.remove();
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.className = 'lore-feedback ' + (press ? 'fill' : 'shine');

  const limit = button.closest('.pass-rail,.gift-list,.folio-list')?.getBoundingClientRect();
  const l = Math.max(r.x, limit?.x ?? 0),
    t = Math.max(r.y, limit?.y ?? 0);
  const w = Math.min(r.right, limit?.right ?? innerWidth) - l,
    h = Math.min(r.bottom, limit?.bottom ?? innerHeight) - t;
  if (w < 4 || h < 4) return;
  const rad = parseFloat(getComputedStyle(button).borderTopLeftRadius);
  layer.style.cssText = `left:${l}px;top:${t}px;width:${w}px;height:${h}px;border-radius:${rad || 4}px`;
  layer.innerHTML = '<i></i><b></b>';
  document.body.append(layer);
  live.set(button, layer);
  const stop = () => {
    if (live.get(button) === layer) live.delete(button);
    layer.remove();
  };
  layer.addEventListener('animationend', (e) => {
    if (e.target === layer) stop();
  });
  layer.addEventListener('animationcancel', stop, { once: true });
}
export function feedback() {
  const target = (e: Event) => (e.target as Element)?.closest<HTMLElement>('dialog.gift-inbox[open] button');
  document.addEventListener(
    'pointerover',
    (e) => {
      const el = target(e);
      if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget as Node)) reflect(el, false);
    },
    true,
  );
  document.addEventListener(
    'focusin',
    (e) => {
      const el = target(e);
      if (el?.matches(':focus-visible')) reflect(el, false);
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      const el = target(e);
      if (el) reflect(el, true);
    },
    true,
  );
  for (const type of ['resize', 'scroll'])
    window.addEventListener(
      type,
      () => {
        live.forEach((el) => el.remove());
        live.clear();
      },
      true,
    );
}
