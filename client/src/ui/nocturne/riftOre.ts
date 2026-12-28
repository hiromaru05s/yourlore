import './riftOre.css';

export type Ore = 'RIFT_MATTER' | 'RIFT_METALIGHT';
// One roll in the lifetime of the top-level client, shared by replacement HUDs.
// Never request the two large textures on a miss.
export function pickOre(roll: number): Ore | undefined {
  return roll < 0.05 ? 'RIFT_MATTER' : roll < 0.1 ? 'RIFT_METALIGHT' : undefined;
}
const ore = typeof window !== 'undefined' && window === window.top ? pickOre(Math.random()) : undefined;
let spent = false;
export function claimOre() {
  if (spent) return;
  spent = true;
  return ore;
}

export function glimpse(layer: HTMLElement, id: Ore) {
  const image = new Image();
  image.alt = '';
  image.src = '/art/home/rift/' + id + '.png';
  const box = document.createElement('div');
  box.className = 'rift-ore';
  box.dataset.ore = id;
  box.append(image);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const host = window.frameElement;
  void image
    .decode()
    .then(() => {
      let played = 0,
        last = 0;
      function tick(now: number) {
        if (!layer.isConnected || played >= 7600) {
          box.remove();
          return;
        }
        const visible =
          layer.offsetWidth &&
          !document.hidden &&
          !document.body.dataset.mail &&
          !document.documentElement.hasAttribute('data-menu') &&
          !host?.closest('[inert],[hidden]') &&
          !parent.document.querySelector('#startup,.is-home-loader');
        if (visible) {
          if (!box.isConnected) layer.append(box);
          played += last ? Math.min(80, now - last) : 0;
          last = now;
          const f = played / 7600;
          const a = Math.min(1, f / 0.18, (1 - f) / 0.24);
          box.style.opacity = String(a * a * (3 - 2 * a));
          if (!reduced.matches) {
            const drift = 2 * f - 1;
            const y = 18 * Math.sin(f * Math.PI) - 14;
            box.style.transform =
              'perspective(780px) translate3d(' +
              drift * 35 +
              '%,' +
              y +
              '%,0) rotateY(' +
              -33 * drift +
              'deg) rotateZ(' +
              drift * 13 +
              'deg) scale(' +
              (1 - 0.29 * drift * drift) +
              ')';
          } else box.style.transform = '';
        } else {
          if (played > 0 && document.body.dataset.mail) {
            box.remove();
            return;
          }
          last = 0;
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    })
    .catch(() => box.remove());
}
