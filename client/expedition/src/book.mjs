import { CARDS, RELICS } from './catalog.mjs';
import { icon } from '../client/icons.mjs';
import { esc } from './cards.mjs';

// Keep the order stable when an entry is unlocked. Match screens/cards.ts.
const types = {
  monster: 'モンスター',
  spell: '魔法',
  quest: 'クエスト',
  starter: 'スターター',
};
const rank = (i) => Object.keys(types).indexOf(i.kind);
const pool = {
  cards: [...CARDS].sort((a, b) => rank(a) - rank(b) || a.cost - b.cost || a.loreId.localeCompare(b.loreId)),
  relics: RELICS,
};
const count = (p, key) => pool[key].filter((item) => p[key].includes(item.id)).length;
const ratio = (n, total) => Number(((100 * n) / total).toFixed(1)) + '%';
const bar = (n, total) =>
  `<progress value="${n}" max="${total}" aria-label="解禁率">${ratio(n, total)}</progress>`;
export function summary(p) {
  const n = count(p, 'cards') + count(p, 'relics'),
    total = CARDS.length + RELICS.length;
  return `<div class="overall"><span>図鑑達成率</span><b>${ratio(n, total)}</b>${bar(n, total)}<span>${n} / ${total}</span></div>`;
}
const norm = (s) => s.normalize('NFKC').trim().toLowerCase();
export const idFor = (item, key) => String(pool[key].indexOf(item) + 1).padStart(3, '0');
export function mountBook(scene, { profile, group, face, info }) {
  const $ = (s) => scene.querySelector(s);
  const cards = group === 'cards',
    all = pool[group],
    open = (i) => profile[group].includes(i.id);
  const no = (i) => idFor(i, group);
  const total = count(profile, group);
  const category = (key, title, glyph) => {
    const n = count(profile, key),
      max = pool[key].length;
    return `<button data-do="${key}" aria-pressed="${group === key}">${icon(glyph)}${title} <span><b>${n}</b> / ${max}</span></button>`;
  };
  const costs = [...new Set(CARDS.map((c) => c.cost))].sort((a, b) => a - b);
  scene.innerHTML = `<div class="ledger">
  <div class="ledger-head">
   <nav class="groups lds-tabs">${category('cards', 'カード', 'cards')}${category('relics', 'レリック', 'relic')}</nav>
   <div class="breakdown"><b>${ratio(total, all.length)}</b>${bar(total, all.length)}<span>残り ${all.length - total} 種</span></div>
   <div class="find"><label class="search">${icon('search')}<input type="search" class="lds-input" placeholder="名前・効果で検索" aria-label="名前・効果で検索"></label></div>
  </div>
  <div class="refine">
   ${
     cards
       ? `<div class="lds-tabs chips">${Object.entries({
           '': 'すべて',
           ...types,
         })
           .map(([key, name]) => `<button aria-pressed="${!key}" data-type="${key}">${name}</button>`)
           .join('')}</div>`
       : ''
   }
   <div class="selectors">
    <select class="lds-input" id="reveal" aria-label="解禁状況"><option value="">全状態</option><option value="yes">解禁済み</option><option value="no">未解禁</option></select>
    ${cards ? `<select class="lds-input" id="cost" aria-label="コスト"><option value="">全コスト</option>${costs.map((n) => `<option value="${n}">コスト ${n}</option>`).join('')}</select>` : ''}
    <button data-book="clear" aria-label="条件をリセット">${icon('undo')}リセット</button>
   </div>
  </div>
  <div class="book-grid lds-scroll ${group}" aria-label="${cards ? 'カード' : 'レリック'}一覧"></div>
  <div class="book-status"><span role="status"></span><button data-book="cancel" hidden>比較をやめる</button><span class="hint">${icon('lock')} 旅から持ち帰ると「？」が解禁されます</span></div>
  <dialog class="inspect" aria-label="図鑑の詳細"></dialog></div>`;
  const grid = $('.book-grid'),
    modal = $('.inspect'),
    search = $('input'),
    reveal = $('#reveal'),
    cost = $('#cost');
  let kind = '',
    pinned = null,
    selected = null;
  // A sealed entry never receives a face, item name, tooltip, or effect text.
  // Only materialize silver faces near the viewport, including on a complete save.
  const revealFaces = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !grid.contains(target)) continue;
        revealFaces.unobserve(target);
        const item = all[Number(target.dataset.slot) - 1];
        target.firstElementChild.outerHTML = face(item);
      }
    },
    { root: grid, rootMargin: '300px 0px' }
  );
  function draw() {
    revealFaces.disconnect();
    const term = norm(search.value);
    const items = all.filter(
      (i) =>
        (!kind || i.kind === kind) &&
        (!reveal.value || open(i) === (reveal.value === 'yes')) &&
        (!cost?.value || String(i.cost) === cost.value) &&
        (!term || (open(i) && norm(i.name + ' ' + i.text).includes(term)))
    );
    grid.scrollTop = 0;
    grid.innerHTML =
      items
        .map((i) => {
          const known = open(i),
            num = no(i);
          return `<button class="entry ${known ? 'known' : 'sealed'}" data-slot="${num}" aria-label="No.${num} ${known ? esc(i.name) : '未解禁'}" ${pinned === i ? 'aria-current="true"' : ''}>
      ${known ? '<span class="placeholder"></span>' : '<span class="mystery" aria-hidden="true"><b>?</b></span>'}
      <span class="ordinal">№ ${num}</span></button>`;
        })
        .join('') ||
      `<div class="nothing">${term ? '解禁済みの中に一致する記録がありません' : '条件に合う記録がありません'}<button class="lds-button" data-book="clear">絞り込みを解除</button></div>`;
    grid.querySelectorAll('.known').forEach((el) => revealFaces.observe(el));
    update(items.length);
  }
  function update(n = grid.querySelectorAll('.entry').length) {
    $('[role=status]').textContent = pinned ? `「${pinned.name}」と比べる品を選択` : `${n} 種を表示`;
    $('[data-book=cancel]').hidden = !pinned;
    $('.hint').hidden = !!pinned;
  }
  function inspect(i) {
    selected = i;
    const known = open(i),
      pair = known && pinned && pinned !== i;
    const single = (item) => `<div class="sheet"><div class="specimen">${face(item)}</div>${info(item)}</div>`;
    modal.classList.toggle('duo', !!pair);
    modal.innerHTML =
      `<button class="lds-button" data-variant="icon" data-book="close" aria-label="閉じる">${icon('close')}</button>` +
      (known
        ? `<div class="sheets">${pair ? single(pinned) : ''}${single(i)}</div>
    <button class="lds-button" data-book="pin">${icon('cards')}${pinned ? '比較を終了' : '比較に固定'}</button>`
        : `<div class="concealed">${icon('lock')}<h3>№ ${no(i)}　未解禁</h3><p>帰還時にこの${cards ? 'カード' : 'レリック'}を持ち帰ると、図鑑に登録されます。</p></div>`);
    modal.showModal();
  }
  function pin(item) {
    pinned = item;
    grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (item) grid.querySelector(`[data-slot="${no(item)}"]`)?.setAttribute('aria-current', 'true');
    update();
  }
  scene.oninput = (e) => {
    if (e.target === search) draw();
  };
  // Blurring a search field fires change before a pointer click. Keep its target mounted.
  scene.onchange = (e) => {
    if (e.target === reveal || e.target === cost) draw();
  };
  scene.onclick = (e) => {
    const b = e.target.closest('button');
    if (e.target === modal) modal.close();
    if (!b) return;
    if (b.dataset.slot) {
      inspect(all[Number(b.dataset.slot) - 1]);
      return;
    }
    if (b.dataset.book === 'close') modal.close();
    if (b.dataset.book === 'pin') {
      pin(pinned ? null : selected);
      modal.close();
    }
    if (b.dataset.book === 'cancel') pin(null);
    if (b.dataset.book === 'clear' || b.hasAttribute('data-type')) {
      if (b.dataset.book === 'clear') {
        search.value = reveal.value = '';
        if (cost) cost.value = '';
      }
      kind = b.dataset.type ?? '';
      scene
        .querySelectorAll('[data-type]')
        .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.type === kind)));
      draw();
    }
  };
  scene.onkeydown = (e) => {
    if (modal.open || !e.target.matches('.entry')) return;
    const n = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n };
    if (Object.hasOwn(offsets, e.key)) {
      e.preventDefault();
      const list = [...grid.children];
      list[list.indexOf(e.target) + offsets[e.key]]?.focus();
    }
  };
  draw();
  return () => revealFaces.disconnect();
}
