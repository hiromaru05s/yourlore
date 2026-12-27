import { selectionTurn } from './selectionTurn';
import type { App } from '../../router';
import { galleryCards } from '../../screens/cards';
import { deckName } from '../../screens/deckLibrary';
import { DB, STARTERS, deckRepresentative, deckStoreForUser, sleeveUrl } from '../../shared/cards';
import { artUrl } from '../../ui/cardArt';
import { cardEl } from '../../ui/cardView';
import { zoomCard } from '../../ui/cardInspection';
import { cardName, t } from '../../i18n';
import { loungeText as L } from '../../ui/loungeText';
import { dial, esc, sigil } from '../../ui/nocturne';

const wrap = (index: number, count: number) => ((index % count) + count) % count;
function makeButton(label: string, action: () => void, cls: string) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = cls;
  el.ariaLabel = label;
  el.onclick = action;
  return el;
}

export function showcase(app: App, hub: HTMLElement) {
  const view = document.createElement('div');
  view.className = 'folio-fan';
  view.innerHTML = dial(96);
  const store = deckStoreForUser(app.user);
  let slot = store.sel;
  let current = Math.max(
    0,
    galleryCards.findIndex((c) => c.id === 'ELF_HAVEN'),
  );
  const cards = document.createElement('div');
  cards.className = 'folio-cards';
  const deck = makeButton('', () => app.deck({ slot }), 'folio-deck');
  const label = document.createElement('div');
  label.className = 'folio-caption';
  label.setAttribute('aria-live', 'polite');
  const stepper = document.createElement('div');
  stepper.className = 'folio-stepper';
  const prev = makeButton(L('前へ', 'Previous', '이전'), () => move(-1), 'step-back');
  const next = makeButton(L('次へ', 'Next', '다음'), () => move(1), 'step-next');
  prev.innerHTML = next.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  stepper.append(prev, label, next);
  view.append(cards, deck, stepper);

  // Keep the five visible card nodes in place when changing the center.
  const visible = new Map<number, HTMLButtonElement>();
  function gallery() {
    const indexes = [-2, -1, 0, 1, 2].map((delta) => wrap(current + delta, galleryCards.length));
    for (const [index, node] of visible)
      if (!indexes.includes(index)) {
        node.remove();
        visible.delete(index);
      }
    indexes.forEach((index, pos) => {
      const card = galleryCards[index];
      let node = visible.get(index);
      if (!node) {
        node = makeButton(
          cardName(card),
          () => {
            if (index === current) zoomCard(card);
            else {
              current = index;
              gallery();
            }
          },
          'folio-print',
        );
        const face = cardEl(card, { fullArt: true });
        face.inert = true;
        node.append(face);
        cards.append(node);
        visible.set(index, node);
      }
      node.tabIndex = index === current ? 0 : -1;
      node.dataset.offset = String(pos - 2);
    });
    label.removeAttribute('title');
    label.innerHTML = `<span class="folio-count"><b>${String(current + 1).padStart(3, '0')}</b> / ${galleryCards.length}</span>`;
  }
  function stack() {
    const preset = store.list[slot];
    const id = deckRepresentative(preset);
    const name = deckName(preset, slot);
    const face = cardEl({ ...(DB[id] ?? STARTERS[id]), uid: 'folio-deck-' + id }, { fullArt: true });
    face.inert = true;
    deck.ariaLabel = L(name + 'を編集', 'Edit ' + name, name + ' 편집');
    deck.innerHTML = `<span class="sleeve-stack" aria-hidden="true">${Array.from({ length: preset.cards.length }, (_, i) => `<i style="--depth:${i}"></i>`).join('')}<img src="${esc(sleeveUrl(preset.sleeve))}" alt=""></span>`;
    const lineup = document.createElement('span');
    lineup.className = 'folio-lineup';
    lineup.ariaHidden = 'true';
    for (const key of ['STARTER_MANA', ...preset.cards]) {
      const thumb = document.createElement('img');
      thumb.alt = '';
      thumb.src = artUrl.xs(key);
      thumb.draggable = false;
      lineup.append(thumb);
    }
    deck.append(face, lineup);
    label.innerHTML = `<span class="folio-slot">${slot === store.sel ? esc(t('deck.inuse')) + '　' : ''}${String(slot + 1).padStart(2, '0')} / ${String(store.list.length).padStart(2, '0')}</span><strong>${esc(name)}</strong>`;
    label.title = name;
  }
  const turn = selectionTurn();
  const doors = [...hub.querySelectorAll<HTMLButtonElement>('.folio-door')];
  let selected: number | undefined;
  function select(index: number) {
    if (index === selected) return;
    const initial = selected === undefined;
    selected = index;
    hub.dataset.preview = String(index);
    if (!initial) {
      const door = doors[index];
      turn.start(
        door.querySelector('.folio-marker')!,
        door.querySelector('.folio-seal')!,
        door.querySelector('.folio-ray'),
        'var(--ice)',
      );
    }
    [...previews.children].forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    cards.hidden = index !== 0;
    deck.hidden = index !== 1;
    if (index) stack();
    else gallery();
  }
  function move(delta: number) {
    if (hub.dataset.preview === '1') {
      slot = wrap(slot + delta, store.list.length);
      stack();
    } else {
      current = wrap(current + delta, galleryCards.length);
      gallery();
    }
  }
  view.onkeydown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const inGallery = cards.contains(document.activeElement);
    move(e.key === 'ArrowLeft' ? -1 : 1);
    if (inGallery) visible.get(current)?.focus({ preventScroll: true });
  };
  let touch: { x: number; y: number } | undefined;
  view.addEventListener(
    'touchstart',
    (e) => {
      const point = e.touches[0];
      touch = e.touches.length === 1 ? { x: point.clientX, y: point.clientY } : undefined;
    },
    { passive: true },
  );
  view.addEventListener(
    'touchend',
    (e) => {
      if (!touch) return;
      const dx = e.changedTouches[0].clientX - touch.x,
        dy = e.changedTouches[0].clientY - touch.y;
      touch = undefined;
      if (Math.abs(dx) < 32 || Math.abs(dx) < Math.abs(dy)) return;
      e.preventDefault();
      move(dx < 0 ? 1 : -1);
    },
    { passive: false },
  );
  // Give touch users access to both previews without delaying direct menu taps.
  const previews = document.createElement('div');
  previews.className = 'folio-touch';
  for (const [i, tile] of doors.entries()) {
    const button = makeButton(
      (tile.ariaLabel || '') + L('のプレビュー', ' preview', ' 미리보기'),
      () => select(i),
      '',
    );
    button.innerHTML = sigil(i ? 'collection' : 'book');
    previews.append(button);
  }
  view.append(previews);
  select(Number(hub.dataset.preview || 0));
  return { view, select };
}
