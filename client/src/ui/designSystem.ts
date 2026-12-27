import { loungeText as L } from './loungeText';
import { esc } from '../i18n';
import { icon } from '../../expedition/client/icons.mjs';

import { homeIcon, type HomeIcon } from './homeIcons';

export function menuIcon(name: HomeIcon | 'mail') {
  if (name === 'mail' || ['search','edit','close','check'].includes(name)) {
    return '<span class="lore-icon lore-icon-' + name + '" aria-hidden="true">' + icon(name) + '</span>';
  }
  return homeIcon(name);
}

/** 蒼晶 03「切子」. Only the arrow is cropped when it sits beside a text label. */
export function kirikoIcon(kind: 'refresh' | 'close' | 'change') {
  const viewBox = kind === 'change' ? '7 7 22 22' : '0 0 36 36';
  const glyph = kind === 'close'
    ? '<path d="M10.1 10.1 13.35 11 18 16.16 22.65 11 25.9 10.1 25 13.35 18 19.66 11 13.35Z M25.9 25.9 22.65 25 18 19.84 13.35 25 10.1 25.9 11 22.65 18 16.34 25 22.65Z"/>'
    : '<path d="M25.62 20.3A7.98 7.98 0 1 1 23.86 12.58" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" fill="none"/><path d="M19.14 14.52 26.55 8.4 26.2 15.9Z"/>';
  return `<svg class="lds-kiriko-icon" viewBox="${viewBox}" aria-hidden="true" fill="currentColor">${glyph}</svg>`;
}

export type Tone = 'info' | 'success' | 'warning' | 'error';
export type Variant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'icon';

export function action(label: string, variant: Variant = 'secondary', glyph?: string) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'lds-button';
  b.dataset.variant = variant;
  if (glyph) b.innerHTML = icon(glyph);
  if (variant === 'icon' && glyph) {
    b.setAttribute('aria-label', label);
    b.title = label;
  } else b.append(label);
  return b;
}

export type ShardKind = 'blue' | 'orange';
export const shardLabel = (kind: ShardKind) =>
  kind === 'blue'
    ? L('ブルーシャード', 'Blue Shards', '블루 샤드')
    : L('オレンジシャード', 'Orange Shards', '오렌지 샤드');
export function wallet(amount: number, kind: ShardKind) {
  return `<span class="lds-wallet" title="${shardLabel(kind)}"><img class="lds-shard" data-shard="${kind}" alt="${shardLabel(kind)}" src="/art/lounge/icons/shard-${kind}.svg"><span>${amount.toLocaleString(document.documentElement.lang)}</span></span>`;
}

/** Use a live region already mounted on the page. A newer message replaces the old timer. */
export function announcer(region: HTMLElement) {
  let timer: number | undefined;
  return (message: string, tone: Tone = 'info', delay = 3200) => {
    clearTimeout(timer);
    region.dataset.tone = tone;
    region.textContent = message;
    if (delay) timer = window.setTimeout(() => (region.textContent = ''), delay);
  };
}

/** One temporary native dialog. The cancel path includes Escape and programmatic close. */
export function confirmAction(opts: {
  title: string;
  detail: string;
  accept: string;
  cancel: string;
  danger?: boolean;
}): Promise<boolean> {
  const origin = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'lds-dialog lds-nocturne';
  dialog.setAttribute('aria-label', opts.title);
  dialog.innerHTML = `<section class="lds-surface lds-flow"><h2>${esc(opts.title)}</h2><p>${esc(opts.detail)}</p><div class="lds-row"></div></section>`;
  const cancel = action(opts.cancel);
  const accept = action(opts.accept, opts.danger ? 'danger' : 'primary');
  cancel.autofocus = true;
  cancel.onclick = () => dialog.close('cancel');
  accept.onclick = () => dialog.close('accept');
  dialog.querySelector('.lds-row')!.append(cancel, accept);
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.onclose = () => {
      dialog.remove();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus();
      resolve(dialog.returnValue === 'accept');
    };
    dialog.showModal();
  });
}

/** Single-selection filters. Tab enters the active option, arrows also change it. */
export function optionGroup(labels: string[], current: number, name: string, select: (i: number) => void) {
  const group = document.createElement('div');
  group.className = 'lds-tabs';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', name);
  const buttons = labels.map((label, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => {
      mark(i);
      select(i);
    };
    b.onkeydown = (e) => {
      const target = choiceIndex(e.key, i, labels.length);
      if (target === undefined) return;
      e.preventDefault();
      const next = buttons[target];
      next.focus();
      next.click();
    };
    return b;
  });
  function mark(index: number) {
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute('aria-pressed', String(i === index));
    });
  }
  mark(current);
  group.append(...buttons);
  return group;
}

/** Keyboard parity for single-choice menus which redraw their own buttons. */
export function installMenuKeys(signal: AbortSignal) {
  const groups = ['.pf-tabs', '.ss-tabs,.sp-tabs', '.shop-categories', '#typeRow', '#costRow',
    '.deck-colors', '.gift-tabs', '.appearance-picker .appearance-options'];
  document.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented ||
        !(event.target instanceof HTMLButtonElement)) return;
    const current = event.target;
    const selector = groups.find(s => current.closest(s));
    if (!selector) return;
    const choices = (root: Element) => Array.from(root.querySelectorAll<HTMLButtonElement>('button:enabled'))
      .filter(button => button.getClientRects().length);
    const items = choices(current.closest(selector)!);
    const index = items.indexOf(current);
    const next = choiceIndex(event.key, index, items.length);
    if (index < 0 || next === undefined || index === next) return;
    event.preventDefault();
    items[next].focus();
    items[next].click();
    const replacement = document.querySelector(selector);
    if (replacement && !items[next].isConnected) choices(replacement)[next]?.focus({preventScroll:true});
  }, {signal});
}

function choiceIndex(key: string, index: number, length: number) {
  switch (key) {
    case 'ArrowRight': return (index + 1) % length;
    case 'ArrowLeft': return (index + length - 1) % length;
    case 'Home': return 0;
    case 'End': return length - 1;
  }
}

export function setBusy(button: HTMLButtonElement, pending: boolean) {
  button.disabled = pending;
  button.setAttribute('aria-busy', String(pending));
}

export function retryMessage(host: HTMLElement, message: string, retry: () => void) {
  const error = document.createElement('p');
  error.setAttribute('role', 'alert');
  error.className = 'menu-error';
  error.textContent = message;
  const again = action(L('再試行', 'Retry', '다시 시도'), 'primary');
  again.onclick = () => { setBusy(again, true); retry(); };
  host.replaceChildren(error, again);
}
