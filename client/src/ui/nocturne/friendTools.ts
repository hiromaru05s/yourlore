import { dial, esc, sigil, star } from '../../ui/nocturne';
import { presenceLabels } from '../../ui/nocturne/player';
import './friendTools.css';
import { lang } from './player';

export type Contact = { id: string; name: string; icon: string; state: number; index: number };
type Action = 'profile' | 'message' | 'challenge' | 'remove' | 'block';
function options(): [Action, string][] {
  return [
    ['profile', lang('プロフィール', 'Profile', '프로필')],
    ['message', lang('メッセージ', 'Messages', '메시지')],
    ['challenge', lang('対戦申し込み', 'Challenge', '대전 신청')],
    ['remove', lang('フレンド削除', 'Remove friend', '친구 삭제')],
    ['block', lang('この端末で非表示', 'Hide on this device', '이 기기에서 숨기기')],
  ];
}
const paths: Record<string, string> = {
  profile: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21c0-9 16-9 16 0Z',
  message: 'M3 4h18v13H10l-6 4 1-4H3ZM8 9h8m-8 4h5',
  remove: 'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20c0-8 13-8 13 0H2Zm14-8h6',
  block: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14',
  send: 'M2 3l20 9-20 9 4-9Zm4 9h15',
  minimize: 'M5 16h14',
  close: 'M5 5l14 14M5 19 19 5',
};
const mark = (key: string) =>
  key === 'challenge'
    ? sigil('swords')
    : `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${paths[key]}"/></svg>`;
