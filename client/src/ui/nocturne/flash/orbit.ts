import { loungeText as L } from '../../loungeText';
import { esc } from '../../../i18n';

const paths = {
  next: 'M6 4l8 8-8 8M14 4l8 8-8 8',
  down: 'M3 8l9 8 9-8',
  swap: 'M3 9a9 9 0 0115-4l3 4M21 3v6h-6M21 15a9 9 0 01-15 4l-3-4M3 21v-6h6',
  ok: 'M2 12l7 7L22 5',
  all: 'M3 9h18v12H3zM1 5h22v4H1zM12 5v16M12 5Q5-4 5 3Q5 5 12 5Q19-4 19 3Q19 5 12 5',
};
export function glyph(name: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="${paths[name]}"/></svg>`;
}
export const star =
  '<span class="orbit-node" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 0Q13 10 23 12Q13 14 12 24Q11 14 1 12Q11 10 12 0"/></svg></span>';
export function orbitList(content: string, label: string) {
  return `<div class="orbit-deck"><div class="orbit-scroll" tabindex="0" aria-label="${esc(label)}"><i class="orbit-spine"></i><div class="orbit-flow">${content}</div></div>
  <div class="orbit-rail" hidden><button data-scroll="-1" aria-label="${L('上へ', 'Scroll up', '위로')}">${glyph('down')}</button><div class="orbit-track"><i></i></div><button data-scroll="1" aria-label="${L('下へ', 'Scroll down', '아래로')}">${glyph('down')}</button></div></div>`;
}
export function orbitFoot(label: string, count: number, busy = false) {
  return `<button class="orbit-all" data-all ${!count || busy ? 'disabled' : ''}>${glyph('all')}${label}${count ? '<b>' + count + '</b>' : ''}${glyph('next')}</button>`;
}
export const orbitRange = '<span class="orbit-range" aria-hidden="true"></span>';
const watchers = new WeakMap<HTMLElement, ResizeObserver>();

/** The controller lives in the HOME iframe. Data arrives (and may repaint) from the app. */
export function mountOrbit(box: HTMLDialogElement, top: number, phase: 'open' | 'tab' | 'read' | 'update') {
  const view = box.ownerDocument.defaultView!;
  watchers.get(box)?.disconnect();
  const root = box.querySelector<HTMLElement>('.orbit')!;
  const scroll = root.querySelector<HTMLElement>('.orbit-scroll');
  const reduced = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (scroll) {
    const flow = scroll.querySelector<HTMLElement>('.orbit-flow')!;
    const rail = root.querySelector<HTMLElement>('.orbit-rail')!;
    const track = rail.querySelector<HTMLElement>('.orbit-track')!;
    const thumb = track.firstElementChild as HTMLElement;
    const [up, down] = rail.querySelectorAll('button');
    const range = root.querySelector<HTMLElement>('.orbit-range')!;
    const pad = (n: number) => String(n).padStart(2, '0');
    const rows = Array.from(flow.children) as HTMLElement[];
    function sync() {
      if (!scroll || !scroll.isConnected) return;
      const h = scroll.clientHeight,
        total = Math.max(h, flow.offsetHeight),
        y = scroll.scrollTop;
      rail.hidden = total - h <= 2;
      if (rail.hidden) {
        range.textContent = '';
        return;
      }
      up.disabled = y <= 1;
      down.disabled = y + h >= total - 1;
      thumb.style.height = (100 * h) / total + '%';
      thumb.style.top = (100 * y) / total + '%';
      const first = rows.findIndex((row) => row.offsetTop + row.offsetHeight > y + 4);
      const last = rows.findIndex((row) => row.offsetTop >= y + h - 4);
      range.textContent =
        pad(first + 1) + '–' + pad(last < 0 ? rows.length : last) + ' / ' + pad(rows.length);
    }
    scroll.onscroll = sync;
    for (const b of [up, down])
      b.onclick = () =>
        scroll.scrollBy({
          top: Number(b.dataset.scroll) * scroll.clientHeight * 0.8,
          behavior: reduced ? 'instant' : 'smooth',
        });
    track.onpointerdown = (e) => {
      const grab =
        e.target === thumb ? e.clientY - thumb.getBoundingClientRect().top : thumb.offsetHeight / 2;
      track.setPointerCapture(e.pointerId);
      const move = (ev: PointerEvent) => {
        scroll.scrollTop =
          ((ev.clientY - track.getBoundingClientRect().top - grab) * flow.offsetHeight) / track.clientHeight;
      };
      track.onpointermove = move;
      track.onlostpointercapture = () => (track.onpointermove = null);
      move(e);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(scroll);
    observer.observe(flow);
    watchers.set(box, observer);
    scroll.scrollTop = top;
    sync();
  }
  if (phase === 'update' || reduced) return;
  const wait = phase === 'open' ? Math.max(0, Number(box.dataset.arrive) - Date.now()) : 0;
  const animate = (el: Element | null, keys: Keyframe[], at: number, ms: number) => {
    el?.animate(keys, {
      delay: wait + at,
      duration: ms,
      easing: 'cubic-bezier(.18,.81,.25,1)',
      fill: 'backwards',
    });
  };
  const wipe = [
    { clipPath: 'polygon(-12% 0,-8% 0,-18% 100%,-12% 100%)' },
    { clipPath: 'polygon(-12% 0,112% 0,101% 100%,-12% 100%)' },
  ];
  if (phase !== 'read') {
    if (phase === 'open') {
      animate(root.querySelector('.orbit-head'), wipe, 0, 295);
      animate(
        root.querySelector('.orbit-foot'),
        [
          { opacity: 0, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'none' },
        ],
        205,
        285,
      );
    }
    animate(
      root.querySelector('.orbit-rail'),
      [{ clipPath: 'inset(0 0 100%)' }, { clipPath: 'inset(0)' }],
      115,
      344,
    );
    animate(root.querySelector('.orbit-empty,.gift-empty,.gift-loading'), wipe, 85, 335);
    animate(root.querySelector('.orbit-spine'), [{ transform: 'scaleY(0)' }, { transform: 'none' }], 36, 320);
    const rows = root.querySelectorAll('.orbit-item');
    rows.forEach((row, i) => {
      if (i > 6) return;
      const t = 46 + i * 36;
      animate(
        row.querySelector('.orbit-node'),
        [
          { transform: 'scale(.16) rotate(-45deg)', opacity: 0 },
          { transform: 'scale(1.14) rotate(5deg)', opacity: 1, offset: 0.64 },
          { transform: 'none' },
        ],
        t,
        306,
      );
      animate(
        row.querySelector('.orbit-medal'),
        [
          { transform: 'perspective(260px) rotateY(-65deg) scale(.64)', opacity: 0 },
          { transform: 'perspective(260px) rotateY(6deg) scale(1.06)', opacity: 1, offset: 0.68 },
          { transform: 'none' },
        ],
        t + 16,
        350,
      );
      animate(row.querySelector('.orbit-strip'), wipe, t + 10, 320);
      animate(
        row.querySelector('.orbit-glint'),
        [
          { transform: 'translateX(-100%)', opacity: 0 },
          { opacity: 1, offset: 0.2 },
          { transform: 'translateX(115%)', opacity: 0 },
        ],
        t + 30,
        488,
      );
    });
  }
  const detail = root.querySelector('.orbit-letter');
  if (detail) {
    const t = phase === 'read' ? 0 : 108;
    animate(
      detail,
      [
        {
          transform: 'perspective(900px) rotateY(-29deg) translateX(-3%)',
          clipPath: 'polygon(0 0,0 0,0 100%,0 100%)',
        },
        { transform: 'none', clipPath: 'polygon(0 0,110% 0,100% 100%,0 100%)' },
      ],
      t,
      phase === 'read' ? 240 : 396,
    );
    animate(
      detail.querySelector('.orbit-glint'),
      [{ transform: 'translateX(-90%)' }, { transform: 'translateX(112%)' }],
      t,
      485,
    );
  }
}
export function releaseOrbit(box: HTMLDialogElement) {
  watchers.get(box)?.disconnect();
  watchers.delete(box);
}
