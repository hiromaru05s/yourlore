import { LOGIN_GIFT_NO_EXPIRY } from '../shared/dailyLoginGift';
import type { App } from '../router';
import { api } from '../net/api';
import { esc, getLang } from '../i18n';
import { loungeText as L } from './loungeText';
import type { GiftInbox, GiftItem } from '../shared/gifts';
import '../styles/giftInbox.css';
import '../styles/notificationBadges.css';
import { icon } from '../../expedition/client/icons.mjs';
import { actionIcon, wallet } from './designSystem';
import { crest } from './nocturne/homeParts';
import './nocturne/homeTypeTokens.css';
import {
  glyph,
  mountOrbit,
  releaseOrbit,
  orbitList,
  orbitFoot,
  orbitRange,
  star,
} from './nocturne/flash/orbit';
const mail = icon('mail');
const title = () => L('メール', 'Mail', '우편');
const shard = () => L('ブルーシャード', 'Blue Shards', '블루 샤드');
const subject = (g: GiftItem) =>
  g.kind === 'daily-login' ? L('毎日のログインボーナス', 'Daily login bonus', '일일 로그인 보너스') : g.title;

// Login gifts and expiries use the same UTC+9 calendar as the server.
function inboxDates() {
  const lang = getLang(),
    locale = lang === 'ja' ? 'ja-JP' : lang === 'ko' ? 'ko-KR' : 'en-US';
  const timeZone = 'Asia/Tokyo';
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    month: lang === 'en' ? 'short' : 'long',
    day: 'numeric',
  };
  const short = new Intl.DateTimeFormat(locale, options);
  const full = new Intl.DateTimeFormat(locale, { ...options, year: 'numeric' });
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return (ms: number, withYear = false) => {
    const day = (withYear ? full : short).format(ms);
    const zone = withYear && lang === 'en' ? ' JST' : '';
    return `<time datetime="${new Date(ms).toISOString()}">${day}　${time.format(ms)}${zone}</time>`;
  };
}
const embedded = new WeakMap<HTMLButtonElement, (box: HTMLDialogElement, signal: AbortSignal) => void>();
export function openHomeInbox(button: HTMLButtonElement, box: HTMLDialogElement, signal: AbortSignal) {
  embedded.get(button)?.(box, signal);
}
export function mountGiftInbox(app: App, button: HTMLButtonElement): () => void {
  const account = app.user?.id,
    guest = !account || account === 'local-guest-user';
  let data: GiftInbox | undefined,
    dead = false,
    failed = false,
    serial = 0,
    controller: AbortController | undefined;
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  let dialog: HTMLDialogElement | null = null,
    selected = '',
    history = false,
    busy = false,
    message = '',
    error = '';
  const pending = (g: GiftItem) => !g.claimedAt && g.expiresAt > (data?.now ?? Date.now());
  const paintButton = () => {
    if (dead) return;
    const n = data ? (data.unreadCount ?? data.items.filter((g) => pending(g) && !g.readAt).length) : 0;
    const status = guest
      ? L('ログインして確認', 'Log in to view', '로그인 후 확인')
      : data
        ? L(`新着 ${n}件`, `${n} new`, `새 알림 ${n}개`)
        : failed
          ? L('開いて再読み込み', 'Open to retry', '열어서 다시 시도')
          : L('確認中…', 'Checking…', '확인 중…');
    const label = `${title()}、${status}`;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.setAttribute('aria-haspopup', 'dialog');
    button.innerHTML = `<span class="gift-mail-art">${mail}${n ? `<span class="gift-mail-count" aria-hidden="true">${n > 99 ? '99+' : n}</span>` : ''}</span>`;
  };
  const close = () => {
    dialog?.close();
    dialog?.remove();
    dialog = null;
    if (button.isConnected) button.focus();
  };
  const scheduleReset = () => {
    clearTimeout(resetTimer);
    if (data?.resetsAt)
      resetTimer = setTimeout(() => void load(), Math.max(100, data.resetsAt - data.now + 100));
  };
  const load = async () => {
    if (dead || guest || busy) return;
    const request = ++serial;
    controller?.abort();
    controller = new AbortController();
    try {
      const next = await api.gifts(controller.signal);
      if (dead || request !== serial || app.user?.id !== account) return;
      const unchanged =
        dialog?.classList.contains('orbit-panel') &&
        data &&
        !failed &&
        !error &&
        JSON.stringify(data.items) === JSON.stringify(next.items) &&
        data.pendingCount === next.pendingCount;
      data = next;
      failed = false;
      error = '';
      scheduleReset();
      paintButton();
      if (dialog && !unchanged) paintDialog();
    } catch {
      if (dead || request !== serial) return;
      failed = true;
      error = L(
        '取得できませんでした。再読み込みしてください。',
        'Could not load gifts. Please retry.',
        '선물을 불러오지 못했습니다. 다시 시도해 주세요.',
      );
      paintButton();
      if (dialog) paintDialog();
    }
  };
  const reading = new Set<string>();
  const select = async (id: string) => {
    selected = id;
    const g = data?.items.find((g) => g.id === id);
    paintDialog();
    if (!g || g.readAt || reading.has(id)) return;
    reading.add(id);
    try {
      await api.readGift(id);
      if (!dead && app.user?.id === account) void load();
    } catch {
      /* Keep the unread count until the server confirms the read. */
    } finally {
      reading.delete(id);
    }
  };
  const claim = async (all: boolean) => {
    if (busy || !data) return;
    busy = true;
    error = '';
    message = '';
    controller?.abort();
    ++serial;
    paintDialog();
    try {
      const receipt = await api.claimGifts(all ? undefined : selected);
      if (dead || app.user?.id !== account) return;
      if (app.user) {
        app.user.credits = receipt.credits;
        document.dispatchEvent(new Event('lore:user'));
        document.dispatchEvent(new Event('lore:rewards'));
        if (receipt.amount && dialog?.ownerDocument !== document) dialog?.dispatchEvent(new Event('reward'));
      }
      message = receipt.amount
        ? L(
            `${receipt.amount.toLocaleString()} ブルーシャードを受け取りました`,
            `${receipt.amount.toLocaleString()} Blue Shards received`,
            `${receipt.amount.toLocaleString()} 블루 샤드를 받았습니다`,
          )
        : L(
            '受取済み、または期限切れです',
            'Already claimed or expired',
            '이미 수령했거나 기간이 만료되었습니다',
          );
      data = await api.gifts();
      failed = false;
      scheduleReset();
    } catch {
      error = L(
        '受取結果を確認できませんでした。再読み込みして確認してください。',
        'Could not confirm receipt. Reload to check its status.',
        '수령 결과를 확인하지 못했습니다. 새로고침하여 확인해 주세요.',
      );
      failed = true;
    } finally {
      busy = false;
      if (!dead && app.user?.id === account) {
        paintButton();
        if (dialog) {
          paintDialog();
          (
            dialog.querySelector<HTMLButtonElement>('[data-claim]:enabled') ??
            dialog.querySelector<HTMLButtonElement>('[data-close]')
          )?.focus();
        }
      }
    }
  };
  const paintDialog = () => {
    if (!dialog) return;
    const home = dialog.classList.contains('orbit-panel');
    const first = !dialog.querySelector('.orbit');
    const switched =
      dialog.querySelector('[data-tab][aria-pressed=true]')?.getAttribute('data-tab') !==
      (history ? 'history' : 'pending');
    const previous = dialog.querySelector<HTMLElement>(':focus'),
      focusKey = previous?.getAttribute('data-letter'),
      focusTab = previous?.getAttribute('data-tab');
    const items = data?.items.filter((g) => (history ? !pending(g) : pending(g))) ?? [];
    if (!items.some((g) => g.id === selected)) selected = items[0]?.id ?? '';
    const g = items.find((g) => g.id === selected);
    const list = dialog.querySelector<HTMLElement>('.gift-list,.orbit-scroll');
    const listTop = list?.scrollTop ?? 0;
    const detail = dialog.querySelector<HTMLElement>('.gift-detail,.orbit-letter');
    const detailTop =
      detail?.dataset.id === selected ? (detail.querySelector('.gift-text,.orbit-text')?.scrollTop ?? 0) : 0;
    const date = inboxDates();
    const rows = items
      .map((item) => {
        const unread = !item.readAt && pending(item);
        const state = item.claimedAt
          ? L('受取済み', 'Received', '수령 완료')
          : !pending(item)
            ? L('期限切れ', 'Expired', '기간 만료')
            : '';
        if (home)
          return `<button class="orbit-item" data-letter="${esc(item.id)}" aria-pressed="${selected === item.id}" ${busy ? 'disabled' : ''}>
          ${star}<span class="orbit-strip"><span class="orbit-copy"><strong>${esc(subject(item))}</strong>
          <small>${date(item.createdAt)}${state || wallet(item.amount, 'blue')}</small></span>
          ${unread ? '<i class="orbit-unread" role="img" aria-label="' + L('未読', 'Unread', '읽지 않음') + '"></i>' : ''}
          <i class="orbit-glint"></i></span></button>`;
        return `<button data-letter="${esc(item.id)}" aria-pressed="${selected === item.id}" ${busy ? 'disabled' : ''}>
     <strong>${unread ? `<i class="gift-unread" role="img" aria-label="${L('未読', 'Unread', '읽지 않음')}"></i>` : ''}${esc(subject(item))}</strong>
     <small>${date(item.createdAt)}${state ? `<span>${state}</span>` : wallet(item.amount, 'blue')}</small>
   </button>`;
      })
      .join('');
    const unclaimed = !history && data?.pendingCount ? data : undefined;
    const prefix = home ? 'orbit' : 'gift';
    const content = !data
      ? `<p class="gift-loading ${failed ? 'gift-error' : ''}" role="status">${failed ? esc(error) : L('読み込み中…', 'Loading…', '불러오는 중…')}</p>`
      : g
        ? `${home ? orbitList(rows, title()) : `<div class="gift-list">${rows}</div>`}
    <section class="${home ? 'orbit-letter' : 'gift-detail'}" data-id="${esc(g.id)}" aria-labelledby="giftSubject">
      ${home ? '<i class="orbit-glint"></i>' : ''}<div class="${prefix}-text" tabindex="0">
        <h3 id="giftSubject">${esc(subject(g))}</h3>
        <div class="${prefix}-meta">${L('LORE運営', 'LORE team', 'LORE 운영팀')}${date(g.createdAt, true)}</div>
        <p>${esc(g.kind === 'daily-login' ? L('ログインありがとうございます。\n本日のボーナスをお届けします。', 'Thanks for logging in!\nHere’s your daily bonus.', '로그인해 주셔서 감사합니다.\n오늘의 보너스를 드립니다.') : g.body)}</p>
      </div>
      <div class="${prefix}-reward">
        <div>${wallet(g.amount, 'blue')}<small>${shard()}</small></div>
        <button class="${home ? 'orbit-take' : 'lds-button'}" data-variant="secondary" aria-busy="${busy}" data-claim ${busy || !pending(g) ? 'disabled' : ''}>${busy ? L('確認中…', 'Please wait…', '확인 중…') : g.claimedAt ? L('受取済み', 'Received', '수령 완료') : !pending(g) ? L('期限切れ', 'Expired', '기간 만료') : L('受け取る', 'Receive', '받기')}</button>
      </div>
      <div class="${prefix}-expiry">
        ${g.kind === 'daily-login' ? `<span>${L('毎日 0:00 更新', 'Resets daily at 00:00 JST', '매일 0:00 갱신')}</span>` : ''}
        <span>${g.expiresAt === LOGIN_GIFT_NO_EXPIRY ? L('受取期限なし', 'No expiry', '수령 기한 없음') : L('受取期限', 'Claim by', '수령 기한') + ' ' + date(g.expiresAt, true)}</span>
      </div>
    </section>`
        : `<div class="gift-empty" role="status">${mail}<h3>${history ? L('履歴はまだありません', 'No history yet', '아직 내역이 없습니다') : L('届けものはありません', 'No new gifts', '새 선물이 없습니다')}</h3><p>${history ? L('受け取ったプレゼントはこちらに表示されます。', 'Received gifts appear here.', '받은 선물이 여기에 표시됩니다.') : L('次の届けものをお待ちください。', 'Your next delivery will appear here.', '다음 선물을 기다려 주세요.')}</p></div>`;
    if (home) {
      dialog.innerHTML = `<div class="orbit orbit-mail ${g ? 'has-letter' : ''}">
        <div class="orbit-head"><h2 id="giftInboxTitle">${title()}<small>MAIL</small></h2>
        <div class="orbit-tabs"><button data-tab="pending" aria-pressed="${!history}">${L('受信箱', 'Inbox', '받은 편지함')} ${data?.pendingCount ?? ''}</button>
        <button data-tab="history" aria-pressed="${history}">${L('履歴', 'History', '내역')}</button>
        <button data-reload aria-label="${L('再読み込み', 'Refresh', '새로고침')}" ${busy ? 'disabled' : ''}>${glyph('swap')}</button></div></div>
        <div class="orbit-content">${content}</div>
        <div class="orbit-foot">${unclaimed ? '<b>' + L('未受取の合計', 'Unclaimed total', '미수령 합계') + '</b>' + wallet(unclaimed.pendingAmount, 'blue') : ''}${orbitRange}
        ${unclaimed ? orbitFoot(L('一括受取', 'Claim all', '모두 수령'), unclaimed.pendingCount, busy) : ''}</div>
        ${data && (error || message) ? '<div role="status" class="orbit-status">' + esc(error || message) + '</div>' : ''}</div>`;
      mountOrbit(
        dialog,
        items.some((item) => item.id === detail?.dataset.id) ? listTop : 0,
        first
          ? 'open'
          : switched || (!detail && g)
            ? 'tab'
            : detail?.dataset.id !== selected
              ? 'read'
              : 'update',
      );
    } else
      dialog.innerHTML = `<header class="gift-heading">
    <h2 id="giftInboxTitle">${crest('mail')}${title()}</h2>
    <div class="gift-tabs" role="group" aria-label="${title()}">
      <button data-tab="pending" aria-pressed="${!history}">${L('未受取', 'Unclaimed', '미수령')} <span>${data?.pendingCount ?? '—'}</span></button>
      <button data-tab="history" aria-pressed="${history}">${L('履歴', 'History', '내역')}</button>
    </div>
    <button type="button" class="lds-icon-button" data-reload aria-label="${L('再読み込み', 'Refresh', '새로고침')}" ${busy ? 'disabled' : ''}>${actionIcon('refresh')}</button>
    <button type="button" class="lds-icon-button" data-close aria-label="${L('閉じる', 'Close', '닫기')}">${actionIcon('close')}</button>
   </header>
   <div class="gift-content ${g ? '' : 'gift-no-items'}">${content}</div>
   <footer class="gift-footer">
     ${unclaimed ? `<div>${L('未受取の合計', 'Unclaimed total', '미수령 합계')}${wallet(unclaimed.pendingAmount, 'blue')}</div>` : ''}
     <p role="status" aria-live="polite" class="gift-feedback ${data && error ? 'gift-error' : ''}">${esc(data ? error || message : '')}</p>
     ${unclaimed ? `<button class="lds-button" data-variant="primary" aria-busy="${busy}" data-all ${busy ? 'disabled' : ''}>${L('一括で受け取る', 'Receive all', '모두 받기')}${icon('arrow')}</button>` : ''}
   </footer>`;
    const newList = dialog.querySelector<HTMLElement>('.gift-list');
    if (newList && items.some((item) => item.id === detail?.dataset.id)) {
      newList.scrollTop = listTop;
    }
    const newText = dialog.querySelector<HTMLElement>('.gift-text,.orbit-text');
    if (newText) newText.scrollTop = detailTop;
    const dismiss = dialog.querySelector<HTMLButtonElement>('[data-close]')!;
    if (!home) dismiss.onclick = close;
    dialog.querySelector<HTMLButtonElement>('[data-reload]')!.onclick = () => void load();
    dialog.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(
      (b) =>
        (b.onclick = () => {
          history = b.dataset.tab === 'history';
          message = '';
          paintDialog();
          dialog?.querySelector<HTMLButtonElement>(`[data-tab="${b.dataset.tab}"]`)?.focus();
        }),
    );
    dialog.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach(
      (b) =>
        (b.onclick = () => {
          void select(b.dataset.letter!);
          dialog?.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach((x) => {
            if (x.dataset.letter === selected) x.focus();
          });
        }),
    );
    dialog
      .querySelector<HTMLButtonElement>('[data-claim]')
      ?.addEventListener('click', () => void claim(false));
    dialog.querySelector<HTMLButtonElement>('[data-all]')?.addEventListener('click', () => void claim(true));
    if (focusKey)
      dialog.querySelectorAll<HTMLButtonElement>('[data-letter]').forEach((x) => {
        if (x.dataset.letter === focusKey) x.focus();
      });
    else if (focusTab) dialog.querySelector<HTMLButtonElement>(`[data-tab="${focusTab}"]`)?.focus();
  };
  embedded.set(button, (box, signal) => {
    if (dead || guest || signal.aborted) return;
    history = false;
    message = '';
    dialog = box;
    box.setAttribute('aria-labelledby', 'giftInboxTitle');
    signal.addEventListener(
      'abort',
      () => {
        releaseOrbit(box);
        if (dialog === box) dialog = null;
      },
      { once: true },
    );
    paintDialog();
    void load();
  });
  button.onclick = () => {
    if (guest) {
      app.login();
      return;
    }
    if (dialog) return;
    history = false;
    message = '';
    dialog = document.createElement('dialog');
    dialog.className = 'gift-inbox';
    dialog.setAttribute('aria-labelledby', 'giftInboxTitle');
    document.body.append(dialog);
    paintDialog();
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('[data-close]')?.focus();
    dialog.oncancel = (e) => {
      e.preventDefault();
      close();
    };
    dialog.onclick = (e) => {
      if (e.target === dialog) {
        const r = dialog!.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
      }
    };
    void load();
  };
  const refresh = () => {
    if (!document.hidden) void load();
  };
  window.addEventListener('focus', refresh);
  document.addEventListener('lore:gifts', refresh);
  const timer = window.setInterval(refresh, 60000);
  paintButton();
  void load();
  return () => {
    embedded.delete(button);
    dead = true;
    controller?.abort();
    clearInterval(timer);
    clearTimeout(resetTimer);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('lore:gifts', refresh);
    dialog?.close();
    dialog?.remove();
    dialog = null;
    button.onclick = null;
  };
}
