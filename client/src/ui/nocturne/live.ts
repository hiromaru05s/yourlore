import { showLockedNotice } from './lockedNotice';
import {claimOre} from './riftOre';
// The original authenticated client owns navigation and modal lifetimes.
import { showProfileModal } from '../../screens/profile';
import { openHomeInbox } from '../giftInbox';
import { sfx } from '../sound';
import { bindHomeFeedback } from '../homeFeedback';
import { mountHomeSound } from '../homeSound';
import { loungeText } from '../loungeText';
import { getLang, onLangChange } from '../../i18n';
import { addChrome } from './archiveChrome';
import type { App } from '../../router';
import { api, type FriendEntry, type RankInfo } from '../../net/api';
import { characterAppearance } from '../../ui/characterAppearance';
import type { LiveFrame, LiveHUD, MenuTab } from './bridge';
export function attachHome(app: App) {
  // Keep HOME mounted across menu visits. Reveal it once the hero image is decoded.
  const stage = document.createElement('div');
  stage.id = 'nocturne-stage';
  const frame = document.createElement('iframe') as LiveFrame;
  frame.title = 'LORE HOME';
  frame.id = 'nocturne-home';
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.onclick = () => {
    retry.hidden = true;
    frame.src = '/home-hud.html';
  };
  frame.onload = () => {
    if (frame.loreHome && !frame.loreHome.update) {
      retry.hidden = false;
      frame.loreHome.ready();
    }
  };
  stage.append(frame, retry);
  let account = '',
    contacts: FriendEntry[] = [],
    pending = 0,
    achievements = false,
    rating: RankInfo | null = null,
    timer = 0;
  let closeGuide: (() => void) | undefined;
  let stopSound: (() => void) | undefined;
  let controller: AbortController | undefined;
  let shortcuts: Element | null = null;
  let shellFrame: HTMLIFrameElement | null = null;
  const onHome = () =>
    !!app.user &&
    !app.user.needsUsername &&
    app.root.querySelector('.homeGallery') &&
    document.body.classList.contains('integrated') &&
    shellFrame &&
    !shellFrame.hidden;
  const showingMenu = () => stage.isConnected && !stage.hidden && !app.root.inert;
  const showingHome = () => showingMenu() && onHome();
  function state(): LiveHUD {
    const user = app.user!;
    return {
      account: user.id,
      language: getLang(),
      name: user.display,
      avatar: characterAppearance(user.avatar).icon,
      blue: user.credits,
      orange: user.orange ?? 0,
      pending,
      rank: rating ?? undefined,
      achievements,
      mail: !!document.querySelector('#homeGifts .gift-mail-count'),
      quests: !!document.querySelector('#openQuests[data-claimable]'),
      pass: !!document.querySelector('#homeSeasonPass[data-claimable]'),
      friends: contacts.map((f) => ({
        id: f.id,
        name: f.display,
        icon: characterAppearance(f.avatar).icon,
        state: !f.online ? 2 : f.state === 'menu' || !f.state ? 0 : 1,
      })),
    };
  }
  function act(key: string) {
    if (!showingMenu() || app.user?.id !== account) return true;
    // Only the persistent controls may dispatch from outside HOME.
    if (!onHome() && !['home', 'cards', 'shop', 'rank', 'profile', 'settings', 'system', 'money:0', 'money:1'].includes(key))
      return true;
    const [k, arg] = key.split(':');
    const original = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
    const hud = (selector: string) => shellFrame?.contentDocument?.querySelector<HTMLElement>(selector)?.click();
    switch (k) {
      case 'home':
        if (!onHome()) app.home();
        break;
      case 'play':
        original('#' + ['ranked', 'online', 'solo', 'league', 'collection'][Number(arg)]);
        break;
      case 'quests':
        original('#openQuests');
        break;
      case 'pass':
        original('#homeSeasonPass');
        break;
      case 'achievements':
        app.collection('goals');
        break;
      case 'mail':
        original('#homeGifts');
        break;
      case 'profile':
        app.profile();
        break;
      case 'buddy': {
        const friend = contacts.find((f) => f.id === arg);
        if (friend) void showProfileModal(friend.id);
        break;
      }
      case 'challenge': {
        const friend = contacts.find((f) => f.id === arg);
        if (friend) app.prepareMatch(false, friend);
        break;
      }
      case 'friends':
        app.friends();
        break;
      case 'cards':
        app.cardHub();
        break;
      case 'rank':
        app.leaderboard();
        break;
      case 'shop':
        app.shop();
        break;
      case 'settings':
        hud('[data-action=settings]');
        break;
      case 'money':
        if (app.root.querySelector('#marketRoot')) original('#marketStage > header [data-go=wallet]');
        else if (arg === '0') app.shop();
        else showLockedNotice('orange');
        break;
      case 'system': {
        const owner = account;
        const screen = app.root.firstElementChild;
        void import('./howToPlay').then(({openGuide}) => {
          if (owner === account && screen === app.root.firstElementChild && showingMenu())
            closeGuide = openGuide(app, frame, () => { closeGuide = undefined; });
        }).catch(() => {
          if (owner === account && showingMenu())
            window.alert(loungeText('遊び方を読み込めませんでした。もう一度開いてください。', 'Could not load the guide. Please try again.', '게임 방법을 불러오지 못했습니다. 다시 시도해 주세요.'));
        });
        break;
      }
      default:
        return false;
    }
    return true;
  }
  const refresh = () => {
    if (
      !showingMenu() ||
      app.user?.id !== account ||
      !frame.loreHome ||
      frame.loreHome.data.language !== getLang()
    )
      return;
    const data = state();
    if (JSON.stringify(data) === JSON.stringify(frame.loreHome.data)) return;
    frame.loreHome.data = data;
    frame.loreHome.update?.(data);
  };
  const poll = async () => {
    if (!controller || document.hidden || account === 'local-guest-user') return;
    const { signal } = controller;
    const [social, rank] = await Promise.allSettled([api.friends(signal), api.rankMe(signal)]);
    if (signal.aborted) return;
    if (social.status === 'fulfilled') {
      contacts = social.value.friends.sort((a, b) => Number(b.online) - Number(a.online));
      pending = social.value.incoming.length + social.value.challenges.length;
    }
    if (rank.status === 'fulfilled') rating = rank.value;
    refresh();
  };
  function layout() {
    const market = app.root.querySelector('#marketRoot');
    const shell = app.root.querySelector('.lounge-shell');
    if (shell && document.body.classList.contains('integrated') && !shell.querySelector('.archive-bar')) {
      const sections = [
        ['.card-hub', 'cards'],
        ['.deck-library,.deck-screen', 'deck'],
        ['.cards-screen', 'list'],
        ['.starterArchive[data-page=bag]', 'collection'],
        ['.starterArchive', 'achievements'],
        ['.single-story-page,.single-page', 'solo'],
        ['.ladder', 'leaderboard'],
        ['.friends-screen', 'friends'],
        ['#pbody', 'profile'],
        ['.lobby', 'lobby'],
        ['.shop-gacha-active', 'shop'],
        ['#matchPrep', 'prepare'],
      ];
      const page = sections.find(([selector]) => shell.querySelector(selector));
      if (page) addChrome(page[1], app);
    }
    const row = document.querySelector('.home-shortcuts');
    if (row !== shortcuts) {
      shortcutObserver.disconnect();
      shortcuts = row;
      if (row) shortcutObserver.observe(row, { subtree: true, attributeFilter: ['data-claimable'] });
    }
    const next = document.querySelector<HTMLIFrameElement>('#mode-client');
    if (next !== shellFrame) {
      shellFrame = next;
      if (next)
        observer.observe(next, {
          attributes: true,
          attributeFilter: ['data-clipped', 'hidden'],
        });
    }
    const user = app.user;
    const reset =
      !shellFrame ||
      !user ||
      user.needsUsername ||
      account !== user.id ||
      frame.loreHome?.data.language !== getLang();
    // Paint the real destination underneath the fading cover. Keep the
    // iframe non-interactive until the same gate releases the native root.
    stage.inert = app.root.inert;
    const home = !!onHome();
    const section = shell?.querySelector<HTMLElement>('.archive-bar')?.dataset.section;
    const visible = home || !!market || !!section;
    const tab: MenuTab = home ? 'home'
      : market || section === 'shop' ? 'shop'
      : section === 'leaderboard' ? 'rank'
      : section && ['cards', 'deck', 'list', 'collection'].includes(section) ? 'cards'
      : 'other';
    if (reset || !visible) {
      closeGuide?.();
      closeGuide = undefined;
      stage.hidden = true;
    }
    if (reset || !home) {
      controller?.abort();
      controller = undefined;
      clearInterval(timer);
    }
    if (reset && stage.isConnected) {
      stopSound?.();
      stopSound = undefined;
      stage.remove();
      frame.loreHome = undefined;
      contacts = [];
      pending = 0;
      rating = null;
    }
    if (!shellFrame || !user || user.needsUsername) return;
    if (!stage.isConnected) {
      account = user.id;
      let painted!: () => void;
      const firstPaint = new Promise<void>((resolve) => { painted = resolve; });
      frame.loreHome = {
        firstPaint,
        claimOre,
        data: state(),
        tab,
        resize(top, bottom) {
          document.body.style.setProperty('--hud-top', top + 'px');
          document.body.style.setProperty('--hud-bottom', bottom + 'px');
        },
        // Keep the controls on the same audio engine as the game and settings.
        mountSound(header) {
          stopSound?.();
          const removeControls = mountHomeSound(header);
          const removeFeedback = bindHomeFeedback(header.ownerDocument);
          stopSound = () => { removeFeedback(); removeControls(); };
        },
        act,
        sound(id, rate) {
          if (showingHome()) sfx(id, { gain: id === 'coin' ? .42 : .2, rate });
        },
        panel(kind,box,signal) {
          if (!showingHome() || account!==app.user?.id || signal.aborted) return;
          if (kind==='mail') {
            const button=app.root.querySelector<HTMLButtonElement>('#homeGifts');
            if(button)openHomeInbox(button,box,signal);
            return;
          }
          const owner=account;
          void import('./flash/folio').then(({mountFolio})=>{
            if(!signal.aborted && owner===app.user?.id && showingHome()){
              mountFolio(app,kind,box,signal,ready=>{
                if(owner===account){achievements=ready;refresh();}
              });
            }
          }).catch(()=>{
            if(!signal.aborted)box.textContent=loungeText('読み込めませんでした。もう一度開いてください。','Reopen to retry.','다시 열어 주세요.');
          });
        },
        ready: () => {
          frame.style.visibility = 'visible';
          painted();
        },
        remove: async (id) => {
          if (!showingHome() || account !== app.user?.id || !contacts.some((f) => f.id === id)) throw Error();
          await api.friendRemove(id);
          await poll();
        },
      };
      frame.style.visibility = 'hidden';
      retry.textContent = loungeText('ホームを再読み込み', 'Reload Home', '홈 새로고침');
      retry.hidden = true;
      frame.src = '/home-hud.html';
      document.body.append(stage);
    }
    if (!visible) return;
    stage.toggleAttribute('data-menu', !home);
    stage.hidden = false;
    const hud = frame.loreHome!;
    if (hud.tab !== tab) {
      hud.tab = tab;
      hud.select?.(tab);
    }
    refresh();
    if (home && !controller) {
      controller = new AbortController();
      const { signal } = controller;
      achievements = false;
      if (account !== 'local-guest-user') {
        void api.collection().then(({ archive }) => {
          if (signal.aborted) return;
          achievements = !!archive?.goals.some((goal) => goal.earned && !goal.claimed);
          refresh();
        }).catch(() => { /* The shortcut stays available if the notification fails. */ });
      }
      timer = window.setInterval(poll, 15000);
      void poll();
    }
  }
  const shortcutObserver = new MutationObserver(refresh);
  const observer = new MutationObserver(layout);
  observer.observe(document.body, { attributes: true, attributeFilter: ['class'], childList: true });
  observer.observe(app.root, {
    attributes: true,
    subtree: true,
    attributeFilter: ['inert', 'data-claimable'],
    childList: true,
  });
  // The native client repaints navigation labels on locale changes in place.
  onLangChange(() => {
    app.root.querySelectorAll('.archive-bar').forEach((el) => el.remove());
    queueMicrotask(layout);
  });
  document.addEventListener('lore:user', refresh);
  layout();
}