const portrait = (f: Contact) => `<img alt="" src="${esc(f.icon)}">`;
function identity(f: Contact) {
  return `<div class="contact-head" data-presence="${f.state}"><span>${dial(24)}${portrait(f)}</span><div><strong>${esc(f.name)}</strong><small>${presenceLabels()[f.state]}　<b>#${esc(f.id.slice(-4))}</b></small></div></div>`;
}
type Thread = { user: Contact };
export function friendTools(action: (key: Action, friend: Contact) => void) {
  const pop = document.createElement('section'),
    dock = document.createElement('aside');
  pop.id = 'friend-actions';
  pop.setAttribute('role', 'dialog');
  pop.hidden = true;
  dock.id = 'conversation';
  dock.setAttribute('aria-label', lang('メッセージ', 'Messages', '메시지'));
  document.body.append(pop, dock);
  let anchorTop = 0,
    trigger: HTMLElement | undefined,
    current: Contact | undefined,
    active = '';
  const tabs = new Set<string>();
  const chats = new Map<string, Thread>();
  function dismiss(restore = false) {
    if (!trigger) return;
    trigger.setAttribute('aria-expanded', 'false');
    if (restore) trigger.focus({ preventScroll: true });
    trigger = undefined;
    current = undefined;
    pop.hidden = true;
    pop.replaceChildren();
  }
  function place() {
    if (!trigger?.isConnected) return dismiss();
    const box = trigger.getBoundingClientRect();
    anchorTop = box.top;
    const left = box.left - pop.offsetWidth - 15,
      right = box.right + 15;
    const x =
      left >= 8
        ? left
        : right + pop.offsetWidth < innerWidth - 8
          ? right
          : (innerWidth - pop.offsetWidth) / 2;
    const cy = box.top + box.height / 2;
    const y = Math.max(8, Math.min(innerHeight - 8 - pop.offsetHeight, cy - pop.offsetHeight * 0.32));
    pop.style.left = x + 'px';
    pop.style.top = y + 'px';
  }
  function open(f: Contact, source: HTMLElement) {
    if (trigger === source) return dismiss(true);
    dismiss();
    trigger = source;
    current = f;
    minimize();
    source.setAttribute('aria-expanded', 'true');
    pop.setAttribute('aria-label', lang(f.name + ' の操作', 'Actions for ' + f.name, f.name + ' 메뉴'));
    const presence = presenceLabels()[f.state];
    const reason = lang(
      presence + 'のため申し込めません',
      'Unavailable · ' + presence,
      presence + ' 상태로 신청할 수 없습니다',
    );
    const buttons = options().map(([key, label]) => {
      const disabled = key === 'challenge' && f.state !== 0;
      return `<button data-op="${key}" ${disabled ? `disabled title="${reason}"` : ''}>${mark(key)}<span>${label}</span></button>`;
    });
    pop.innerHTML =
      identity(f) +
      `<button class="dismiss-friend" aria-label="${lang('閉じる', 'Close', '닫기')}">${mark('close')}</button>` +
      `<div class="friend-primary">${buttons.slice(0, 3).join('')}</div>` +
      `<div class="friend-manage">${buttons.slice(3).join('')}</div>`;
    pop.hidden = false;
    place();
    pop.querySelector<HTMLElement>('[data-op]')!.focus({ preventScroll: true });
  }
  pop.onclick = (e) => {
    const el = (e.target as Element).closest('button');
    if (!el || !current || el.disabled) return;
    const f = current;
    const op = el.dataset.op as Action;
    dismiss(true);
    if (op === 'message') read(f);
    else if (op) action(op, f);
  };
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (trigger && !pop.contains(e.target as Node) && !trigger.contains(e.target as Node)) dismiss();
    },
    true,
  );
  document.addEventListener('focusin', (e) => {
    if (trigger && !pop.contains(e.target as Node) && !trigger.contains(e.target as Node)) dismiss();
  });
  window.addEventListener('resize', place);
  document.addEventListener(
    'scroll',
    (e) => {
      if (
        trigger &&
        e.target instanceof Element &&
        e.target.contains(trigger) &&
        Math.abs(trigger.getBoundingClientRect().top - anchorTop) > 1
      )
        dismiss();
    },
    true,
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.isComposing || document.querySelector('dialog[open]')) return;
      if (trigger && e.key === 'Escape') {
        dismiss(true);
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (!trigger && !dock.contains(e.target as Node)) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        minimize();
        return;
      }
      if (trigger && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const items = [...pop.querySelectorAll<HTMLButtonElement>('[data-op]:enabled')];
        items[
          (items.indexOf(document.activeElement as HTMLButtonElement) +
            (e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1) +
            items.length) %
            items.length
        ].focus();
      }
    },
    true,
  );

  function syncBadges() {
    for (const el of document.querySelectorAll<HTMLElement>('[data-contact]')) {
      el.setAttribute('aria-expanded', String(el === trigger));
      el.setAttribute('aria-haspopup', 'dialog');
    }
  }
  function drawTabs() {
    const list = dock.querySelector('.dm-tabs')!;
    const prev = list.scrollLeft;
    list.innerHTML = Array.from(tabs, (id) => {
      const { user } = chats.get(id)!;
      return `<button data-thread="${esc(id)}" aria-expanded="${id === active}" aria-label="${esc(user.name)}の会話">${portrait(user)}<span>${esc(user.name)}</span></button>`;
    }).join('');
    list.scrollLeft = prev;
    list.querySelector('[aria-expanded=true]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }
  function read(f: Contact) {
    dismiss();
    chats.set(f.id, { user: f });
    active = f.id;
    tabs.add(active);
    draw();
  }
  function minimize() {
    if (!active) return;
    const last = active;
    active = '';
    draw();
    const tab = [...dock.querySelectorAll<HTMLElement>('[data-thread]')].find(
      (el) => el.dataset.thread === last,
    );
    tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function draw() {
    dock.hidden = !tabs.size;
    dock.dataset.expanded = String(!!active);
    dock.innerHTML = '<div class="dm-tabs"></div>';
    drawTabs();
    if (!active) return;
    const t = chats.get(active)!;
    dock.insertAdjacentHTML(
      'beforeend',
      `<section class="dm-body">
    <div class="dm-top">${identity(t.user)}
      <button data-minimize aria-label="${lang('最小化', 'Minimize', '최소화')}">${mark('minimize')}</button>
      <button data-close-chat aria-label="${lang('会話を閉じる', 'Close chat', '대화 닫기')}">${mark('close')}</button>
    </div>
    <div class="dm-note">${star}${lang('メッセージ', 'Messages', '메시지')}${star}</div>
    <div class="dm-log"><small>${lang('メッセージ機能は準備中です', 'Messaging is not yet available', '메시지 기능은 준비 중입니다')}</small></div>
    <form><input disabled placeholder="${lang('準備中', 'Coming soon', '준비 중')}"><button disabled type="button" aria-label="${lang('送信', 'Send', '보내기')}">${mark('send')}</button></form>
   </section>`,
    );
  }
  dock.onclick = (e) => {
    const btn = (e.target as Element).closest('button');
    if (!btn) return;
    if (btn.dataset.thread) {
      if (btn.dataset.thread === active) minimize();
      else read(chats.get(btn.dataset.thread)!.user);
    } else if (btn.hasAttribute('data-minimize')) minimize();
    else if (btn.hasAttribute('data-close-chat')) {
      tabs.delete(active);
      active = '';
      draw();
    }
  };
  dock.addEventListener(
    'wheel',
    (e) => {
      const list = (e.target as Element).closest('.dm-tabs');
      if (list && list.scrollWidth > list.clientWidth && e.deltaY) {
        e.preventDefault();
        list.scrollLeft += e.deltaY;
      }
    },
    { passive: false },
  );
  function forget(id: string) {
    tabs.delete(id);
    chats.delete(id);
    if (active === id) active = '';

    draw();
    syncBadges();
  }
  dock.hidden = true;
  return { open, forget, dismiss, minimize, syncBadges };
}
