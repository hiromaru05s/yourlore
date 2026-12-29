import { loungeText as L } from '../loungeText';
import { sigil } from './sigil';
import './lockedNotice.css';

type LockedItem = 'story' | 'league' | 'pass' | 'orange';
const duration = 1500;
let region: HTMLOutputElement | undefined;
let timer: number | undefined;

export function clearLockedNotice() {
  clearTimeout(timer);
  region?.replaceChildren();
}

// Render above the persistent HOME frame, without opening a dialog or taking focus.
export function showLockedNotice(item: LockedItem) {
  const text = {
    story: L('ストーリーは準備中です', 'Story is coming soon', '스토리는 준비 중입니다'),
    league: L('リーグ戦は準備中です', 'League is coming soon', '리그전은 준비 중입니다'),
    pass: L('パスは準備中です', 'Pass is coming soon', '패스는 준비 중입니다'),
    orange: L('オレンジシャードの販売は準備中です', 'Orange Shards are not yet for sale', '오렌지 샤드 판매를 준비 중입니다'),
  }[item];
  if (!region?.isConnected) {
    region = document.createElement('output');
    region.className = 'locked-notice';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-atomic', 'true');
    region.style.setProperty('--notice-time', duration + 'ms');
    document.body.append(region);
  }
  clearLockedNotice();
  const line = document.createElement('span');
  const star = document.createElement('i');
  star.setAttribute('aria-hidden', 'true');
  line.innerHTML = sigil('lock');
  line.prepend(star);
  line.append(text, star.cloneNode());
  region.append(line);
  timer = window.setTimeout(clearLockedNotice, duration);
}
