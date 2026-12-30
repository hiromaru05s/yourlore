import { preference } from './devicePreferences';
import {onLangChange} from '../i18n';
import {duelUtilityGlyph} from './loungeNavGlyphs';
import {loungeText as L} from './loungeText';

// Use the whole document. Card flights, dialogs and the result screen can
// live outside the board. A lobby and its match share one fullscreen session.
let owned = false;
let entering = false;
let inDuel = false;
let preferWindow = false;

function available() {
  return document.fullscreenEnabled && !!document.documentElement.requestFullscreen;
}

function changed() {
  if (document.fullscreenElement === document.documentElement) return;
  if (owned && inDuel) preferWindow = true; // Esc, including while waiting for a match
  owned = false;
  document.removeEventListener('fullscreenchange', changed);
}

async function enter() {
  if (entering || document.fullscreenElement || !available()) return;
  entering = true;
  try {
    await document.documentElement.requestFullscreen({navigationUI: "hide"});
    if (document.fullscreenElement !== document.documentElement) return;
    owned = true;
    document.addEventListener('fullscreenchange', changed);
    if (!inDuel) leaveDuelFullscreen(); // the player cancelled during the request
  } finally {
    entering = false;
  }
}

export function beginDuelFullscreen() {
  if (inDuel) return;
  inDuel = true;
  // Request before any download or matchmaking wait consumes user activation.
  if (preference('fullscreen') === 'on' && !preferWindow && navigator.userActivation?.isActive) void enter().catch(() => {});
}

export function leaveDuelFullscreen() {
  inDuel = false;
  if (owned && document.fullscreenElement === document.documentElement) {
    void document.exitFullscreen().catch(() => {});
  }
}

export function mountDuelFullscreen(game: HTMLElement) {
  if (!available()) return () => {};
  inDuel = true;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'fullscreenBtn';
  button.className = 'utility-control';
  const render = () => {
    const full = document.fullscreenElement === document.documentElement;
    button.title = full ? L('全画面を解除','Exit fullscreen','전체 화면 종료') : L('全画面でプレイ','Enter fullscreen','전체 화면으로 플레이');
    button.setAttribute('aria-label', button.title);
    const label = full ? L('解除','Exit','해제') : L('全画面','Full','전체 화면');
    button.innerHTML = duelUtilityGlyph(full ? 'restore' : 'fullscreen') + '<span class="fs-label">' + label + '</span>';
  };
  button.onclick = async () => {
    try {
      if (document.fullscreenElement === document.documentElement) {
        await document.exitFullscreen();
        preferWindow = true;
      } else {
        await enter();
        preferWindow = false;
      }
    } catch {
      button.title = L('全画面に切り替えられませんでした','Could not switch fullscreen mode','전체 화면을 전환할 수 없습니다');
      button.setAttribute('aria-label', button.title);
    }
  };
  render();
  game.append(button);
  document.addEventListener('fullscreenchange', render);
  const unsubscribe = onLangChange(render);
  return () => {
    unsubscribe();
    document.removeEventListener('fullscreenchange', render);
    button.remove();
  };
}
