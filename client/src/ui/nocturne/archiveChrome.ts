import type { App } from '../../router';

import './workspace.css';
import './archiveChrome.css';
import './menus.css';
import './market.css';
import './sheets.css';
import { t } from '../../i18n';
import { mountCardChoices } from './hub';
import { sigil, esc } from '../../ui/nocturne';
import { loungeText as L } from '../../ui/loungeText';
// Keep all client menu actions bound to their original handlers.
export function addChrome(id: string, client: App) {
  const shell = client.root.querySelector('.lounge-shell');
  if (!shell || shell.querySelector('.archive-bar')) return;
  const header = document.createElement('header');
  header.className = 'archive-bar';
  const label: Record<string, string> = {
    leaderboard: t('home.nav.ranking'),
    friends: t('friends.title'),
    profile: t('profile.title'),
    lobby: L('マッチング', 'Matchmaking', '매칭'),
    shop: t('shop.title'),
    cards: L('カード', 'Cards', '카드'),
    deck: L('デッキ編集', 'Deck editor', '덱 편집'),
    list: L('カードリスト', 'Card list', '카드 목록'),
    solo: L('ストーリー', 'Story', '스토리'),
    collection: L('コレクション', 'Collection', '컬렉션'),
    prepare: L('対戦準備', 'Prepare', '대전 준비'),
  };
  const jumpLabel = id === 'list' ? label.deck : label.list;
  const jump = ['cards', 'deck', 'list', 'collection'].includes(id)
    ? `<button data-jump aria-label="${esc(jumpLabel)}">${sigil('collection')}<span>${esc(jumpLabel)}</span></button>`
    : '';
  header.innerHTML = `<button aria-label="${L('戻る', 'Back', '돌아가기')}"  data-exit>${sigil('back')}</button><strong>${esc(label[id])}</strong>${jump}<button data-settings aria-label="${L('設定', 'Settings', '설정')}" >${sigil('settings')}</button><button data-startpage aria-label="${L('ホーム', 'Home', '홈')}" >${sigil('home')}</button>`;
  header.querySelector<HTMLElement>('[data-exit]')!.onclick = () => {
    if (shell.querySelector('.deck-screen')) shell.querySelector<HTMLElement>('#libraryBack')?.click();
    else if (id === 'list' || id === 'deck') client.cardHub();
    else client.home();
  };
  header.querySelector<HTMLElement>('[data-startpage]')!.onclick = () => client.home();
  const swap = header.querySelector<HTMLElement>('[data-jump]');
  if (swap) swap.onclick = () => (id === 'list' ? client.deck() : client.cards());
  header.querySelector<HTMLElement>('[data-settings]')!.onclick = () => client.settings();
  shell.append(header);
  const selected = shell.querySelector<HTMLElement>('[data-nav][aria-current]')?.dataset.nav;
  addDock(shell, client, selected);
  if (id === 'cards' && !shell.querySelector('[data-folio]')) mountCardChoices(shell, client);
}

// The market owns its header, purchase panel and wallet, and is mounted outside the lounge.
export function addMarketDock(root: Element, client: App) {
  addDock(root, client, 'shop');
}

function addDock(root: Element, client: App, current?: string) {
  const dock = document.createElement('nav');
  dock.className = 'archive-dock';
  dock.setAttribute('aria-label', t('home.navigation'));
  for (const [key, icon, name, go] of [
    ['home', 'home', t('home.title'), () => client.home()],
    ['cards', 'collection', t('home.nav.cards'), () => client.cardHub()],
    ['shop', 'store', t('shop.title'), () => client.shop()],
    ['leaderboard', 'cup', t('home.nav.ranking'), () => client.leaderboard()],
  ] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    if (key === current) button.ariaCurrent = 'page';
    button.innerHTML = sigil(icon) + '<span>' + esc(name) + '</span>';
    button.onclick = go;
    dock.append(button);
  }
  root.append(dock);
}
