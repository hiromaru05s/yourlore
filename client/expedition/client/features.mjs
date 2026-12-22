// One stable button owns the announcement and its dialog, even while its art is sliding.
export function mountFeatures(rail, translate) {
  const feature = rail.querySelector('.mode-feature');
  const slides = [...rail.querySelectorAll('.feature-slide')];
  const dots = [...rail.querySelectorAll('[data-slide]')];
  const toggle = rail.querySelector('.feature-pause');
  const dwell = 6000;
  let current = 0, active = false, motion = false, paused = false;
  let visible = false, over = false, touch, timer;
  let animations = [];

  function localize() {
    const label = translate(paused ? '自動切り替えを再開' : '自動切り替えを一時停止');
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.classList.toggle('paused', paused);
  }
  function canRotate() {
    return active && motion && visible && !paused && !over && !touch &&
      !document.hidden && !rail.querySelector(':focus-visible:not(.feature-pause)') &&
      !document.querySelector('dialog[open],body.opened,body[data-split]');
  }
  function schedule() {
    clearTimeout(timer);
    if (canRotate()) timer = setTimeout(() => {
      if (canRotate()) step(1);
    }, dwell);
  }
  function settle() {
    for (const animation of animations) animation.cancel();
    animations = [];
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
  }
  function show(index, direction) {
    settle();
    if (index === current) return schedule();
    const from = slides[current], to = slides[index];
    current = index;
    from.setAttribute('aria-hidden', 'true');
    to.removeAttribute('aria-hidden');
    to.hidden = false;
    feature.setAttribute('aria-controls', to.dataset.dialog);
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
    if (motion) {
      const move = (node, a, b) => node.animate(
        [a, b].map(x => ({transform: 'translateX(' + x * direction + '%)'})),
        {duration: 420, easing: 'cubic-bezier(.2,.72,.16,1)', fill: 'both'}
      );
      animations = [move(from, 0, -100), move(to, 100, 0)];
      const incoming = animations[1];
      incoming.onfinish = () => { if (animations[1] === incoming) settle(); };
    } else settle();
    schedule();
  }
  function step(delta) {
    show((current + delta + slides.length) % slides.length, delta);
  }
  dots.forEach((dot, i) => {
    dot.onclick = () => show(i, i > current ? 1 : -1);
  });
  toggle.onclick = () => {
    paused = !paused;
    localize();
    schedule();
  };
  feature.onclick = () => {
    settle();
    document.getElementById(slides[current].dataset.dialog).showModal();
  };
  rail.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') { over = true; schedule(); }
  });
  rail.addEventListener('pointerleave', () => { over = false; schedule(); });
  rail.addEventListener('focusin', schedule);
  rail.addEventListener('focusout', () => queueMicrotask(schedule));
  feature.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
    schedule();
  }, { passive: true });
  feature.addEventListener('touchcancel', () => { touch = null; schedule(); });
  feature.addEventListener('touchend', e => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault();
      step(dx < 0 ? 1 : -1);
    } else schedule();
  }, { passive: false });

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) settle();
    schedule();
  });
  visibility.observe(rail);
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {attributes: true, attributeFilter: ['class', 'data-split']});
  for (const d of document.querySelectorAll('dialog')) {
    observer.observe(d, {attributes: true, attributeFilter: ['open']});
  }
  function sync(enabled, allowMotion) {
    active = enabled;
    motion = allowMotion;
    toggle.hidden = !motion;
    if (!active || !motion || document.hidden) settle();
    schedule();
  }
  localize();
  function destroy() {
    sync(false, false);
    visibility.disconnect();
    observer.disconnect();
  }
  return { sync, step, localize, destroy };
}
