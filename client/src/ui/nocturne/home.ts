import { preference } from '../devicePreferences';
import { view } from './flash/camera';
import { homeSky } from './homeSky';
import '../../styles/fonts.css';
import { control as b, command, shard, sigil as g, notice, star, esc, face } from './index';
import { shortcut, utility } from './homeParts';
import { defs, dock as railPlate, plate, sleeve } from './navPlates';
import { navigationMotion } from './navigationMotion';
import { playerBadge } from './player';
import './homeLight.css';
import './world.css';
import './revision.css';
import './edition.css';
import './arc.css';
import './gallery.css';
import './night.css';
import '../../styles/homeSound.css';
import './player.css';
import './homeTypography.css';
import './homeLayout.css';
import './homeBanner.css';
import './homeDock.css';
import { homePanels } from './flash/controller';
import { friendTools, type Contact } from './friendTools';
import type { LiveFrame, MenuTab } from './bridge';

import './whiteblade.css';
import './flash/whiteFolio.css';

const host = (window.frameElement as LiveFrame | null)?.loreHome;
if (host) mount(host);
else if (window === window.top) location.replace('/');

function mount(client: NonNullable<LiveFrame['loreHome']>) {
  const world = document.querySelector<HTMLElement>('#world')!;
  const dialog = document.querySelector<HTMLDialogElement>('#layer')!;
  const memo = document.querySelector<HTMLOutputElement>('#memo')!;
  const lang = client.data.language;
  document.documentElement.lang = lang;
  const L = (ja: string, en: string, ko: string) => (lang === 'ja' ? ja : lang === 'ko' ? ko : en);
  const modes = [
    [
      L('ランクマッチ', 'Ranked Match', '랭크 매치'),
      'RANKED DUEL',
      'swords',
    ],
    [L('ノーマルマッチ', 'Casual Match', '일반 매치'), 'CASUAL DUEL', 'wing'],
    [L('ストーリー', 'Story', '스토리'), 'STORY', 'story'],
    [L('リーグ戦', 'League', '리그전'), 'LEAGUE', 'cup'],
    [L('バッグ', 'Bag', '가방'), 'BAG', 'bag'],
  ];
  const lockHint = `data-locked aria-description="${L('準備中', 'Coming soon', '준비 중')}"`;
  function modeButton([name, en, glyph]: string[], i: number) {
    const locked = i === 2 || i === 3;
    const label = `<span class="mode-label" data-title="${esc(name)}">${name}<small>${en}</small></span>`;
    const plates = plate('field', 'f' + i) + sleeve + plate('compact-face', 's' + i);
    return b('play:' + i, name, 'mode',
      g(glyph) + label + plates + `<b aria-hidden="true" class="numL">0${i+1}</b>`,
      `aria-pressed="${i === mode}" ${locked ? lockHint : ''}`,
    );
  }
  const friends = L('フレンド', 'Friends', '친구'),
    quests = L('クエスト', 'Quests', '퀘스트'),
    pass = L('パス', 'Pass', '패스');
  const back = L('戻る', 'Back', '돌아가기');
  let mode = 0,
    news = 0,
    timer = 0,
    selected: Contact | undefined;
  let entries: Contact[] = [];
  const hiddenKey = 'lore:home:hidden:' + client.data.account;
  const hidden = new Set<string>();
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(hiddenKey) || '[]');
    if (Array.isArray(ids)) for (const id of ids) if (typeof id === 'string') hidden.add(id);
  } catch {}
  const tools = friendTools((key, f) => {
    if (key === 'profile') client.act('buddy:' + f.id);
    else if (key === 'challenge') client.act('challenge:' + f.id);
    else {
      selected = f;
      const remove = key === 'remove';
      open(
        notice(
          remove
            ? L('フレンドを削除しますか？', 'Remove friend?', '친구를 삭제할까요?')
            : L('この端末で非表示にしますか？', 'Hide on this device?', '이 기기에서 숨길까요?'),
          '<p>' +
            esc(f.name) +
            '</p>' +
            (remove
              ? ''
              : '<p>' +
                L(
                  'この端末のHOMEで非表示になります。対戦申し込みは届きます。',
                  'Hidden on this device’s HOME. Invitations can still arrive.',
                  '이 기기의 홈에서만 숨깁니다. 대전 신청은 계속 받을 수 있습니다.',
                ) +
                '</p>'),
          '<footer class="pair">' +
            command('close', back, 'close', 'ghost', 'autofocus') +
            command(
              remove ? 'remove' : 'hide',
              remove ? L('削除する', 'Remove', '삭제') : L('非表示にする', 'Hide', '숨기기'),
              'check',
              'danger',
            ) +
            '</footer>',
          face(esc(f.icon)),
        ),
      );
    }
  });
  function open(html: string) {
    dialog.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector<HTMLElement>('[autofocus],button')?.focus();
  }
  function flag(text: string) {
    clearTimeout(timer);
    memo.innerHTML = star + esc(text) + star;
    timer = window.setTimeout(() => memo.replaceChildren(), 2400);
  }
  function toggleHidden(id: string, on: boolean) {
    if (on) {
      hidden.add(id);
      tools.forget(id);
    } else hidden.delete(id);
    try {
      localStorage.setItem(hiddenKey, JSON.stringify([...hidden]));
    } catch {
      flag(L('この画面でのみ有効です', 'Only applies to this screen', '이 화면에서만 적용됩니다'));
    }
    dialog.close();
    draw();
  }
  const label = (key: string, name: string, icon: string) =>
    b(key, name, '', '<i class="dock-mark">' + g(icon) + '</i><span>' + name + '</span>' + plate('dock', key));
  const announcements = [
    { action: 'pass', name: L('アチューンの願い', 'Attune’s Wish', '어튠의 소원'), art: '/art/market/attune-wish.webp' },
    { action: 'quests', name: L('本日の挑戦', 'Daily quests', '일일 퀘스트'), art: '/art/lounge/toon-balanced-20261026/library-daylight.webp' },
  ];
  // Keep both prints and all three focus targets mounted across HOME data refreshes.
  const banner = document.createElement('aside');
  banner.className = 'feature2';
  const prints = announcements.map(item => `<img src="${item.art}" alt="">`).join('');
  const dots = announcements.map((item, i) =>
    b('news:' + i, item.name, 'news-dot', '', `aria-pressed="${i === news}"`),
  ).join('');
  banner.innerHTML = b(announcements[news].action, announcements[news].name, 'bill',
    `<span>${prints}</span>`, 'aria-haspopup="dialog"') + `<div>${dots}</div>`;
  const bill = banner.querySelector<HTMLButtonElement>('.bill')!;
  const pages = banner.querySelectorAll<HTMLButtonElement>('.news-dot');
  function rotate(next: number) {
    if (next === news || !announcements[next]) return;
    news = next;
    bill.dataset.a = announcements[next].action;
    bill.setAttribute('aria-label', announcements[next].name);
    bill.dataset.turn = next ? 'forward' : 'back';
    pages.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === news)));
  }
  function rail() {
    const contacts = entries.filter((f) => !hidden.has(f.id));
    const online = contacts.filter((f) => f.state !== 2).length;
    const muted = entries.length - contacts.length;
    return `<aside class="company" data-layout="c">${b('friends', friends, 'company-title', g('friends') + friends + '<b>' + online + '<small>/' + contacts.length + '</small></b>' + g('chev') + (client.data.pending ? '<em></em>' : ''))}
    <div class="friend-stack" aria-label="${friends}">${contacts.map((f) => playerBadge({ ...f, contact: f.id }, 'c')).join('')}</div>
    ${muted ? b('blocks', L('非表示リスト', 'Hidden', '숨김 목록') + ' ' + muted, 'block-list') : ''}</aside>`;
  }
  function track() {
    const list = world.querySelector<HTMLElement>('.friend-stack')!;
    const parent = list.parentElement!,
      h = list.clientHeight,
      extra = list.scrollHeight - h;
    const size = extra > 0 ? Math.max(17, (h * h) / list.scrollHeight) : 0;
    parent.style.setProperty('--rail-size', size + 'px');
    parent.style.setProperty(
      '--rail-position',
      list.offsetTop + ((h - size) * list.scrollTop) / Math.max(1, extra) + 'px',
    );
    list.toggleAttribute('data-more', list.scrollTop < extra - 1);
  }
  const resize = new ResizeObserver(track);
  const scene = document.createElement('div');
  scene.className = 'scene';
  const header = document.createElement('header');
  client.mountSound(header);
  header.insertAdjacentHTML('beforeend', `<div class="right"><div class="wallet"></div>
    <div class="utilities">${utility('system', L('遊び方', 'How to play', '게임 방법'))}${utility('settings', L('設定', 'Settings', '설정'))}</div></div>`);
  // The same controls and focus survive route changes and account refreshes.
  document.body.insertAdjacentHTML('beforeend', defs);
  world.append(scene, header);
  const sky = homeSky(scene, world, client);
  world.insertAdjacentHTML('beforeend', `<nav class="foot" aria-label="${L('ナビゲーション', 'Navigation', '탐색')}">${railPlate}${label('home', L('ホーム', 'Home', '홈'), 'home')}${label('cards', L('カード', 'Cards', '카드'), 'collection')}${label('shop', L('ショップ', 'Shop', '상점'), 'store')}${label('rank', L('ランキング', 'Ranking', '랭킹'), 'cup')}</nav>`);
  world.append(banner);
  const dock = world.querySelector<HTMLElement>('.foot')!;
  const utilities = header.querySelector<HTMLElement>('.utilities')!;
  const panels = homePanels(client);
  const motion = navigationMotion(world);

  // The persistent iframe is clipped over internal pages. Follow the actual
  // label during its entrance, leaving the rest of the page interactive.
  const stage = window.frameElement?.parentElement;
  function fitTip() {
    if (!stage) return;
    for (const [nav, name, edge] of [[dock, 'tip', 'top'], [utilities, 'help', 'bottom']] as const) {
      const tip = client.tab !== 'home' && nav.querySelector<HTMLElement>(
        '#world[data-mouse] button:not([aria-current]):hover span, button:not([aria-current]):focus-visible span',
      );
      const prefix = '--' + name + '-';
      if (!tip) {
        for (const side of ['left', 'right', edge]) stage.style.removeProperty(prefix + side);
        continue;
      }
      const r = tip.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(tip).fontSize);
      stage.style.setProperty(prefix + 'left', Math.max(0, Math.floor(r.left - pad)) + 'px');
      stage.style.setProperty(prefix + 'right', Math.min(innerWidth, Math.ceil(r.right + pad)) + 'px');
      stage.style.setProperty(prefix + edge, (edge === 'top' ? Math.floor(r.top - pad) : Math.ceil(r.bottom + pad)) + 'px');
    }
  }
  for (const event of ['pointerover', 'pointerout', 'focusin', 'focusout', 'transitionend']) {
    for (const nav of [dock, utilities]) nav.addEventListener(event, () => requestAnimationFrame(fitTip));
  }
  function select(tab: MenuTab) {
    if (tab !== 'home') panels.close();
    sky.select(tab === 'home');
    document.documentElement.toggleAttribute('data-menu', tab !== 'home');
    const previous = dock.querySelector<HTMLButtonElement>('[aria-current]');
    for (const item of dock.querySelectorAll<HTMLButtonElement>('button')) {
      if (item.dataset.a === tab) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    }
    const current = dock.querySelector<HTMLButtonElement>('[aria-current]');
    if (previous && current && previous !== current) motion.change(current, previous);
    fitTip();
    if (tab !== 'home') tools.dismiss();
  }
  client.select = select;
  select(client.tab);
  const bounds = new ResizeObserver(() => {
    if (!world.clientHeight) return;
    fitTip();
    client.resize(
      Math.ceil(header.getBoundingClientRect().bottom),
      Math.ceil(innerHeight - dock.getBoundingClientRect().top) + 6,
    );
  });
  for (const el of [world, header, dock]) bounds.observe(el);
  let profileKey = '', balanceKey = '';
  function draw() {
    const data = client.data;
    const active = world.contains(document.activeElement)
      ? (document.activeElement as HTMLElement).dataset
      : undefined;
    const scroll = world.querySelector('.friend-stack')?.scrollTop ?? 0;
    tools.dismiss();
    const ids = new Set(data.friends.map((f) => f.id));
    for (const f of entries) if (!ids.has(f.id)) tools.forget(f.id);
    entries = data.friends.map((f, index) => ({ ...f, index }));
    // Social and reward updates must not replace focused account controls.
    const profile = JSON.stringify([data.name, data.avatar]);
    if (profile !== profileKey) {
      profileKey = profile;
      header.querySelector('.is-me')?.remove();
      header.insertAdjacentHTML('afterbegin', playerBadge({ self: true, name: data.name, icon: data.avatar }, 'c'));
    }
    const balance = data.blue + ':' + data.orange;
    if (balance !== balanceKey) {
      balanceKey = balance;
      header.querySelector('.wallet')!.innerHTML = [data.blue, data.orange].map((n, i) =>
        b('money:' + i, i ? L('オレンジシャード', 'Orange shards', '오렌지 샤드') : L('ブルーシャード', 'Blue shards', '블루 샤드'), 'coin', shard(n, !!i) + '<i>+</i>'),
      ).join('');
    }
    world.querySelectorAll(':scope > :not(.scene, .sky-front, header, .foot, .feature2, #delivery, #cut-in)').forEach((el) => el.remove());
    banner.insertAdjacentHTML(
      'beforebegin',
      `
   <div class="sigils">${shortcut('quests', quests, data.quests)}${shortcut('pass', pass, data.pass)}${shortcut('achievements', L('アチーブメント', 'Achievements', '업적'), data.achievements)}${shortcut('mail', L('メール', 'Mail', '우편'), data.mail)}</div>
   <div class="mode-area"><div class="mode-list">${modes.map(modeButton).join('')}</div></div>
   ${rail()}`,
    );
    const list = world.querySelector<HTMLElement>('.friend-stack')!;
    list.scrollTop = scroll;
    list.onscroll = track;
    resize.disconnect();
    resize.observe(list);
    track();
    tools.syncBadges();
    panels.sync();
    if (active?.a && !dialog.open && !banner.contains(document.activeElement))
      [...world.querySelectorAll('button')]
        .find((el) => (active.contact ? el.dataset.contact === active.contact : el.dataset.a === active.a))
        ?.focus({ preventScroll: true });
  }
  function point(e: Event) {
    const el = (e.target as Element).closest<HTMLElement>('.mode');
    if (!el) return;
    const next = Number(el.dataset.a!.split(':')[1]);
    if (next === mode) {
      if (e instanceof PointerEvent && e.type === 'pointerover' && !el.contains(e.relatedTarget as Node | null))
        view.select?.(next);
      return;
    }
    const previous = world.querySelector<HTMLButtonElement>('.mode[aria-pressed=true]');
    mode = next;
    view.select?.(next);
    world.querySelectorAll('.mode').forEach((x, i) => x.setAttribute('aria-pressed', String(i === mode)));
    if (previous) motion.change(el, previous);
  }
  world.addEventListener('pointerover', (e) => {
    world.toggleAttribute('data-mouse', e.pointerType === 'mouse');
    if (e.pointerType === 'mouse') point(e);
  });
  world.addEventListener('focusin', point);
  document.addEventListener('click', async (e) => {
    const el = (e.target as Element).closest<HTMLButtonElement>('button[data-a]');
    if (!el || el.disabled) return;
    const [key, arg] = el.dataset.a!.split(':');
    if (key === 'play') point(e);
    if (client.tab === 'home' && panels.handle(el)) return;
    switch (key) {
      case 'close':
        dialog.close();
        return;
      case 'buddy': {
        const f = entries.find((f) => f.id === el.dataset.contact);
        if (f) tools.open(f, el);
        return;
      }
      case 'blocks':
        open(
          notice(
            L('非表示リスト', 'Hidden', '숨김 목록'),
            `<div class="muted-list">${entries
              .filter((f) => hidden.has(f.id))
              .map(
                (f) =>
                  `<div>${face(esc(f.icon))}<span>${esc(f.name)}</span>${b('restore:' + f.id, L('解除する', 'Show', '해제'), 'plain')}</div>`,
              )
              .join('')}</div>`,
            command('close', back, 'close', 'ghost'),
          ),
        );
        return;
      case 'restore':
        toggleHidden(arg, false);
        return;
      case 'hide':
        if (selected) toggleHidden(selected.id, true);
        return;
      case 'remove': {
        if (!selected) return;
        const id = selected.id;
        dialog.close();
        try {
          await client.remove(id);
          tools.forget(id);
          flag(L('フレンドを削除しました', 'Friend removed', '친구를 삭제했습니다'));
        } catch {
          flag(L('削除できませんでした', 'Removal failed', '삭제할 수 없습니다'));
        }
        return;
      }
      case 'news':
        rotate(Number(arg));
        break;
      default:
        client.act(el.dataset.a!);
        return;
    }
    world.querySelector<HTMLElement>('[data-a="' + el.dataset.a + '"]')?.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (panels.active() || e.defaultPrevented || e.isComposing || dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'F1') {
      e.preventDefault();
      world.querySelector<HTMLButtonElement>('[data-a=system]')?.click();
      return;
    }
    if (e.target instanceof HTMLInputElement) return;
    if (client.tab !== 'home' && !(e.target as Element).closest('.foot,.utilities,.wallet')) return;
    if (client.tab === 'home' && e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      world.querySelector<HTMLButtonElement>(`[data-a="play:${mode}"]`)?.click();
      return;
    }
    if (!['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    if (banner.contains(e.target as Node) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      rotate(1 - news);
      if (e.target !== bill) pages[news].focus();
      return;
    }
    const group =
      (e.target as Element).closest('.company,.sigils,.foot,.utilities,.wallet') ||
      world.querySelector('.mode-list')!;
    const items = [...group.querySelectorAll('button')];
    const i = items.indexOf(e.target as HTMLButtonElement);
    items[
      ((i < 0 ? mode : i) + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1) + items.length) %
        items.length
    ].focus();
  });
  setInterval(() => {
    if (
      client.tab === 'home' && !document.hidden &&
      world.offsetWidth > 0 &&
      !panels.active() &&
      !dialog.open &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches &&
      preference('banners') === 'on' && !banner.matches(':hover,:focus-within')
    )
      rotate(1 - news);
  }, 7800);
  draw();
  client.update = draw;
  void sky.ready.then(() => client.ready());
}
