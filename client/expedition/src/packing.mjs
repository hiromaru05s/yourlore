import {mountClassPicker} from './classPicker.mjs';
import { C, R, CARDS, RELICS, COLOR, RACES as races, DIFFICULTIES, difficultyFor, availableCards } from './catalog.mjs';
import { esc } from './cards.mjs';
import { printCard } from './pack-silver.mjs';
import { caps } from './engine.mjs';
import { icon } from '../client/icons.mjs';

const art = (k) => '/art/cards/' + k + '.webp';
const phone = matchMedia('(max-aspect-ratio:1/1)');
const styles = ['../client/design-system.css', '../source-reference/card.css', './pack-silver.css', './packing.css', './classPicker.css'];

// Keep the preparation layout isolated from the surrounding menu and duel CSS.
export function mountPacking(host, profile, { goHome, onStart, notify, locked, canUnlock, unlock }) {
  host.classList.toggle('embedded', window.self !== window.top);
  const shadow = host.attachShadow({ mode: 'open' });
  const $ = (s) => shadow.querySelector(s);
  for (const path of styles) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(path, import.meta.url);
    shadow.append(link);
  }
  const root = document.createElement('main');
  shadow.append(root);
  let cap;
  const builds = new Map();
  let origin = Math.max(
    0,
    races.findIndex((r) => !r.locked && r.id === profile.lastOrigin)
  );
  let difficulty = difficultyFor(profile.lastDifficulty) ?? difficultyFor('normal');
  let screen = 'choose',
    tab = 'cards',
    page = { cards: 0, relics: 0 },
    filter = '',
    query = '',
    selected = null;
  const race = () => races[origin];
  const recent = { cards: profile.recentCards ?? [], relics: profile.recentRelics ?? [] };
  function owned(t) {
    const ids = t === 'cards' ? availableCards(profile, race().id) : profile.relics;
    return [...new Set([...recent[t].filter((id) => ids.includes(id)), ...ids])].filter((id) =>
      Object.hasOwn(t === 'cards' ? C : R, id)
    );
  }
  function build() {
    if (!builds.has(origin)) {
      const last = (profile.lastOrigin ?? 'human') === race().id;
      const deck = last && profile.lastLoadout?.length >= 6 ? profile.lastLoadout : race().deck;
      const cards = ['attune', ...deck.filter((id) => id !== 'attune')];
      builds.set(origin, { cards, relics: profile.lastRelics.slice(0,cap.relic), history: [] });
    }
    return builds.get(origin);
  }
  const star =
    '<svg class="star" viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="M20 0L24 16 40 20 24 24 20 40 16 24 0 20 16 16Z"/><path d="M6 6L20 17 34 6 23 20 34 34 20 23 6 34 17 20Z" opacity=".64"/></svg>';
  const wheel = `<svg class="wheel" viewBox="-400 -400 800 800" fill="none" stroke="currentColor" stroke-width=".85" aria-hidden="true"><circle r="374"/><circle r="347"/><circle r="306"/><circle r="243"/><circle r="340" stroke-dasharray="1 11" stroke-width="7"/>${Array.from({ length: 48 }, (_, i) => '<path transform="rotate(' + i * 7.5 + ')" d="M0 -347V-374' + (i % 6 ? '' : ' M0 -398L8 -365 0 -305 -8 -365Z M0 -303V-243') + '"/>').join('')}<ellipse rx="347" ry="153" transform="rotate(-30)"/><ellipse rx="347" ry="153" transform="rotate(30)"/><path d="M-306 0L0 306 306 0 0 -306Z"/></svg>`;
  const jewel = (k) =>
    `<svg class="crystal" style="color:${COLOR[k].hex}" viewBox="0 0 22 26" aria-hidden="true"><path d="M11 1L21 10 11 25 1 10Z" fill="currentColor" stroke="#c3d6e2" stroke-width="1.1"/><path d="M11 1L15 10 11 25 21 10Z" fill="#15304799"/><path d="M11 1L6 10H1Z" fill="#fff9"/><path d="M1 10H21L11 25Z" fill="#16224145"/></svg>`;
  const hp =
    '<svg viewBox="0 0 24 24" fill="#d87975"><path d="M12 21C10 19 1 13 1 7C1 1 8 0 12 5C16 0 23 1 23 7C23 13 14 19 12 21Z"/><path d="M4 8Q5 4 8 5" fill="none" stroke="#ffe3c4" stroke-width="1.5"/></svg>';
  const coin =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#e8ad4c" stroke="#ffe7a9"/><circle cx="12" cy="12" r="8" fill="#ab682b" stroke="#ffdf92"/><path d="M12 5L17 12 12 19 7 12Z" fill="#ffdf92"/></svg>';
  function stats(r) {
    return `<span class="resources"><span>${hp}<b>${r.hp}</b> HP</span><span>${coin}<b>${r.gold}</b> G</span><span title="エレメンタル">${jewel(r.color)}<span class="element-name">エレメンタル</span>${COLOR[r.color].name}<b>×${r.amount}</b></span></span>`;
  }
  function scene() {
    const r = race();
    return `<div class="scene ${r.id}" style="--scene:url(${origin === 0 ? '/art/expedition/traveler-daylight.webp' : art(r.art)})"></div>${wheel}`;
  }

  const score = (level) => `<span class="score">得点 <b>${level.points}%</b></span>`;
  function choose() {
    const r = race();
    return (
      scene() +
      `
     <button data-home aria-label="拠点に戻る">${icon('back')} 拠点</button>
     <div class="title"><h1>クラスを選ぶ</h1></div>
     <section class="races" aria-label="クラス">${races
       .map(
         (c, i) => `
       <button data-race="${i}" ${c.locked ? 'disabled aria-label="' + c.name + '（ロック中）"' : ''} style="--art:url(${art(c.art)})" aria-pressed="${i === origin}"><i></i><b>${c.name}</b>${c.locked ? icon('lock') : star}</button>`
       )
       .join('')}
     </section>
     <section class="signature" aria-live="polite"><div class="person"><h2>${r.name}</h2></div>${stats(r)}
       <p>${star}<b>${r.skill}</b><span>${r.text}</span></p>
     </section>
     <section class="difficulty">
       <h3><label for="difficulty">難易度</label></h3>
       <button class="lds-input" id="difficulty" role="combobox" aria-expanded="false"
         aria-controls="levels" value="${difficulty.id}">
         <span>${difficulty.name}</span>${score(difficulty)}${icon('chev')}
       </button>
       <div id="levels" class="lds-surface lds-scroll" role="listbox" aria-label="難易度" hidden>
         ${DIFFICULTIES.map((level) => `
           <div id="level-${level.id}" role="option" aria-selected="${level.id === difficulty.id}" data-level="${level.id}">
             <span>${level.name}</span>${score(level)}${icon('check')}
           </div>`).join('')}
       </div>
     </section>
     <button class="proceed" data-next>編成へ進む ${icon('arrow')}</button>`
    );
  }
  const isCard = (t) => t === 'cards',
    item = (t, k) => (isCard(t) ? C[k] : R[k]),
    total = (t) => (isCard(t) ? CARDS.length : RELICS.length);
  const tag = (t) => (isCard(t) ? 'カード' : 'レリック');
  const max = (t) => (isCard(t) ? cap.slots : cap.relic);
  const filled = (row) => row.filter(Boolean);
  const nextFree = (t) => Array.from({ length: max(t) }, (_, i) => i).find((i) => !build()[t][i]) ?? max(t);
  function list(t) {
    const all = owned(t),
      available = all.filter((k) => k !== 'attune');
    if (isCard(t))
      return available.filter(
        (k) =>
          (!filter || (filter === 'spell' ? C[k].kind !== 'monster' : C[k].kind === 'monster')) &&
          C[k].name.toLowerCase().includes(query.trim().toLowerCase())
      );
    return available;
  }
  function face(t, k, attrs) {
    const a = 'aria-pressed="false" ' + attrs + ' data-kind="' + t + '" data-key="' + k + '"';
    if (isCard(t))
      return `<button ${a} class="cardwrap" aria-label="${esc(C[k].name)}">${printCard(C[k].loreId, k)}</button>`;
    return `<button ${a} class="token" aria-label="${R[k].name}"><i style="--relic:url(${art(R[k].art)})"></i></button>`;
  }
  function sockets(t) {
    const b = build()[t];
    return Array.from({ length: max(t) }, (_, i) => {
      const k = b[i],
        locked = isCard(t) && !i;
      return `<div class="socket${locked ? ' fixed' : ''}" data-row="${t}" data-index="${i}">
 ${k ? face(t, k, 'data-used="' + i + '"') : `<button class="vacant" data-empty="${i}" data-kind="${t}" aria-label="${tag(t)}を追加"><svg viewBox="0 0 24 24"><path d="M12 2v20M2 12h20" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`}
 ${locked ? '<span class="lock">' + icon('lock') + '</span>' : ''}</div>`;
    }).join('');
  }
  function count(t) {
    return `<strong>${owned(t).length}</strong><small> / ${total(t)}</small><i class="meter" style="--pct:${(100 * owned(t).length) / total(t)}%"></i>`;
  }
  function collection(t) {
    const all = list(t),
      card = isCard(t),
      hold = build()[t];
    const cols = phone.matches ? (card ? 5 : 4) : 6;
    const rows = phone.matches || card ? 2 : 3;
    const perPage = cols * rows,
      n = Math.max(1, Math.ceil(all.length / perPage));
    page[t] = Math.min(n - 1, Math.max(0, page[t]));
    const slice = all.slice(page[t] * perPage, page[t] * perPage + perPage);
    const controls = card
      ? `<button class="filter" data-filter>${filter === 'spell' ? '魔法ほか' : filter === 'mon' ? 'モンスター' : 'すべて'} ${icon('loop')}</button><input type="search" placeholder="カード名" class="search" aria-label="カード名で検索">`
      : '';
    const pages = `<div class="pages"><button data-shift="-1" data-for="${t}" aria-label="前の${tag(t)}" ${n === 1 ? 'disabled' : ''}>${icon('chev')}</button><b>${page[t] + 1} / ${n}</b><button data-shift="1" data-for="${t}" aria-label="次の${tag(t)}" ${n === 1 ? 'disabled' : ''}>${icon('chev')}</button></div>`;
    const grid = Array.from({ length: perPage }, (_, i) => {
      let k = slice[i];
      if (!k) return `<div class="unknown" aria-hidden="true">${star}</div>`;
      const q = hold.filter((x) => x === k).length;
      return `<div class="cell ${q >= (card ? 2 : 1) ? 'full' : ''}">${face(t, k, 'data-own')}${card ? '' : '<span class="relic-name">' + esc(R[k].name) + '</span>'}${q ? '<b class="copies">' + (card ? '×' + q : icon('check')) + '</b>' : ''}${recent[t].includes(k) ? '<i class="new">NEW</i>' : ''}</div>`;
    }).join('');
    return `<section data-store="${t}" class="store ${t}"><div class="store-head"><h3>${icon(card ? 'cards' : 'relic')}${tag(t)} <span>${count(t)}</span></h3>${controls}${pages}</div>
 <div class="inventory" style="--cols:${cols};--rows:${rows}">${grid}
 ${!all.length ? `<p class="blank">${(filter || query) && card ? '該当するカードがありません。' : '旅で持ち帰った品が、ここに並びます。'}</p>` : ''}</div></section>`;
  }
  function info(t, k) {
    const d = item(t, k);
    return d
      ? `<b>${d.name}</b><span>${esc(d.text)}</span>`
      : isCard(t)
        ? '組みたいカードを選んでください'
        : '帰還するときにレリックを1つ持ち帰れます。';
  }
  function defaultInfo() {
    if (tab === 'relics') return { t: 'relics', k: owned('relics')[0] };
    return { t: 'cards', k: filled(build().cards)[1] || 'attune' };
  }
  function assemble() {
    const r = race(),
      b = build();
    const picked = selected || defaultInfo();
    return (
      scene() +
      `
 <header><button data-back aria-label="クラスと難易度へ戻る">${icon('back')}</button><div class="portrait" style="--img:url(${art(r.art)})"></div>
 <div class="who"><h2>${r.name}</h2><small>${difficulty.name}　·　${r.skill}</small></div>${stats(r)}
 <button class="undo" data-undo ${b.history.length ? '' : 'disabled'}>${icon('undo')} 戻す</button>
 <button class="proceed" data-start ${filled(b.cards).length < 6 ? 'disabled' : ''}>出発する ${icon('arrow')}</button></header>
 <div class="stash"><div class="shelf-title"><h2>収集記録</h2><span class="sub">COLLECTION</span></div>
 <div class="tabs">${['cards', 'relics'].map((t) => `<button data-tab="${t}" aria-pressed="${tab === t}">${icon(isCard(t) ? 'cards' : 'relic')}${tag(t)} <span>${count(t)}</span></button>`).join('')}</div>
 ${collection('cards')}${collection('relics')}</div>
 <div class="outfit"><div class="equip-head"><h3>${icon('deck')}デッキ <span><strong>${filled(b.cards).length}</strong><small> / ${cap.slots}</small></span></h3><small>${filled(b.cards).length < 6 ? 'あと' + (6 - filled(b.cards).length) + '枚必要' : '6枚以上・同名2枚まで'}</small></div>
 <div class="load cards" data-load="cards" style="--cols:${Math.ceil(max('cards') / 2)}">${sockets('cards')}</div>
 <div class="equip-relics"><h3>${icon('relic')}装備 <span><strong>${filled(b.relics).length}</strong><small> / ${max('relics')}</small></span></h3><div class="load relics" data-load="relics">${sockets('relics')}</div></div>
 <button data-remove ${selected?.from === undefined ? 'disabled' : ''}>${icon('close')}外す</button></div>
 <div class="notes">${info(picked.t, picked.k)}</div>
 <div class="guide">${star}<span>${selected ? (selected.from === undefined ? '入れる枠を選択　·　もう一度押すと自動配置' : '入れ替え先を選択　·　所蔵品に戻すと外れます') : 'ドラッグで編成　·　タップで選んで枠に配置'}</span></div>`
    );
  }
  const showClass = mountClassPicker(root,shadow,race,()=>profile,locked,canUnlock,async(id)=>{
    const updated=await unlock(race().id,id);
    if(!updated)return false;
    profile=updated;
    render();
    return true;
  });
  function render() {
    cap=caps(profile,race().id);
    const control = shadow.activeElement;
    const selector = ['race', 'tab', 'shift', 'filter', 'undo', 'used', 'own'].find((key) =>
      control?.hasAttribute('data-' + key)
    );
    const focusKey = control?.id
      ? '#' + control.id
      : selector
        ? '[data-' +
          selector +
          '="' +
          control.dataset[selector] +
          '"]' +
          (control.dataset.key ? '[data-key="' + control.dataset.key + '"]' : '') +
          (control.dataset.for ? '[data-for="' + control.dataset.for + '"]' : '')
        : null;
    root.className = screen;
    root.dataset.tab = tab;
    root.innerHTML = screen === 'choose' ? choose() : assemble();
    if (screen === 'choose') { bindDifficulty(); showClass(); }
    else $('.search').value = query;
    if (selected && screen === 'build') {
      const sel = selected.from === undefined ? '[data-own]' : '[data-used="' + selected.from + '"]';
      root.querySelector(sel + '[data-key="' + selected.k + '"]')?.setAttribute('aria-pressed', 'true');
    }

    if (focusKey) root.querySelector(focusKey)?.focus({ preventScroll: true });
  }
  function action(data, dest) {
    const { t, k, from } = data,
      b = build(),
      row = b[t],
      next = [...row];
    if (isCard(t) && (k === 'attune' || dest === 0)) return notify('アチューンは固定です');
    if (dest === -1) {
      if (from === undefined) return;
      next[from] = null;
    } else if (from !== undefined) {
      [next[from], next[dest]] = [next[dest] ?? null, next[from]];
    } else {
      if (!owned(t).includes(k)) return;
      if (dest >= max(t)) return notify('入れ替える枠を選んでください');
      next[dest] = k;
      if (next.filter((id) => id === k).length > (isCard(t) ? 2 : 1))
        return notify(isCard(t) ? '同じカードは2枚までです' : 'そのレリックは装備中です');
    }
    while (next.length && !next.at(-1)) next.pop();
    if (String(row) !== String(next)) {
      b.history.push([t, row]);
      b[t] = next;
    }
    selected = null;
    render();
  }
  function target(n) {
    if (!n?.closest) return null;
    const button = n.closest('[data-own],[data-used]');
    if (!button) return null;
    const d = button.dataset;
    return { t: d.kind, k: d.key, from: 'used' in d ? +d.used : undefined };
  }
  function tap(data) {
    const { t, k, from } = data;
    if (k === 'attune') {
      notify('アチューンは固定です');
      return;
    }
    if (selected?.t === t) {
      if (from !== undefined) {
        if (from === selected.from) {
          selected = null;
          render();
          return;
        }
        return action(selected, from);
      }
      if (selected.from !== undefined) return action(data, selected.from);
      if (selected.k === k) return action(data, nextFree(t));
    }
    selected = data;
    tab = t;
    render();
  }
  let drag = null,
    suppress = false;
  const targets = '[data-own],[data-used]';
  function stopDrag() {
    $('#ghost')?.remove();
    root.classList.remove('holding', 'holding-cards', 'holding-relics');
    root.querySelectorAll('.over,.source').forEach((n) => n.classList.remove('over', 'source'));
    drag = null;
  }
  root.addEventListener('pointerdown', (e) => {
    if (drag || locked() || e.button !== 0 || !e.isPrimary || screen !== 'build') return;
    const data = target(e.target);
    if (!data || data.k === 'attune') return;
    const el = e.target.closest(targets);
    drag = { data, el, x: e.clientX, y: e.clientY, id: e.pointerId };
    el.setPointerCapture(e.pointerId);
  });
  function dropAt(e) {
    const el = shadow.elementFromPoint(e.clientX, e.clientY);
    const t = drag.data.t;
    const slot = el?.closest('[data-row="' + t + '"]');
    if (slot && !(isCard(t) && slot.dataset.index === '0')) return [slot, +slot.dataset.index];
    if (drag.data.from !== undefined && el?.closest('.stash,[data-remove]')) return [root.querySelector('.stash'), -1];
    return [];
  }
  root.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { el, data, x, y } = drag;
    if (!drag.ghost && Math.hypot(e.clientX - x, e.clientY - y) < 6) return;
    if (!drag.ghost) {
      const w = el.getBoundingClientRect().width;
      const ghost = (drag.ghost = el.cloneNode(true));
      ghost.id = 'ghost';
      ghost.style.setProperty('--size', Math.max(w, 65) + 'px');
      ghost.tabIndex = -1;
      shadow.append(ghost);
      el.classList.add('source');
      root.classList.add('holding', 'holding-' + data.t);
      $('.notes').innerHTML = info(data.t, data.k);
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    const hit = dropAt(e)[0];
    if (drag.hit !== hit) {
      drag.hit?.classList.remove('over');
      hit?.classList.add('over');
      drag.hit = hit;
    }
  });
  root.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const { ghost, data } = drag;
    if (!ghost) {
      stopDrag();
      return;
    }
    const [, dest] = dropAt(e);
    stopDrag();
    suppress = true;
    setTimeout(() => (suppress = false), 0);
    if (dest !== undefined) action(data, dest);
  });
  root.addEventListener('pointercancel', stopDrag);
  window.addEventListener('blur', stopDrag);
  root.addEventListener('dragstart', (e) => e.preventDefault());
  root.addEventListener('contextmenu', (e) => {
    if (target(e.target)) e.preventDefault();
  });
  root.addEventListener('pointerover', (e) => {
    if (screen !== 'build' || e.pointerType === 'touch' || drag) return;
    const d = target(e.target);
    if (d) $('.notes').innerHTML = info(d.t, d.k);
  });
  root.addEventListener('pointerout', (e) => {
    if (screen !== 'build' || drag || !target(e.target) || target(e.relatedTarget)) return;
    const d = selected || defaultInfo();
    $('.notes').innerHTML = info(d.t, d.k);
  });
  function transition(view) {
    stopDrag();
    screen = view;
    selected = null;
    render();
  }
  root.addEventListener('click', (e) => {
    if (suppress || locked()) return;
    const btn = e.target.closest('button');
    if (!btn) return;
    const d = btn.dataset,
      entry = target(btn);
    if (entry) return tap(entry);
    if ('home' in d) return goHome();
    if ('next' in d) {
      transition('build');
      $('[data-back]').focus({ preventScroll: true });
      return;
    }
    if ('back' in d) {
      transition('choose');
      $('[data-race][aria-pressed=true]').focus({ preventScroll: true });
      return;
    }
    if ('race' in d) {
      if (!races[+d.race] || races[+d.race].locked) return;
      query = '';
      filter = '';
      tab = 'cards';
      origin = +d.race;
      page = { cards: 0, relics: 0 };
    }

    if ('start' in d) {
      const b = build();
      return onStart({ origin: race().id, difficulty: difficulty.id, deck: filled(b.cards), relics: filled(b.relics) });
    }
    if ('tab' in d) {
      tab = d.tab;
      selected = null;
    }
    if ('filter' in d) {
      filter = filter === '' ? 'mon' : filter === 'mon' ? 'spell' : '';
      page.cards = 0;
    }
    if ('shift' in d) {
      const t = d.for,
        n = Math.ceil(
          list(t).length / root.querySelectorAll('[data-store="' + t + '"] .inventory > :is(.cell,.unknown)').length
        );
      page[t] = (page[t] + n + Number(d.shift)) % n;
    }
    if ('undo' in d) {
      const record = build().history.pop();
      if (record) build()[record[0]] = record[1];
      selected = null;
    }
    if ('remove' in d && selected) return action(selected, -1);
    if ('empty' in d) {
      if (selected?.t === d.kind) return action(selected, +d.empty);
      selected = null;
      tab = d.kind;
      notify(tag(d.kind) + 'を選んで、この枠に置いてください');
    }
    render();
  });
  root.addEventListener('input', (e) => {
    if (!e.target.matches('.search')) return;
    query = e.target.value;
    page.cards = 0;
    selected = null;
    const temp = document.createElement('template');
    temp.innerHTML = collection('cards');
    for (const sel of ['.pages', '.inventory'])
      root.querySelector('.store.cards ' + sel).replaceWith(temp.content.querySelector(sel));
    root.querySelectorAll('[data-kind][aria-pressed=true]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('[data-remove]').disabled = true;
    $('.guide span').textContent = 'ドラッグで編成　·　タップで選んで枠に配置';
  });
  function bindDifficulty() {
    const trigger = $('#difficulty');
    const list = $('#levels');
    const options = [...list.children];
    const current = DIFFICULTIES.indexOf(difficulty);
    let active = current;
    function highlight(index) {
      options[active].classList.remove('active');
      active = Math.max(0, Math.min(index, options.length - 1));
      const option = options[active];
      option.classList.add('active');
      trigger.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    }
    function close() {
      list.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.removeAttribute('aria-activedescendant');
    }
    function open() {
      trigger.focus({ preventScroll: true });
      list.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      highlight(current);
    }
    function commit(option) {
      if (locked()) return;
      difficulty = difficultyFor(option.dataset.level);
      render();
    }
    trigger.onclick = (e) => {
      e.stopPropagation();
      if (!locked()) list.hidden ? open() : close();
    };
    trigger.onblur = close;
    // Keep focus on the combobox until the option click has committed.
    list.onmousedown = (e) => e.preventDefault();
    list.onclick = (e) => {
      const option = e.target.closest('[data-level]');
      if (option) commit(option);
    };
    trigger.onkeydown = (e) => {
      if (locked() || e.key === 'Tab') return;
      if (e.key === 'Escape' && list.hidden) return;
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape'].includes(e.key)) return;
      e.stopPropagation();
      e.preventDefault();
      if (e.key === 'Escape') return close();
      if (e.key === 'Enter' || e.key === ' ') {
        if (!e.repeat) list.hidden ? open() : commit(options[active]);
        return;
      }
      if (list.hidden) open();
      if (e.key === 'Home') highlight(0);
      else if (e.key === 'End') highlight(options.length - 1);
      else highlight(active + (e.key === 'ArrowDown' ? 1 : -1));
    };
  }
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (locked() || e.target.matches('input')) return;
      if (drag) stopDrag();
      else if (selected) {
        selected = null;
        render();
      } else if (screen === 'build') transition('choose');
      else goHome();
    }
    if (e.target.matches('[data-race]') && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const choices = [...root.querySelectorAll('[data-race]:enabled')];
      if (choices.length < 2) return;
      const i = choices.indexOf(e.target);
      const step = ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 1;
      const next = e.key === 'Home' ? choices[0] : e.key === 'End' ? choices.at(-1)
        : choices[(i + step + choices.length) % choices.length];
      next.click();
      root.querySelector('[data-race="' + next.dataset.race + '"]').focus();
    }
  });
  function resize() {
    stopDrag();
    render();
  }
  phone.addEventListener('change', resize);
  render();
  return () => {
    stopDrag();
    window.removeEventListener('blur', stopDrag);
    phone.removeEventListener('change', resize);
  };
}
