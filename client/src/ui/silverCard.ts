import type { cardDisplayType } from '../shared/cardPresentation';

/** Shared by the card builder, deck gallery and the preload inventory. */
export const silverCard = {
  face: '/art/biblion/silver/face.svg',
  field: '/art/biblion/silver/field.svg',
  cost: '/art/biblion/silver/cost.svg',
  attack: '/art/biblion/silver/attack.svg',
  health: '/art/biblion/silver/health.svg',
} as const;

/** Object-bounding-box equivalent of the silver .card-art inset. Buff tiles
 * still use the original field window. */
export function cardArtPath(node: HTMLElement): string | null | undefined {
  if (node.classList.contains('card--silver')) {
    return 'M.031 .007H.969Q.989 .007 .989 .0198V.9802Q.989 .993 .969 .993H.031Q.011 .993 .011 .9802V.0198Q.011 .007 .031 .007Z';
  }
  const field = node.matches('.card--field,.buff-icon');
  return document.querySelector(field ? '#celestial-field-spell path' : '#celestial-base-spell path')?.getAttribute('d');
}

// A × C, option 02. These paths are constant, independent of card text.
const typeSymbols: Record<ReturnType<typeof cardDisplayType>, string> = {
  mon: '<path d="M2 2 8 6 12 4 16 6 22 2 20 11 18 17 14 21 14 14 19 10 13.5 11 12 8 10.5 11 5 10 10 14 10 21 6 17 4 11Z"/>',
  spell: '<path d="M11 1C12.7 8.5 14.5 10 22 12 14.3 14.1 13 15.3 11 23 9 15.3 8 14 1 12 8 10 9.2 8 11 1Z M19 1 20 4 23 5 20 6 19 9 18 6 15 5 18 4Z"/>',
  quick: '<path d="M12 1H21L13 9H21L5 23 10 14H3Z"/>',
  persistent: '<path fill="none" stroke="currentColor" stroke-width="3.1" d="M12 12C9 8.4 8 6.9 6.1 6.9c-5.7 0-5.7 10.2 0 10.2C10.5 17.1 13.5 6.9 17.9 6.9c5.7 0 5.7 10.2 0 10.2C16 17.1 15 15.6 12 12Z"/>',
  quest: '<path d="M3 2H6V22H3ZM7.2 3H22L18 8.5 22 14H7.2Z"/>',
  starter: '<path fill-rule="evenodd" d="M12 1 22 9 12 23 2 9Z M12 6 7 10 12 17 17 10Z"/>',
  trap: '<path d="M2 4 8 9V5L12 9 16 5V9L22 4 19 16 12 22 5 16ZM6 11 8 15 12 18 16 15 18 11 12 14Z" fill-rule="evenodd"/>',
};

export function silverTypeMark(kind: keyof typeof typeSymbols): HTMLElement {
  const mark = document.createElement('span');
  mark.className = 'card-type-mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" focusable="false">${typeSymbols[kind]}</svg>`;
  return mark;
}
