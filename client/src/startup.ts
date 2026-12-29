/** Small entry module: recovery stays available even if the application graph fails. */
import { startupLanguage } from './startupLanguage';
import { warmRift } from './ui/nocturne/riftOpening';
import {prepareRift, screenMotion} from './ui/loadingMotion';
import {startupSession} from './startupSession';

const shell = document.getElementById('startup');
if (shell?.querySelector('.rift-pane')) {
  warmRift();
  // Build the glass and sky while the wordmark is holding still. Progress
  // and the Twin Moons dissolve only start once the sky is fully visible.
  const mark = document.querySelector('[data-asucraft] svg');
  if (mark) {
    const elapsed = Number(mark.getAnimations?.()[0]?.currentTime ?? 0);
    setTimeout(() => {
      if (mark.isConnected && !shell.hasAttribute('data-startup-error')) prepareRift(shell);
    }, Math.max(0, 920 - elapsed));
  }
}
const message = document.getElementById('startup-status');
const reload = document.getElementById('startup-reload');
const language = (document.documentElement.lang || navigator.language || 'en').slice(0, 2);
const copy = language === 'ja'
  ? ['世界線を観測しています', '読み込み直す', '接続に時間がかかっています。通信状態を確認し、読み込み直してください。', '起動できませんでした。通信状態を確認し、読み込み直してください。']
  : language === 'ko'
    ? ['세계선을 관측하는 중', '다시 불러오기', '연결이 지연되고 있어요. 연결 상태를 확인하고 다시 불러와 주세요.', '시작하지 못했어요. 연결 상태를 확인하고 다시 불러와 주세요.']
    : ['Observing worldlines', 'Reload', 'Connecting is taking longer than usual. Check your connection and reload.', 'Could not start LORE. Check your connection and reload.'];
if (message) message.textContent = copy[0];
if (reload) reload.textContent = copy[1];
const slow = setTimeout(() => { if (message) message.textContent = copy[2]; }, 12000);
const intro = (window as Window & {asucraftIntro?: Promise<void>}).asucraftIntro;
function begin() {
  if (shell?.isConnected && !shell.hasAttribute('data-startup-error')) screenMotion(shell);
}
void Promise.resolve(intro).then(begin);
// Geography is optional and bounded, and overlaps downloading the application.
void Promise.all([import('./main'), startupLanguage(), startupSession()])
  .then(async ([{ start }, language, session]) => {
    await intro;
    await start(language, session);
    // The menu owns this very same element now. Other routes (admin,
    // reconnect) supply their own UI and do not mount a menu cover.
    if (shell && !shell.classList.contains('screen-loader')) {
      screenMotion(shell).cancel();
      shell.remove();
    }
  })
  .catch(error => {
    console.error('LORE startup failed', error);
    if (message) message.textContent = copy[3];
    shell?.setAttribute('data-startup-error', 'true');
    if (intro) window.dispatchEvent(new Event('lore:startup-error'));
    if (shell) screenMotion(shell).cancel();
  })
  .finally(() => clearTimeout(slow));
