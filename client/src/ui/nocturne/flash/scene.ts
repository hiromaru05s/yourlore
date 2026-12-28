import { attune } from './camera';
import type { Kind } from './controller';
const glyphs: Record<string, [number, string]> = {
  M: [129, 'M0 110V0H47L65 51 83 0H129V110H95V48L74 110H53L34 48V110Z'],
  A: [
    127,
    'M0 110 40 0H87L127 110H89L83 92H43L37 110ZM63 21Q60 54 42 59Q60 60 63 84Q66 60 84 59Q66 54 63 21',
  ],
  I: [36, 'M0 0H36V110H0Z'],
  L: [83, 'M0 0H36V80H83L73 110H0Z'],
  P: [106, 'M0 0H84L106 22V61L84 82H35V110H0ZM35 28V55H63L70 48V35L63 28Z'],
  S: [102, 'M100 29H37L33 33V37L39 41H83L102 60V91L83 110H0V81H64L69 77V73L63 69H18L0 51V20L20 0H100Z'],
  Q: [114, 'M0 22 22 0H87L109 22V85L114 110H22L0 88ZM55 12Q51 49 28 55Q51 61 55 96Q59 61 82 55Q59 49 55 12Z'],
  U: [108, 'M0 0H36V74L44 82H64L72 74V0H108V86L84 110H24L0 86Z'],
  E: [96, 'M0 0H96V27H35V42H88V67H35V83H96V110H0Z'],
  T: [106, 'M0 0H106V30H71V110H35V30H0Z'],
  C: [100, 'M100 0V31H44L36 39V71L44 79H100V110H23L0 87V23L23 0Z'],
  H: [108, 'M0 0H36V40H72V0H108V110H72V69H36V110H0Z'],
  V: [120, 'M0 0H39L60 70L81 0H120L83 110H37Z'],
  N: [110, 'M0 0H37L75 53V0H110V110H74L35 56V110H0Z'],
};
const words = { mail: 'MAIL', pass: 'PASS', achievements: 'ACHIEVEMENT', quests: 'QUEST' };
function headline(kind: Kind) {
  let x = 0;
  const paths = Array.from(words[kind], (l) => {
    const [w, d] = glyphs[l],
      s = `<path transform="translate(${x} 0)" d="${d}"/>`;
    x += w + 5;
    return s;
  }).join('');
  return `<svg viewBox="0 0 ${x + 15} 112" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><g transform="translate(17 1) skewX(-8)">${paths}</g></svg>`;
}
const faces = {
  mail: '/art/home/flash/zeno.webp',
  quests: '/art/home/flash/star-quest.webp',
  pass: '/art/home/flash/star-pass.webp',
  achievements: '/art/home/flash/star-achievement.webp',
};
for (const src of Object.values(faces)) {
  const art = new Image();
  art.src = src;
  void art.decode().catch(() => {});
}
const blink = `<svg class="eyelids" viewBox="0 0 1286 1223">
 <defs><linearGradient id="skin" x2=".15" y2="1"><stop stop-color="#edc1ae"/><stop offset=".95" stop-color="#f6d0bb"/></linearGradient></defs>
 <g fill="url(#skin)" stroke="#2d1722" stroke-width="9" stroke-linejoin="round">
 <path class="lid one" d="M468 503 L712 475 Q624 495 468 503Z"/>
 <path class="lid two" d="M800 471 L914 447 Q866 462 800 471Z"/>
 </g>
 <g stroke="#f0c5b1" stroke-width="16"><path d="M470 503L710 475 M803 471L910 447"/></g>
 <g fill="none" stroke="#fffbd7" stroke-opacity=".66" stroke-width="3" stroke-dasharray="84 975">
 <path d="M28 922L63 792 442 663 M28 955L481 682 M1145 216L1237 20 1258 206 963 365 M1240 382L960 411"/>
 </g></svg>`;

const star =
  '<svg viewBox="0 0 50 76"><path fill="currentColor" d="M25 0Q28 34 50 38Q28 42 25 76Q22 42 0 38Q22 34 25 0"/></svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const snap = 'cubic-bezier(.16,.83,.21,1)';
