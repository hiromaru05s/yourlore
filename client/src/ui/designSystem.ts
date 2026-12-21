import { loungeText as L } from './loungeText';
import { esc } from '../i18n';
import { icon } from '../../expedition/client/icons.mjs';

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
  return `<span class="lds-wallet" title="${shardLabel(kind)}"><img class="lds-shard" data-shard="${kind}" alt="${shardLabel(kind)}" src="/art/lounge/icons/shard-simple-v1.png"><span>${amount.toLocaleString(document.documentElement.lang)}</span></span>`;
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
  dialog.className = 'lds-dialog';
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
      const target: Record<string, number> = {
        ArrowRight: (i + 1) % labels.length,
        ArrowLeft: (i + labels.length - 1) % labels.length,
        Home: 0,
        End: labels.length - 1,
      };
      if (!Object.hasOwn(target, e.key)) return;
      e.preventDefault();
      const next = buttons[target[e.key]];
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
