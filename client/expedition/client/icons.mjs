const paths = {
  edit: 'M4 15 15 4 20 9 9 20 3 21Z M13 6 18 11 M14 20H21',
  undo: 'M8 4 3 9 8 14 M3 9H15A5.5 5.5 0 0 1 15 20H10',
  check: 'M4 12 10 18 20 6',
  friends:
    'M3 20V18C3 11 15 11 15 18V20 M9 4A3.5 3.5 0 1 0 9.01 4 M16 5A3.5 3.5 0 0 1 16 12 M17 14Q22 15 21 20',
  search: 'M18 10A7.5 7.5 0 1 1 3 10A7.5 7.5 0 1 1 18 10 M16 16L22 22',
  add: 'M2 20V18C2 11 15 11 15 18V20 M8.5 4A3.5 3.5 0 1 0 8.51 4 M15 9H23 M19 5V13',
  play: 'M8 4 21 12 8 20Z M4 4V20',
  deck: 'M3 8 12 3 21 8 12 13Z M3 12 12 17 21 12 M3 16 12 21 21 16',
  cards: 'M8 3H20V21H8Z M5 5V20 M2 8V18 M14 8 17 12 14 16 11 12Z',
  book: 'M12 6Q7 3 2 5V19Q7 17 12 20 17 17 22 19V5Q17 3 12 6V20 M5 9 9 10 M15 10 19 9',
  help: 'M12 2A10 10 0 1 0 12 22A10 10 0 1 0 12 2 M9 9A3 3 0 1 1 14 11L12 13V14 M12 17V18',
  settings:
    'M10 2H14L15 5 18 6 21 6 23 10 20 12 21 15 21 18 17 21 14 19 11 20 8 22 4 19 5 16 4 13 1 11 3 7 6 7 9 5Z M12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8',
  arrow: 'M3 12H21 M15 6 21 12 15 18',
  back: 'M21 12H3 M9 6 3 12 9 18',
  close: 'M5 5 19 19 M19 5 5 19',
  full: 'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15',
  journal: 'M4 4Q4 2 7 2H20V19H7Q3 19 4 22Z M4 21Q4 22 6 22H20 M8 2V19 M12 7H17 M12 11H15',
  save: 'M12 3 21 7V12Q21 18 12 22 3 18 3 12V7Z M7 12 11 16 17 9',
  archive: 'M2 4H22V9H2Z M4 9V20H20V9 M9 13H15',
  unlock: 'M5 10H19V21H5Z M8 10V6A4 4 0 0 1 16 6 M12 14V17',
  lock: 'M5 10H19V21H5Z M8 10V7A4 4 0 0 1 16 7V10 M12 14V17',
  map: 'M2 5 9 2 15 5 22 2V19L15 22 9 19 2 22Z M9 2V19 M15 5V22',
  loop: 'M18 4A10 10 0 1 0 22 12 M18 1V5H14 M12 4 13.5 10.5 19 12 13.5 13.5 12 20 10.5 13.5 5 12 10.5 10.5Z',
  duel: 'M3 2 7 3 19 17 17 19 3 7Z M16 20 20 16 M18 18 22 22 M10 14 6 19 4 17 8 12 M14 8 17 3 21 2 20 7 16 11 M4 16 8 20 M6 18 2 22',
  relic: 'M12 2 21 9 12 22 3 9Z M3 9H21 M12 2 8 9 12 22 16 9Z',
  chart: 'M4 20V12 M12 20V4 M20 20V8',
  chev: 'M9 5 16 12 9 19',
};
// HOME's opened letter is a filled crest, shared by the shell, inbox and catalog.
export function icon(name) {
  if (name === 'mail') return '<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor"><g fill-rule="evenodd"><path d="M9 4H35L39 8V21L24 30L9 21ZM24 6.5Q25.5 14.2 33 15.5Q25.5 16.8 24 25Q22.5 16.8 15 15.5Q22.5 14.2 24 6.5Z"/><path d="M2 20L19 30.5L2 42ZM46 20L29 30.5L46 42ZM5 44L21.5 32L24 33.6L26.5 32L43 44Z"/><path d="M2 16L6 12V18.5ZM46 16L42 12V18.5Z"/></g></svg>';
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
    paths[name] +
    '"/></svg>'
  );
}
export function decorate(root) {
  root
    .querySelectorAll('[data-icon]')
    .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
}
export const iconNames = Object.freeze([...Object.keys(paths), 'mail']);
