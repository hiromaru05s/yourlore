import { split, replayRate } from './split';
import { folioMarks } from '../navPlates';
import { attune } from './camera';
import type { Kind } from './controller';
import { glyphs } from './type';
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
  quests: '/art/home/flash/guildmaster-contract.webp',
  pass: '/art/home/flash/vera.webp',
  achievements: '/art/home/flash/spica.webp',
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
    burst.getAnimations().forEach((a) => a.cancel());
    burst.replaceChildren();
    if (burst.parentElement !== document.body) document.body.append(burst);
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

    // Only the static layout needs the two marquees. Animated titles use split().
    const staticRows = reduced.matches
      ? `<div class="spine"><div class="marquee">${logo}${logo}</div></div>
         <div class="offset"><div class="marquee">${logo}${logo}</div></div>`
      : '';
    host.dataset.kind = kind;
    host.className = 'live' + (swap ? ' swap' : '');
    box.dataset.page = kind;
    const actor = kind === 'mail' ? 'owl' : kind === 'quests' ? 'archivist guildmaster' : 'archivist';
    host.innerHTML = `
   <div class="field"><div class="blade">${folioMarks}</div></div>
   ${staticRows}
   <div class="punch" aria-hidden="true"><div class="strap"><i></i><b></b><div class="hit">${mark.repeat(3)}</div><i></i><b></b></div><div class="ray"></div></div>

   <div class="flight ${actor}"><div class="parallax"><div class="nod"><div class="hovering"><img src="${faces[kind]}" alt="">${kind === 'mail' ? blink : ''}<div class="reflex"></div><div class="reflex small"></div><div class="spark">${star}</div></div></div></div></div>`;
    pick('.hovering').style.setProperty('--portrait', `url("${faces[kind]}")`);
    if (reduced.matches) return;
    // Clip the whole panel, including any data that replaces a loading state.
    if (kind === 'pass')
      box.animate(
        [
          { clipPath: 'inset(0 0 0 100%)', opacity: 0 },
          { clipPath: 'inset(0)', opacity: 1 },
        ],
        { delay: (19 * 1000) / 60, duration: (16 * 1000) / 60, easing: snap, fill: 'backwards' },
      );
    const punch = pick('.punch');
    pick('.strap').insertAdjacentHTML('beforeend', '<em class="timing"></em><em class="streak"></em>');
    burst.append(punch);
    punch.addEventListener('animationend', (e) => {
      if (e.target === punch) punch.remove();
    });
    host.after(burst);
    split(host, burst, mark, signal);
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
    if (replayRate() !== 1)
      for (const owner of [host, burst, box]) {
        for (const a of owner.getAnimations({ subtree: true })) a.playbackRate = replayRate();
      }
    if (kind !== 'pass') return;
    const start = performance.now();
    const enter = () => {
      if (!box.querySelector('.gift-content,.gift-empty,.folio-list')) return;
      observer.disconnect();
      const elapsed = (performance.now() - start) * replayRate();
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
            delay: (Math.max(0, 333 - elapsed) + (Math.min(8, i) * 1000) / 60) / replayRate(),
            duration: 325 / replayRate(),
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
  function claim(source: DOMRect | undefined, signal: AbortSignal) {
    if (reduced.matches) return;
    lens.pulse();
    reaction(host.dataset.kind === 'mail' ? -3 : -1);
    const wallet = document.querySelector('.wallet .shard');
    if (!wallet) return;
    if (source) {
      const to = wallet.getBoundingClientRect();
      const token = new Image();
      token.alt = '';
      token.src = '/art/lounge/icons/shard-blue.svg';
      token.style.cssText =
        'position:fixed;z-index:80;pointer-events:none;left:0;top:0;width:clamp(18px,2vw,40px);filter:drop-shadow(0 0 6px #5deeff)';
      document.body.append(token);
      const frame = (x: number, y: number, angle: number, scale: number) => ({
        transform:
          'translate(' +
          x +
          'px,' +
          y +
          'px) translate(-50%,-50%) rotate(' +
          angle +
          'deg) scale(' +
          scale +
          ')',
      });
      const x = source.x + source.width / 2,
        y = source.y + source.height / 2;
      const flight = token.animate(
        [
          frame(x, y, 0, 0.42),
          { ...frame(x - 45, y - 56, -17, 1.17), offset: 0.29 },
          frame(to.x + to.width / 2, to.y + to.height / 2, 52, 0.46),
        ],
        { duration: 470, easing: 'cubic-bezier(.28,.05,.52,1)' },
      );
      const cancel = () => flight.cancel();
      signal.addEventListener('abort', cancel, { once: true });
      flight.onfinish = flight.oncancel = () => {
        token.remove();
        signal.removeEventListener('abort', cancel);
      };
    }
    wallet.animate(
      [{ filter: 'brightness(1)' }, { filter: 'brightness(2.2)', scale: 1.19 }, { filter: 'none' }],
      { duration: 420, delay: source ? 345 : 0 },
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
