// 05 星の回転. Both menus use the same timing and leave the resting pose to CSS.
export function selectionTurn() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set<Animation>();
  function stop() {
    reduced.removeEventListener('change', stop);
    document.removeEventListener('visibilitychange', stop);
    for (const animation of active) animation.cancel();
    active.clear();
  }

  function play(target: Element, frames: Keyframe[], duration: number, easing = 'cubic-bezier(.22,.63,.24,1)') {
    const animation = target.animate(frames, { duration, easing });
    active.add(animation);
    animation.onfinish = animation.oncancel = () => {
      if (active.delete(animation) && !active.size) stop();
    };
  }

  function start(marker: Element, icon: Element, tail: Element | null, color = 'var(--moon-ice)') {
    stop();
    if (reduced.matches || document.hidden) return;
    reduced.addEventListener('change', stop);
    document.addEventListener('visibilitychange', stop);
    play(marker, [
      { scale: 0.42, rotate: '-45deg', opacity: 0.55 },
      { scale: 1.09, rotate: '-5deg', opacity: 1, offset: 0.68 },
      { scale: 1, rotate: '0deg', opacity: 1 },
    ], 218, 'cubic-bezier(.23,.45,.32,1)');
    play(icon, [
      { color: '#ecfaff' }, { color: '#fff', offset: 0.34 }, { color },
    ], 210);
    if (tail) play(tail, [{ opacity: 0, translate: '-4px 0' }, { opacity: 1, translate: '0 0' }], 185);
  }
  return { start, stop };
}
