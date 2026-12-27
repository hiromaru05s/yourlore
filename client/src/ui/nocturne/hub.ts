import type { App } from '../../router';
import { showcase } from './showcase';
import { star, esc } from '../../ui/nocturne';

import './hub.css';

const symbols = [
  '<path d="M24 14Q15 8 5 10v24q10-2 19 4 9-6 19-4V10q-10-2-19 4v24M10 16l9 2m-9 4 9 2m-9 4 6 1"/><path fill="currentColor" stroke="none" d="M33 14q1 7 6 8-5 1-6 8-1-7-6-8 5-1 6-8"/>',
  '<path d="M13 35 5 33 11 9l5 1m20 25 7-2-6-24-5 1M15 8h18v31H15Z"/><path fill="currentColor" stroke="none" d="M24 13q1 8 6 10-5 1-6 10-1-9-6-10 5-2 6-10"/>',
];
// Preserve the two native buttons, art chosen by the active deck and router actions.
export function mountCardChoices(shell: Element, app: App) {
  const hub = shell.querySelector<HTMLElement>('.card-hub')!;
  let display: ReturnType<typeof showcase>;
  function enhance() {
    const tiles = [...hub.querySelectorAll<HTMLButtonElement>('.card-hub-tile')];
    if (tiles.length !== 2) return;
    tiles.forEach((tile, i) => {
      const title = tile.querySelector('strong')!.textContent!;
      const img = tile.querySelector('img')!;
      tile.className = 'folio-door';
      tile.ariaLabel = title;
      img.draggable = false;
      tile.replaceChildren(img);
      tile.insertAdjacentHTML(
        'beforeend',
        `<span class="folio-legend">
        <span class="folio-marker" aria-hidden="true">${star}</span>
        <span class="folio-seal"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true">${symbols[i]}</svg></span>
        <span class="folio-type"><strong>${esc(title)}</strong><small aria-hidden="true">${i ? 'DECK EDITOR' : 'CARD LIST'}</small></span>
        <span class="folio-ray">${star}</span>
      </span>`,
      );
      tile.onfocus = tile.onpointerenter = () => {
        display.select(i);
      };
      tile.onkeydown = (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          tiles[Number(e.key === 'ArrowRight' || e.key === 'ArrowDown')].focus();
        }
      };
    });
    hub.dataset.preview = '0';
    hub.dataset.folio = 'c';
    display = showcase(app, hub);
    hub.append(display.view);
  }
  enhance();
  // The client rebuilds the two labels on language change.
  new MutationObserver(enhance).observe(hub, { childList: true });
}
