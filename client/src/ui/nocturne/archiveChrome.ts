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
    achievements: L('アチーブメント', 'Achievements', '업적'),
    collection: L('バッグ', 'Bag', '가방'),
    prepare: L('対戦準備', 'Prepare', '대전 준비'),
  };
  header.dataset.section = id;
  const jumpLabel = id === 'list' ? label.deck : label.list;
  const jump = ['deck', 'list', 'collection'].includes(id)
    ? `<button data-jump aria-label="${esc(jumpLabel)}">${sigil('collection')}<span>${esc(jumpLabel)}</span></button>`
    : '';
  header.innerHTML = `<button aria-label="${L('戻る', 'Back', '돌아가기')}"  data-exit>${sigil('back')}</button><strong>${esc(label[id])}</strong>${jump}`;
  header.querySelector<HTMLElement>('[data-exit]')!.onclick = () => {
    if (shell.querySelector('.deck-screen')) shell.querySelector<HTMLElement>('#libraryBack')?.click();
    else if (id === 'list' || id === 'deck') client.cardHub();
    else client.home();
  };
  const swap = header.querySelector<HTMLElement>('[data-jump]');
  if (swap) swap.onclick = () => (id === 'list' ? client.deck() : client.cards());
  shell.append(header);
  if (id === 'cards' && !shell.querySelector('[data-folio]')) mountCardChoices(shell, client);
}
