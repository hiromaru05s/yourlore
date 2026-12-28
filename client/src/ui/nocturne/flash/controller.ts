import type { LiveFrame } from '../bridge';
import { scene } from './scene';
import { feedback } from './feedback';
import '../../../styles/giftInbox.css';
import './layout.css';
import './motion.css';
import './surface.css';

const kinds = ['quests', 'pass', 'achievements', 'mail'] as const;
export type Kind = (typeof kinds)[number];
// Two continuous bevels, open at the top and bottom. No dotted stroke.
const wing = `<path d="M-15 -35L-53 -2L-19 26L-45 -2Z" fill="#52e9ff" opacity=".48"/>
  <path d="M-15 -35L-53 -2L-19 26L-49 -2Z" fill="#e7ffff"/>
  <path d="M-51 -12Q-50 -3 -40 -2Q-50 -1 -51 8Q-52 -1 -62 -2Q-52 -3 -51 -12" fill="white"/>`;
// Hover and selection share the two cuts. The same surfaces move inward
// on press and remain in place as the panel refreshes.
const side = `<g class="catch"><g class="bevel">${wing}</g></g>`;
const light = `<svg class="sigil-light" viewBox="-50 -50 100 100" aria-hidden="true">
  ${side}<g transform="scale(-1 1)">${side}</g>
</svg>`;
export function homePanels(client: NonNullable<LiveFrame['loreHome']>) {
  const show = scene();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const trigger = (k: Kind) => document.querySelector<HTMLButtonElement>('.sigils [data-a=' + k + ']');
  let current: { kind: Kind; box: HTMLDialogElement; life: AbortController } | undefined;
  let entered = false,
    leaving = 0,
    remove = 0,
    started = 0;
  feedback();
  document.body.classList.add('lounge-active');
  document.body.dataset.cut = '1';
  document.body.dataset.take = '1';
  function sync() {
    for (const kind of kinds) {
      const b = trigger(kind);
      b?.setAttribute('aria-expanded', String(current?.kind === kind));
      b?.setAttribute('aria-haspopup', 'dialog');
      const icon = b?.querySelector('i');
      if (!icon) continue;
      if (!icon.querySelector('.sigil-light')) icon.insertAdjacentHTML('beforeend', light);
      icon.querySelector('.sigil-light')!.classList.toggle('seal', kind === current?.kind);
    }
  }
  function reset() {
    clearTimeout(leaving);
    leaving = 0;
  }
  function dismiss() {
    if (!leaving && current) leaving = window.setTimeout(() => close(), 225);
  }
  function close(swap = false) {
    if (!current) return;
    const { kind, box, life } = current;
    current = undefined;
    reset();
    life.abort();
    document.querySelectorAll('.lore-feedback').forEach((node) => node.remove());
    const restore = box.contains(document.activeElement);
    if (!reduce.matches && !swap) {
      box.inert = true;
      box.classList.add('fold-away');
      box.removeAttribute('open');
      box.animate(
        [
          { opacity: 1, clipPath: 'inset(0)' },
          { opacity: 0.9, clipPath: 'inset(2% 0)', offset: 0.23 },
          { opacity: 0, transform: 'translateX(5vw) scale(.945)', clipPath: 'inset(50% 0 50% 90%)' },
        ],
        { duration: 206, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'both' },
      ).onfinish = () => box.remove();
    } else box.remove();
    sync();
    if (swap) return;
    show.close();
    document.body.dataset.mail = 'exit';
    if (restore) trigger(kind)?.focus({ preventScroll: true });
    client.sound('draw', 1.32);
    remove = window.setTimeout(
      () => {
        delete document.body.dataset.mail;
        show.clear();
        box.remove();
      },
      reduce.matches ? 0 : 240,
    );
  }
  function toggle(kind: Kind) {
    if (current?.kind === kind) {
      close();
      return;
    }
    const swap = !!current;
    if (current) close(true);
    clearTimeout(remove);
    document.querySelector('.fold-away')?.remove();
    reset();
    entered = false;
    started = performance.now();
    const box = document.createElement('dialog'),
      life = new AbortController();
    box.className = 'gift-inbox' + (kind === 'mail' ? '' : ' folio ' + kind);
    box.setAttribute('aria-label', trigger(kind)?.textContent || kind);
    box.setAttribute('open', '');
    box.tabIndex = -1;
    document.body.dataset.mail = 'in';
    document.body.append(box);
    current = { kind, box, life };
    sync();
    client.sound('draw', [1.03, 1.22, 0.93, 1.17][kinds.indexOf(kind)]);
    client.panel(kind, box, life.signal);
    show.launch(box, kind, swap, life.signal);
    box.focus({ preventScroll: true });
    box.addEventListener(
      'click',
      (e) => {
        if (
          (e.target as Element).closest(
            '[data-letter],[data-tab],[data-reload],[data-section],[data-level],[data-replace],[data-cancel],[data-confirm]',
          )
        )
          show.read(box);
      },
      { signal: life.signal },
    );
    box.addEventListener(
      'reward',
      () => {
        show.claim();
        client.sound('coin', 1);
      },
      { signal: life.signal },
    );
  }
  document.addEventListener('pointermove', (e) => {
    if (!current || e.pointerType !== 'mouse' || (!e.movementX && !e.movementY)) return;
    const { kind, box } = current,
      x = e.clientX,
      y = e.clientY;
    show.follow(x, y);
    const r = {
      left: box.offsetLeft - box.offsetWidth / 2,
      right: box.offsetLeft + box.offsetWidth / 2,
      top: box.offsetTop - box.offsetHeight / 2,
      bottom: box.offsetTop + box.offsetHeight / 2,
    };
    const a = trigger(kind)!.getBoundingClientRect();
    if ((e.target as Element).closest('.sigils,.mode-area .mode') || e.buttons) {
      reset();
      return;
    }
    if (x > r.left - 13 && x < r.right + 13 && y > r.top - 13 && y < r.bottom + 13) {
      entered = true;
      reset();
      return;
    }
    if (!entered) {
      const from = performance.now() - started;
      const ratio = Math.min(1, Math.max(0, (y - a.bottom) / (r.bottom - a.bottom || 1)));
      if (
        x > Math.min(a.left + (r.left - a.left) * ratio, r.left) - 25 &&
        x < r.right + 20 &&
        y > a.top - 24 &&
        y < r.bottom + 10 &&
        !(e.target as Element).closest('[data-a]')
      ) {
        reset();
        leaving = window.setTimeout(() => close(), 740);
        return;
      }
      if (from < 370) {
        reset();
        leaving = window.setTimeout(() => close(), 625 - from);
        return;
      }
    }
    dismiss();
  });
  document.documentElement.addEventListener('mouseleave', dismiss);
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!current) return;
      if (
        current.box.contains(e.target as Node) ||
        (e.target as Element).closest('.sigils,.mode-area .mode')
      ) {
        reset();
        return;
      }
      close();
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (!current || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    reset();
    if (e.key === 'Escape') {
      e.preventDefault();
      const cancel = current.box.querySelector<HTMLButtonElement>('[data-cancel]');
      if (cancel) cancel.click();
      else close();
    } else if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const direction = e.key === 'ArrowLeft' ? -1 : 1;
      const level = (e.target as Element).closest('button[data-level]');
      if (level) {
        const next = (
          direction < 0 ? level.previousElementSibling : level.nextElementSibling
        ) as HTMLButtonElement | null;
        next?.click();
      } else toggle(kinds[(kinds.indexOf(current.kind) + direction + 4) % 4]);
    }
  });
  return {
    sync,
    close,
    active: () => !!current,
    handle(el: HTMLButtonElement) {
      const key = el.dataset.a as Kind;
      if (!kinds.includes(key) || client.data.account === 'local-guest-user') {
        close();
        return false;
      }
      toggle(key);
      return true;
    },
  };
}