export function scene() {
  const lens = attune();
  const host = document.createElement('div');
  host.id = 'delivery';
  host.setAttribute('aria-hidden', 'true');
  document.querySelector('#world')!.append(host);
  const pick = (q: string) => host.querySelector<HTMLElement>(q)!;
  // The burst sits above HOME just for the cut. All other layers stay below navigation.
  const burst = document.createElement('div');
  burst.id = 'cut-in';
  burst.setAttribute('aria-hidden', 'true');
  document.body.append(burst);
  let pulse: Animation | undefined;
  function clear() {
    burst.replaceChildren();
    host.className = '';
    host.replaceChildren();
    pulse?.cancel();
  }
  function launch(box: HTMLElement, kind: Kind, swap: boolean, signal: AbortSignal) {
    const previous = swap ? pick('.flight:not(.depart)') : null;
    clear();
    lens.move(kind, swap);
    const mark = headline(kind);
    const logo = '<span>' + mark + '<i></i>' + mark + '<i></i>' + mark + '<i></i></span>';

    host.dataset.kind = kind;
    host.className = 'live' + (swap ? ' swap' : '');
    box.dataset.page = kind;
    host.innerHTML = `<div class="nightfall"></div>
   <div class="field"><div class="texture"></div><div class="blade"></div></div>
   <div class="spine"><div class="marquee">${logo}${logo}</div></div>
   <div class="offset"><div class="marquee">${logo}${logo}</div></div>
   <div class="punch" aria-hidden="true"><div class="pressure"></div><div class="strap"><i></i><b></b><div class="hit">${mark.repeat(3)}</div><i></i><b></b></div><div class="ray"></div></div>

   <div class="flight ${kind === 'mail' ? 'owl' : 'archivist'}"><div class="parallax"><div class="nod"><div class="hovering"><img src="${faces[kind]}" alt="">${kind === 'mail' ? blink : ''}<div class="reflex"></div><div class="reflex small"></div><div class="spark">${star}</div></div></div></div></div>`;
    const portrait = pick('.hovering img') as HTMLImageElement;
    pick('.hovering').style.setProperty('--portrait', 'url("' + portrait.src + '")');
    if (reduced.matches) return;
    // Clip the whole panel, including any data that replaces a loading state.
    box.animate(
      [
        { clipPath: 'inset(0 0 0 100%)', opacity: 0 },
        { clipPath: 'inset(0)', opacity: 1 },
      ],
      { delay: (15 * 1000) / 60, duration: (16 * 1000) / 60, easing: snap, fill: 'backwards' },
    );
    const punch = pick('.punch');
    const dim = pick('.pressure');
    host.append(dim);
    dim.addEventListener('animationend', () => dim.remove(), { once: true });
    pick('.strap').insertAdjacentHTML('beforeend', '<em class="timing"></em><em class="streak"></em>');
    burst.append(punch);
    punch.addEventListener('animationend', (e) => {
      if (e.target === punch) punch.remove();
    });
    if (previous) {
      previous.classList.add('depart');
      previous.style.animation = 'none';
      host.prepend(previous);
      previous.animate(
        [
          { opacity: 1, transform: 'translate(0)' },
          { opacity: 0, transform: 'translate(-6%,3%)', clipPath: 'inset(0 100% 0 0)' },
        ],
        { duration: 215, easing: 'ease-in', fill: 'both' },
      ).onfinish = () => previous.remove();
    }
    // The server can reply during the cut. Keep the one-frame stagger on the
    // same clock as the band without replaying the entrance on every repaint.
    const start = performance.now();
    const enter = () => {
      if (!box.querySelector('.gift-content,.gift-empty,.folio-list')) return;
      observer.disconnect();
      const elapsed = performance.now() - start;
      if (elapsed > 600 || signal.aborted || reduced.matches) return;
      const nodes = box.querySelectorAll(
        '.gift-heading,.gift-list button,.gift-detail,.gift-footer,.gift-empty,.slip,.trophy,.folio-foot,.pass-hero,.pass-rail,.pass-summary',
      );
      // Cap the stagger: the real archive can have dozens of rows.
      nodes.forEach((el, i) => {
        if (i > 8 && !el.matches('.folio-foot')) return;
        el.animate(
          [
            { opacity: 0, transform: 'translateX(70px) skewX(-8deg)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            delay: Math.max(0, (swap ? 250 : 267) - elapsed) + (Math.min(8, i) * 1000) / 60,
            duration: 325,
            easing: snap,
            fill: 'backwards',
          },
        );
      });
    };
    const observer = new MutationObserver(enter);
    observer.observe(box, { childList: true });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    enter();
  }
  function follow(x: number, y: number) {
    if (reduced.matches) return;
    lens.follow(x, y);
    const actor = pick('.parallax');
    if (actor)
      actor.style.transform = `translate(${(x / innerWidth - 0.5) * 10}px,${(y / innerHeight - 0.5) * 6}px)`;
  }
  function reaction(amount: number) {
    const nod = pick('.nod');
    if (!nod || reduced.matches) return;
    pulse?.cancel();
    pulse = nod.animate(
      [
        { transform: 'none' },
        { transform: `translateY(${amount}%) rotate(${amount * 1.2}deg)`, offset: 0.35 },
        { transform: 'none' },
      ],
      { duration: 495, easing: 'ease-in-out' },
    );
  }
  function read(box: HTMLElement) {
    if (!box || reduced.matches) return;
    if (host.dataset.kind === 'mail') reaction(1.38);
    box.querySelector('.gift-detail,.pass-summary,.folio-list')?.animate(
      [
        { opacity: 0.5, transform: 'translateX(10px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 230, easing: snap },
    );
  }
  function claim() {
    if (reduced.matches) return;
    lens.pulse();
    reaction(host.dataset.kind === 'mail' ? -3 : -1);
    document
      .querySelector('.wallet .shard')
      ?.animate(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(2.2)', scale: 1.19 }, { filter: 'none' }],
        { duration: 490 },
      );
  }
  return {
    launch,
    read,
    claim,
    clear,
    follow,
    close() {
      lens.move();
    },
  };
}
