// 04 即応. Select immediately. Only the neighbours compensate for the change
// in tab widths. Never animate the parent that carries the engraved strokes.
export function navigationMotion(world: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.18,.76,.14,1)';
  const tracks = new WeakMap<Element, Animation[]>();
  const tips = new WeakMap<Element, Animation>();

  function play(button: HTMLElement, previous?: HTMLElement) {
    const rail = button.parentElement;
    if (!rail || reduced.matches) return;
    tracks.get(rail)?.forEach((a) => a.cancel());
    const running: Animation[] = [];
    tracks.set(rail, running);
    const run = (el: Element | null, frames: Keyframe[], duration: number, delay = 0, easing = ease) => {
      if (el) running.push(el.animate(frames, { duration, delay, easing, fill: 'backwards' }));
    };
    const side = button.classList.contains('mode');
    const compact = side && document.body.hasAttribute('data-mail') && !button.matches(':hover,:focus-visible');
    const paper = button.querySelector((side ? (compact ? '.compact-face' : '.field') : '.dock') + ' .paper09');
    const icon = button.querySelector(side ? '.glyph' : '.dock-mark svg');
    if (!previous) {
      run(paper, [{ fill: '#dff6ff' }, { fill: '#8ce8ff', offset: 0.22 }, { fill: '#fff' }], 265);
      run(icon, [{ translate: '0 0' }, { translate: '0 2px', offset: 0.23 }, { translate: '0 0' }], 212);
      return;
    }
    if (!side) {
      const buttons = Array.from(rail.querySelectorAll<HTMLElement>('button'));
      const from = buttons.indexOf(previous),
        to = buttons.indexOf(button);
      const delta = (button.offsetWidth - previous.offsetWidth) * Math.sign(to - from);
      for (const other of buttons.slice(Math.min(from, to), Math.max(from, to) + 1)) {
        if (other === button) continue;
        const amount = delta * (other === previous ? 0.38 : 0.89);
        run(
          other.querySelector('.dock-mark'),
          [
            { translate: amount + 'px 0', opacity: 0.55 },
            { translate: '0 0', opacity: 1 },
          ],
          170,
          0,
          'cubic-bezier(.26,.07,.16,1)',
        );
      }
    }
    run(paper, [{ fill: '#fff' }, { fill: '#b8eefe', offset: 0.35 }, { fill: '#fff' }], 200);
    run(icon, [{ translate: '0 0' }, { translate: '0 -3px', offset: 0.34 }, { translate: '0 0' }], 225);
    if (side && !compact) {
      run(button.querySelector('small'), [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 215, 36);
    }
  }

  const control = (e: Event) => (e.target as Element).closest<HTMLElement>('.mode,.foot button');
  const active = '[aria-current],[aria-pressed=true]';
  world.addEventListener(
    'pointerover',
    (e) => {
      const b = control(e);
      if (!b || e.pointerType === 'touch' || reduced.matches || b.contains(e.relatedTarget as Node)) return;
      if (b.matches(active)) {
        if (tracks.get(b.parentElement!)?.some((a) => a.playState === 'running')) return;
        const side = b.classList.contains('mode');
        b
          .querySelector(side ? '.field .reflex09' : '.dock .reflex09')
          ?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (side ? 465 : 350) + 'px)' }], {
            duration: 550,
            easing: ease,
          });
      } else if (b.closest('.foot')) {
        b
          .querySelector('.dock-mark svg')
          ?.animate(
            [
              { transform: 'translateY(10%) scale(.91)' },
              { transform: 'translateY(-9%) scale(1.13)' },
              { transform: 'none' },
            ],
            { duration: 300, easing: ease },
          );
        const label = b.querySelector('span')!;
        tips.get(b)?.cancel();
        tips.set(
          b,
          label.animate(
            [
              { opacity: 0, translate: '0 .53em' },
              { opacity: 1, translate: '0 -.12em', offset: 0.68 },
              { opacity: 1, translate: '0 0' },
            ],
            { duration: 230, easing: ease },
          ),
        );
      }
    },
    true,
  );
  world.addEventListener(
    'click',
    (e) => {
      const b = control(e);
      if (!b) return;
      tips.get(b)?.cancel();
      if (b.matches(active)) play(b);
    },
    true,
  );
  return { change: play };
}
