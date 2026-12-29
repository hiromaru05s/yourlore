import { light } from './particles';
import type { LiveFrame } from '../bridge';
import { scene } from './scene';
import { feedback } from './feedback';
import '../../../styles/giftInbox.css';
import './layout.css';
import './motion.css';
import './surface.css';
import './orbit.css';

const kinds = ['quests', 'pass', 'achievements', 'mail'] as const;
export type Kind = (typeof kinds)[number];
// The pass shortcut falls through to the HOME notice, never a dialog.
const panels: readonly Kind[] = kinds.filter(kind => kind !== 'pass');
export function homePanels(client: NonNullable<LiveFrame['loreHome']>) {
  const show = scene();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const trigger = (k: Kind) => document.querySelector<HTMLButtonElement>('.sigils [data-a=' + k + ']');
  let current: { kind: Kind; box: HTMLDialogElement; life: AbortController } | undefined;
  let remove = 0;
  feedback();
  document.body.classList.add('lounge-active');
  document.body.dataset.cut = '1';
  document.body.dataset.take = '1';
  function sync() {
    for (const kind of kinds) {
      const b = trigger(kind);
      if (panels.includes(kind)) {
        b?.setAttribute('aria-expanded', String(current?.kind === kind));
        b?.setAttribute('aria-haspopup', 'dialog');
      }
      const icon = b?.querySelector('i');
      if (!icon) continue;
      if (!icon.querySelector('.sigil-light')) icon.insertAdjacentHTML('beforeend', light);
      icon.querySelector('.sigil-light')!.classList.toggle('seal', kind === current?.kind);
    }
  }
  function close(swap = false) {
    if (!current) return;
    const { kind, box, life } = current;
    current = undefined;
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
    const icon = trigger(kind)?.querySelector('i');
    if (icon && !reduce.matches) {
      icon
        .getAnimations()
        .find((a) => a.id === 'seal-pop')
        ?.cancel();
      icon.animate(
        [
          { transform: 'none', easing: 'ease-out' },
          {
            transform: 'translateY(1px) scale(1.04,.91)',
            offset: 0.14,
            easing: 'cubic-bezier(.16,.78,.28,1)',
          },
          { transform: 'translateY(-13%) scale(1.13)', offset: 0.45, easing: 'cubic-bezier(.45,0,.7,1)' },
          { transform: 'translateY(2%) scale(.98)', offset: 0.78, easing: 'ease-out' },
          { transform: 'none' },
        ],
        { id: 'seal-pop', duration: 414 },
      );
    }
    const swap = !!current;
    if (current) close(true);
    clearTimeout(remove);
    document.querySelector('.fold-away')?.remove();
    const box = document.createElement('dialog'),
      life = new AbortController();
    box.className = 'gift-inbox' + (kind === 'mail' ? '' : ' folio ' + kind);
    box.setAttribute('aria-label', trigger(kind)?.textContent || kind);
    box.setAttribute('open', '');
    box.tabIndex = -1;
    if (kind !== 'pass') {
      box.classList.add('orbit-panel');
      box.dataset.arrive = String(Date.now() + 316);
    }
    document.body.dataset.mail = 'in';
    document.body.append(box);
    current = { kind, box, life };
    sync();
    client.sound('draw', [1.03, 1.22, 0.93, 1.17][kinds.indexOf(kind)]);
    client.panel(kind, box, life.signal);
    show.launch(box, kind, swap, life.signal);
    box.focus({ preventScroll: true });
    // Capture before the inbox replaces its buttons. Launch only on a confirmed receipt.
    let source: DOMRect | undefined;
    if (kind !== 'pass')
      box.addEventListener(
        'click',
        (e) => {
          const button = (e.target as Element).closest('.orbit-take, .orbit-all');
          if (!button || button.matches('[data-confirm]') || box.getAttribute('aria-busy') === 'true') return;
          source = box.querySelector('.orbit .lds-shard') ? button.getBoundingClientRect() : undefined;
        },
        { capture: true, signal: life.signal },
      );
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
        show.claim(source, life.signal);
        source = undefined;
        client.sound('coin', 1);
      },
      { signal: life.signal },
    );
  }
  document.addEventListener('pointermove', (e) => {
    if (current && e.pointerType === 'mouse') show.follow(e.clientX, e.clientY);
  });
  // The clipped sheet extends beyond the dialog, especially at the left edge.
  document.addEventListener(
    'click',
    (e) => {
      if (!current || !(e.target instanceof Element)) return;
      if (current.box.contains(e.target) || e.target.closest('.sigils [data-a], #delivery .blade')) return;
      close();
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (!current || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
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
      } else toggle(panels[(panels.indexOf(current.kind) + direction + panels.length) % panels.length]);
    }
  });
  return {
    sync,
    close,
    active: () => !!current,
    handle(el: HTMLButtonElement) {
      const key = el.dataset.a as Kind;
      if (!panels.includes(key) || client.data.account === 'local-guest-user') {
        close();
        return false;
      }
      toggle(key);
      return true;
    },
  };
}
