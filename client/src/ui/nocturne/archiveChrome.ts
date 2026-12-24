import type { App } from '../../router';

import './workspace.css';
import './archiveChrome.css';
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
    cards: L('カード', 'Cards', '카드'),
    deck: L('デッキ編集', 'Deck editor', '덱 편집'),
    list: L('カードリスト', 'Card list', '카드 목록'),
    solo: L('ストーリー', 'Story', '스토리'),
    collection: L('コレクション', 'Collection', '컬렉션'),
    prepare: L('対戦準備', 'Prepare', '대전 준비'),
  };
  header.innerHTML = `<button aria-label="${L('戻る', 'Back', '돌아가기')}"  data-exit>${sigil('back')}</button><strong>${esc(label[id])}</strong><button data-jump aria-label="カード">${sigil('collection')}<span>${id === 'list' ? label.deck : label.list}</span></button><button data-settings aria-label="${L('設定', 'Settings', '설정')}" >${sigil('settings')}</button><button data-startpage aria-label="${L('ホーム', 'Home', '홈')}" >${sigil('home')}</button>`;
  header.querySelector<HTMLElement>('[data-exit]')!.onclick = () => {
    if (shell.querySelector('.deck-screen')) shell.querySelector<HTMLElement>('#libraryBack')?.click();
    else if (id === 'list' || id === 'deck') client.cardHub();
    else client.home();
  };
  header.querySelector<HTMLElement>('[data-startpage]')!.onclick = () => client.home();
  header.querySelector<HTMLElement>('[data-jump]')!.onclick = () =>
    id === 'list' ? client.deck() : client.cards();
  header
    .querySelector<HTMLElement>('[data-jump]')!
    .setAttribute('aria-label', id === 'list' ? label.deck : label.list);
  header.querySelector<HTMLElement>('[data-settings]')!.onclick = () => client.settings();
  shell.append(header);
  const dock = document.createElement('nav');
  dock.className = 'archive-dock';
  for (const [k, icon] of [
    ['home', 'home'],
    ['cards', 'collection'],
    ['shop', 'store'],
    ['leaderboard', 'cup'],
  ]) {
    const target = shell.querySelector<HTMLButtonElement>('[data-nav="' + k + '"]');
    if (!target) continue;
    const button = document.createElement('button');
    if (target.ariaCurrent) button.ariaCurrent = target.ariaCurrent;
    button.innerHTML = sigil(icon) + '<span>' + esc(target.textContent!.trim()) + '</span>';
    button.onclick = () => target.click();
    dock.append(button);
  }
  shell.append(dock);
  if (id === 'cards') mountCardChoices(shell, client);
}
