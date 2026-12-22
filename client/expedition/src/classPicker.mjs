import { UNLOCKS } from './catalog.mjs';
import { classSkills, color, learned } from './skills.mjs';
import { caps, hasUnlock } from './engine.mjs';
import { icon } from '../client/icons.mjs';

export function mountClassPicker(root, shadow, race, profile, locked, canUnlock, unlock) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'upgrade-title');
  shadow.append(dialog);
  const points = () => '<strong class="pt">' + profile().points + ' <small>pt</small></strong>';
  function show(html) {
    dialog.innerHTML = '<button data-close aria-label="閉じる">' + icon('close') + '</button>' + html;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-close]').focus();
  }
  function slots() {
    const p = profile(),
      r = race(),
      c = caps(p, r.id);
    show(
      `<div class="topline">${r.name}専用　共通残高 ${points()}</div><h2 id="upgrade-title">枠の拡張</h2>` +
        [
          ['編成枠', 'slot', c.slots],
          ['持ち帰り枠', 'save', c.save],
          ['開始レリック枠', 'relic', c.relic],
        ]
          .map(([name, key, n]) => {
            const a = UNLOCKS.find((u) => u.id.startsWith(key) && !hasUnlock(p, r.id, u.id));
            return `<button class="upgrade" data-slot="${a?.id ?? ''}" ${!a ? 'disabled' : ''}><span>${name}　${n}${a ? ' → ' + (n + 1) : ''}</span><b>${a ? a.price + ' pt　›' : '解禁済み'}</b></button>`;
          })
          .join(''),
    );
  }
  function detail(entry, isSkill) {
    const r = race(),
      p = profile();
    const got = isSkill && learned(p, r.id, entry);
    const blocked = !canUnlock
      ? '旅の終了後に解禁できます'
      : p.points < entry.price
        ? 'あと ' + (entry.price - p.points) + ' pt 必要です'
        : '';
    show(`${isSkill ? '<div class="ill" style="--pic:url(/art/cards/' + entry.art + '.webp)"></div>' : ''}
   <div class="topline">${r.name}専用${isSkill ? '　·　' + entry.mana + ' マナ　·　各ターン1回' : ''}</div>
   <h2 id="upgrade-title">${entry.name}</h2><p>${isSkill ? entry.text : 'このクラスの枠を1つ増やします。'}</p>
   ${
     got
       ? '<button class="act" data-close>解禁済み</button>'
       : `<p>共通残高 ${points()}　${blocked || '→ ' + (p.points - entry.price) + ' pt'}</p>
    <button class="act" data-buy="${entry.id}" ${blocked ? 'disabled' : ''}>${entry.price} pt でアンロック</button>`
   }`);
  }
  dialog.onclick = async (e) => {
    const button = e.target.closest('button');
    if (!button || locked()) return;
    const a = button.dataset;
    if ('close' in a) return dialog.close();
    if (a.slot)
      return detail(
        UNLOCKS.find((x) => x.id === a.slot),
        false,
      );
    if (!a.buy) return;
    button.disabled = true;
    button.textContent = '保存中…';
    if (!(await unlock(a.buy))) return dialog.close();
    const inSlots = !a.buy.startsWith('skill-');
    if (inSlots && dialog.open) return slots();
    dialog.close();
    root.querySelector(inSlots ? '[data-slots]' : '[data-art="' + a.buy + '"]')?.focus({ preventScroll: true });
  };
  dialog.oncancel = (e) => {
    if (locked()) e.preventDefault();
  };
  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-art],[data-slots]');
      if (!b) return;
      e.stopImmediatePropagation();
      if (locked()) return;
      if ('slots' in b.dataset) return slots();
      detail(
        classSkills(race().id).find((s) => s.id === b.dataset.art),
        true,
      );
    },
    true,
  );
  return () => {
    const r = race(),
      p = profile(),
      list = classSkills(r.id);
    root.style.setProperty('--tint', color[r.id]);
    root.style.setProperty('--hero', 'url(/art/cards/' + r.art + '.webp)');
    const count = list.filter((s) => learned(p, r.id, s)).length;
    root.insertAdjacentHTML(
      'beforeend',
      `
    <div class="purse"><button data-slots>${icon('unlock')}枠の拡張</button>${points()}</div>
    <section class="talents">
     <div class="head"><h3>${r.name}の固有スキル</h3><span aria-live="polite">${count} / ${list.length} 解禁</span></div>
     <div class="hero"><b>${r.name}</b></div>
     <div class="arts">${list
       .map((s) => {
         const got = learned(p, r.id, s);
         return `<button data-art="${s.id}" class="${got ? 'known' : 'sealed'}" style="--pic:url(/art/cards/${s.art}.webp)"><i><b>${s.mana}</b></i><strong>${s.name}</strong><span>${s.text}</span><small>${got ? icon('check') + '解禁済み' : icon('lock') + s.price + ' pt'}</small></button>`;
       })
       .join('')}</div>
    </section>`,
    );
  };
}
