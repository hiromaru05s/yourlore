import {label as translate} from './menuLocale.mjs';
const $ = (selector) => document.querySelector(selector);
const variants = ['フレンド', '肖像回廊', '交友録', 'フレンド'];
const short = {
  オンライン: 'オンライン',
  'LORE で対戦中': 'LORE 対戦中',
  回帰遊戯をプレイ中: '回帰遊戯',
  ローカルに追加済み: '追加済み',
};
function el(type, cls, copy) {
  const node = document.createElement(type);
  if (cls) node.className = cls;
  if (copy !== undefined) node.textContent = copy;
  return node;
}
function engraving(parent, viewBox, art) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', viewBox);
  svg.innerHTML = art;
  parent.append(svg);
}
function tab(text, active, click) {
  const button = el('button', '', text);
  button.setAttribute('aria-pressed', String(active));
  button.onclick = click;
  return button;
}
function folio(parent, number) {
  const band = el('div', 'folio');
  engraving(
    band,
    '0 0 240 24',
    '<g fill="none" stroke="currentColor" stroke-width=".75"><path d="M0 12H80L87 8H96M26 16H69L78 12M240 12H160L153 8H144M214 16H171L162 12"/><path d="M42 12l5-3 5 3-5 3zM198 12l-5-3-5 3 5 3z" fill="currentColor"/></g>',
  );
  band.append(el('span', '', number));
  parent.append(band);
}
function wheel(parent) {
  const strokes = Array.from(
    { length: 96 },
    (_, i) =>
      '<path transform="rotate(' + i * 3.75 + ')" d="M0 -122V-' + (i % 8 ? (i % 2 ? 119 : 117) : 111) + '"/>',
  ).join('');
  engraving(
    parent,
    '-150 -150 300 300',
    '<g fill="none" stroke="currentColor" stroke-width=".7"><circle r="123"/><circle r="128"/><circle r="105" stroke-dasharray="1 3"/><circle r="82"/><circle r="60"/>' +
      strokes +
      '<path d="M0-138V138 M-138 0H138 M-90 90L90 -90M-90 -90L90 90 M0 -125L107 64H-107ZM0 125L107 -64H-107Z"/><ellipse rx="124" ry="49" transform="rotate(-32)"/><ellipse rx="124" ry="49" transform="rotate(32)"/></g><path fill="currentColor" d="M0 -145L5 -126L0 -117L-5 -126ZM145 0L126 5L117 0L126 -5ZM0 145L5 126L0 117L-5 126ZM-145 0L-126 5L-117 0L-126 -5Z"/>',
  );
}
export function mountRails(render, makeRow) {
  const select = $('#rail-select'),
    switcher = $('#rail-switch'),
    list = $('#friend-list');
  // Keep the configured variant for the expanded list. The collapsed
  // narrow rail only has room for a single column of avatars.
  const narrow = matchMedia('(max-width: 850px)');
  narrow.addEventListener('change', render);
  const initial = new URL(location.href).searchParams.get('rail');
  let id = Number(initial ?? 3),
    lastQuery = '',
    page = 0,
    filter = 0;
  if (!Number.isInteger(id) || !variants[id]) id = 0;
  function apply(next, write = true) {
    id = next;
    page = filter = 0;
    document.body.dataset.rail = String(id);
    select.value = String(id);
    switcher.hidden = id === 0 || id === 3;
    for (const btn of switcher.children) btn.setAttribute('aria-pressed', String(+btn.dataset.railId === id));
    const title = $('.friend-actions strong');
    title.textContent = translate(variants[id]);
    if (id === 1 || id === 2)
      title.append(el('small', '', ['', 'FRIENDS  /  GALLERY', 'FRIENDS  /  INDEX'][id]));
    if (write) {
      const url = new URL(location.href);
      url.searchParams.set('rail', id);
      history.replaceState({}, '', url);
      render();
    }
  }
  select.onchange = () => apply(+select.value);
  for (const btn of switcher.children) btn.onclick = () => apply(+btn.dataset.railId);
  apply(id, false);
  function row(f) {
    const node = makeRow(f);
    node.querySelector('small').textContent = document.documentElement.lang==='ja'?(short[f.status] ?? f.status):translate(f.status);
    node.setAttribute('aria-label', node.title);
    return node;
  }
  function album(items) {
    const pages = Math.ceil(items.length / 6);
    page = Math.min(page, pages - 1);
    const shelf = el('div', 'shelf');
    const visible = items.slice(page * 6, page * 6 + 6);
    visible.forEach((f, i) => {
      const card = row(f);
      const frame = el('span', 'tracery');
      engraving(
        frame,
        '0 0 110 143',
        '<g fill="none" stroke="currentColor" stroke-width=".9"><path d="M3 140V41Q3 19 29 13L55 4L81 13Q107 19 107 41V140H3Z M8 134V43Q8 22 30 17L55 8L80 17Q102 22 102 43V134Z" /><path d="M3 100L13 111V130H27L34 140M107 100L97 111V130H83L76 140M3 51L11 43V33M107 51L99 43V33"/></g><path fill="currentColor" d="M55 0L59 6L55 14L51 6Z M3 90L6 98L3 106L0 98ZM107 90L110 98L107 106L104 98Z"/>',
      );
      card.append(frame);
      card.style.setProperty('--scene', String((i * 31) % 100) + '%');
      shelf.append(card);
    });
    const spread = el('div', 'spread');
    const prev = el('button', '', '‹'),
      next = el('button', '', '›');
    prev.setAttribute('aria-label', '前の頁');
    next.setAttribute('aria-label', '次の頁');
    prev.disabled = !page;
    next.disabled = page === pages - 1;
    const flip = (dir) => {
      page += dir;
      render();
      list.querySelector('.spread button:not(:disabled)')?.focus({ preventScroll: true });
      list.scrollTop = 0;
    };
    prev.onclick = () => flip(-1);
    next.onclick = () => flip(1);
    spread.append(prev, el('span', '', page + 1 + '　/　' + pages), next);
    list.append(shelf, spread);
  }
  function ledger(items) {
    const labels = ['全員', 'オンライン', 'オフライン'];
    const filters = [() => true, (f) => f.online, (f) => !f.online && !f.local];
    const tabs = el('div', 'index-tabs');
    labels.forEach((name, i) =>
      tabs.append(
        tab(translate(name), i === filter, () => {
          filter = i;
          render();
          list.querySelector('.index-tabs button[aria-pressed=true]')?.focus({ preventScroll: true });
        }),
      ),
    );
    const book = el('div', 'ledger');
    wheel(book);
    items.forEach((f, i) => {
      if (!filters[filter](f)) return;
      const line = row(f);
      line.dataset.number = String(i + 1).padStart(2, '0');
      book.append(line);
    });
    if (!book.querySelector('.friend')) book.append(el('p', '', translate('この分類には誰もいません')));
    list.append(tabs, book);
    folio(list, 'FIN');
  }
  function grid(items) {
    for (const [name, kind] of [
      ['オンライン', (f) => f.online],
      ['追加済み', (f) => f.local],
      ['オフライン', (f) => !f.online && !f.local],
    ]) {
      const members = items.filter(kind);
      if (!members.length) continue;
      const group = el('div', 'friend-grid');
      const section = el('details', 'friend-group');
      section.open = true;
      section.append(el('summary', '', translate(name) + '　' + members.length), group);
      members.forEach((f) => group.append(row(f)));
      list.append(section);
    }
  }
  return {
    draw(items) {
      if (!id) return false;
      const q = $('#query').value;
      if (q !== lastQuery || (items[0]?.local && items[0].id !== list.dataset.first)) {
        page = filter = 0;
      }
      lastQuery = q;
      list.dataset.first = items[0]?.id ?? '';
      const compact = narrow.matches && !document.body.classList.contains('opened');
      if (items.length) [null, album, ledger, grid][compact ? 3 : id](items);
      return true;
    },
  };
}
