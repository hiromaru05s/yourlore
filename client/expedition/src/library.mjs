import { mountBook, summary, idFor } from './book.mjs';
import { CARDS, RELICS, RACES, COLOR, C, R } from './catalog.mjs';
import { caps } from './engine.mjs';
import { esc } from './cards.mjs';
import { printCard } from './pack-silver.mjs';
import { icon } from '../client/icons.mjs';
import { localize, label } from '../client/menuLocale.mjs';
import { travelerPage } from './home.mjs';

const kinds = {
  monster: 'モンスター',
  spell: '魔法',
  starter: 'スターター',
  quest: 'クエスト',
  relic: 'レリック',
};
const art = (item) => '/art/cards/' + item.art + '.webp';
const pool = { cards: CARDS, relics: RELICS };
const tabs = {
  book: ['book', '図鑑'],
  vault: ['archive', '保存庫'],
  log: ['journal', '旅の記録'],
};
const narrow = matchMedia('(max-width: 720px)');

export async function openLibrary(profile, tab) {
  let group = 'cards',
    query = '',
    kind = '',
    state = '',
    index = 0,
    pinned = null,
    rows = [];
  const owned = (item) => profile[group].includes(item.id);
  const recent = (item) => (profile[group === 'cards' ? 'recentCards' : 'recentRelics'] || []).includes(item.id);
  const isCard = () => group === 'cards';
  const number = (item) => idFor(item, group);
  const pageSize = () => (narrow.matches ? 6 : 10);
  const first = () => Math.floor(index / pageSize()) * pageSize();
  const faceCache = new Map();
  function face(item) {
    if (!item.kind) return `<span class="medal"><img src="${art(item)}" alt=""></span>`;
    if (!faceCache.has(item.id)) faceCache.set(item.id, printCard(item.loreId, item.id));
    return `<span class="print">${faceCache.get(item.id)}</span>`;
  }
  function findRows() {
    const ids = [...new Set(profile[group])];
    const byId = isCard() ? C : R;
    const all = ids
      .filter((id) => Object.hasOwn(byId, id))
      .map((id) => byId[id])
      .sort((a, b) => Number(recent(b)) - Number(recent(a)));
    const term = query.normalize('NFKC').toLowerCase().trim();
    rows = all.filter(
      (i) =>
        (!kind || i.kind === kind) &&
        (!state || recent(i)) &&
        (i.name + ' ' + i.text).normalize('NFKC').toLowerCase().includes(term)
    );
    index = 0;
  }
  // Native modality isolates the HOME shortcuts. Scope card and menu styles to this view.
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', '回帰遊戯の図鑑と保存庫');
  dialog.style.cssText =
    'position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;border:0;padding:0;margin:0;background:#fffef8;overflow:hidden;clip-path:none!important;box-shadow:none!important;border:none!important';
  const host = document.createElement('div');
  dialog.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const loaded = Promise.all(
    [
      '../client/porcelain-theme.css',
      '../source-reference/card.css',
      './pack-silver.css',
      'library.css',
      'book.css',
    ].map(
      (file) =>
        new Promise((resolve, reject) => {
          const l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = new URL(file, import.meta.url);
          l.onload = resolve;
          l.onerror = () => reject(new Error('図鑑を読み込めませんでした。もう一度お試しください。'));
          shadow.append(l);
        })
    )
  );
  const root = document.createElement('main');
  root.className = 'lore-design';
  shadow.append(root);
  const $ = (selector) => root.querySelector(selector);
  const button = (key, label, active, cls = '') =>
    `<button class="${cls}" data-do="${key}" ${active == null ? '' : 'aria-pressed="' + active + '"'}>${label}</button>`;
  const choices = (labels, value) =>
    Object.entries(labels)
      .map(([id, name]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${name}</option>`)
      .join('');
  function toolbar() {
    const count = pool[group].filter(owned).length;
    return `<div class="tools">
  <div class="types lds-tabs">${button('cards', 'カード', isCard())}${button('relics', 'レリック', !isCard())}</div>
  <div class="progress"><span>所蔵</span><b>${count}</b> / ${pool[group].length}<i style="--pc:${(100 * count) / pool[group].length}%"></i></div>
  <div class="filter">
  ${isCard() ? `<select class="lds-input" aria-label="種類" id="kind">${choices({ '': '全種類', ...Object.fromEntries(Object.entries(kinds).filter(([id]) => id !== 'relic')) }, kind)}</select>` : ''}
  <select class="lds-input" id="state" aria-label="所蔵状況">${choices({ '': 'すべて', new: '前回の帰還' }, state)}</select>
  <label class="search">${icon('search')}<input class="lds-input" type="search" aria-label="名前・効果で検索" placeholder="名前・効果で検索" value="${esc(query)}"></label>
  </div></div>`;
  }
  let disposeBook;
  const catalogOpen = () => tab === 'book';
  function render(focus) {
    disposeBook?.();
    disposeBook = undefined;
    root.dataset.catalog = String(catalogOpen());
    root.innerHTML = `<header>
 <nav class="lds-tabs">${Object.entries(tabs)
   .map(([k, [glyph, name]]) => button(k, icon(glyph) + name, tab === k))
   .join('')}</nav>
 ${catalogOpen() ? summary(profile) : ''}
 <button class="lds-button" data-variant="icon" data-do="exit" aria-label="拠点へ戻る">${icon('close')}</button></header>
 ${tab === 'log' || catalogOpen() ? '' : toolbar()}<section class="stage"></section>
 <dialog id="zoom" aria-label="拡大表示"></dialog>`;
    localize($('header'));
    if (catalogOpen()) {
      disposeBook = mountBook($('.stage'), { profile, group, face, info });
    } else draw();
    if (focus) $(focus)?.focus({ preventScroll: true });
  }
  function status(i) {
    if (!owned(i)) return '未所蔵';
    if (recent(i)) return '前回の帰還';
    if (catalogOpen()) return '解禁済み';
    return '所蔵済み';
  }
  function info(i) {
    const race = RACES.filter((r) => !r.locked && r.deck.includes(i.id)).map((r) => r.name);
    const tag = kinds[i.kind || 'relic'];
    return `<article>
 <div class="meta"><span class="serial">№ ${number(i)}</span><i style="--hue:${COLOR[i.color].hex}"></i>${COLOR[i.color].name}　${tag}<span class="badge" data-have="${owned(i)}">${owned(i) ? icon('check') : ''}${status(i)}</span></div>
 <h2>${esc(i.name)}</h2>
 ${i.kind ? `<div class="stats">コスト <b>${i.cost}</b>${i.kind === 'monster' ? `攻撃 <b>${i.attack}</b> 体力 <b>${i.health}</b>` : ''}</div>` : ''}
 <p class="effect">${esc(i.text || '効果なし')
   .replace(/\n+/g, '<br>')
   .replace(/【([^】]+)】/g, '<strong>【$1】</strong>')}</p>
 ${race.length ? `<p class="origin">初期デッキ　${race.join('・')}</p>` : ''}</article>`;
  }
  function detail(i) {
    return `<aside><div class="copy lds-scroll ${pinned ? 'paired' : ''}" tabindex="0" aria-live="polite">
 ${
   pinned
     ? `<div class="locked" tabindex="0"><div class="pinned">${icon('cards')} 固定中</div>${info(pinned)}</div>
 <div tabindex="0">${i === pinned ? '<p>比較する別の品を選択</p>' : info(i)}</div>`
     : info(i)
 }</div>
 <div class="actions">${button('zoom', icon('full') + (isCard() ? 'カードを拡大' : '原画を拡大'), null, 'lds-button')}
 ${button('pin', pinned ? '比較を終了' : '比較に固定', !!pinned, 'lds-button')}</div></aside>`;
  }
  function pager() {
    return `<div class="pager">
 <button data-do="prev" aria-label="前のページ" ${!first() ? 'disabled' : ''}>${icon('back')}</button>
 <span>${first() + 1}–${Math.min(first() + pageSize(), rows.length)}<em> / ${rows.length}</em></span>
 <button data-do="next" aria-label="次のページ" ${first() + pageSize() >= rows.length ? 'disabled' : ''}>${icon('arrow')}</button></div>`;
  }
  function tile(i, k) {
    const mark = recent(i) ? '前回' : owned(i) ? icon('check') : '';
    return `<button class="tile" data-do="pick-${k}" aria-pressed="${index === k}" aria-label="${esc(i.name)}・${status(i)}" title="${esc(i.name)}">
 ${face(i)}${mark ? `<small>${mark}</small>` : ''}
</button>`;
  }
  function draw(focus) {
    const scene = $('.stage');
    if (tab === 'log') {
      scene.innerHTML = `<div class="log"><div class="history"><h2>${label('旅の記録')}</h2>${travelerPage(profile)}<p>持ち帰り枠　カード ${caps(profile).save} 枚 ／ レリック 1 個</p></div></div>`;
      return;
    }
    const i = rows[index];
    if (!i) {
      const empty = !pool[group].some(owned);
      scene.innerHTML = `<div class="empty">${icon(empty ? 'archive' : 'search')}<h3>${empty ? 'まだ所蔵していません' : '該当する記録がありません'}</h3>${empty ? '<p>旅の帰還時に持ち帰る品を選ぶと、ここに並びます。</p>' : ''}${button(empty ? 'book' : 'reset', empty ? '図鑑を開く' : '絞り込みを解除', null, 'lds-button')}</div>`;
      return;
    }
    const page = rows.slice(first(), first() + pageSize());
    const tiles = page.map((item, k) => tile(item, k + first())).join('');
    scene.innerHTML = `<div class="shelves"><div class="cabinet"><div class="rack">${tiles}</div>${pager()}</div>${detail(i)}</div>`;
    if (focus) ($(focus + ':enabled') || $('.tile[aria-pressed=true]'))?.focus({ preventScroll: true });
  }
  function reset() {
    query = kind = state = '';
    pinned = null;
    if (tab === 'vault') findRows();
  }
  function act(cmd) {
    const focus = `[data-do="${cmd}"]`;
    if (cmd === 'exit') {
      dialog.close();
      return;
    }
    if (cmd === 'close') {
      $('#zoom').close();
      return;
    }
    if (cmd === 'zoom') {
      const z = $('#zoom'),
        item = rows[index];
      z.innerHTML = `<button class="dismiss" data-do="close" aria-label="閉じる">${icon('close')}</button>${isCard() ? face(item) : `<img src="${art(item)}" alt="${esc(item.name)}">`}`;
      z.onclose = () => draw('[data-do="zoom"]');
      z.showModal();
      return;
    }
    if (cmd in tabs) {
      tab = cmd;
      reset();
    } else if (cmd in pool) {
      group = cmd;
      reset();
    } else if (cmd === 'reset') reset();
    else {
      if (cmd === 'pin') {
        pinned = pinned ? null : rows[index];
        if (pinned && rows.length > 1) index = index + 1 < rows.length ? index + 1 : index - 1;
      }
      if (cmd === 'prev' || cmd === 'next') index = first() + (cmd === 'prev' ? -1 : 1) * pageSize();
      if (cmd.startsWith('pick-')) index = Number(cmd.slice(5));
      draw(focus);
      return;
    }
    render(focus);
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b) act(b.dataset.do);
    else if (e.target === $('#zoom')) e.target.close();
  });
  root.addEventListener('input', (e) => {
    if (!catalogOpen() && e.target.matches('input')) {
      query = e.target.value;
      findRows();
      draw();
    }
  });
  root.addEventListener('change', (e) => {
    if (!e.target.matches('select')) return;
    if (catalogOpen()) return;
    if (e.target.id === 'kind') kind = e.target.value;
    else state = e.target.value;
    findRows();
    draw();
  });
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (
      catalogOpen() ||
      $('#zoom').open ||
      !rows.length ||
      tab === 'log' ||
      e.composedPath()[0].matches('select,input') ||
      e.altKey ||
      e.metaKey
    )
      return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      index = Math.min(rows.length - 1, Math.max(0, index + (e.key === 'ArrowLeft' ? -1 : 1)));
      draw(`[data-do="pick-${index}"]`);
    }
  });

  document.body.append(dialog);
  try {
    await loaded;
    reset();
    render();
    dialog.showModal();
  } catch (error) {
    disposeBook?.();
    dialog.remove();
    throw error;
  }
  const resize = () => {
    if (tab === 'vault' && !$('#zoom').open) draw();
  };
  dialog.addEventListener(
    'close',
    () => {
      narrow.removeEventListener('change', resize);
      disposeBook?.();
      dialog.remove();
    },
    { once: true }
  );
  narrow.addEventListener('change', resize);
  $('[data-do="' + tab + '"]').focus({ preventScroll: true });
}
