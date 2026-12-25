// The original authenticated client owns navigation and modal lifetimes.
import { bindHomeFeedback } from '../homeFeedback';
import { mountHomeSound } from '../homeSound';
import { loungeText } from '../loungeText';
import { getLang, onLangChange } from '../../i18n';
import { addChrome, addMarketDock } from './archiveChrome';
import type { App } from '../../router';
import { api, type FriendEntry, type RankInfo } from '../../net/api';
import { seekerLevel } from '../../shared/progression';
import { characterAppearance } from '../../ui/characterAppearance';
import type { LiveFrame, LiveHUD } from './bridge';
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
    rating: RankInfo | null = null,
    timer = 0;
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
  const showingHome = () => onHome() && !app.root.inert;
  function state(): LiveHUD {
    const user = app.user!,
      xp = seekerLevel(user.exp);
    return {
      account: user.id,
      language: getLang(),
      name: user.display,
      avatar: characterAppearance(user.avatar).icon,
      level: xp.level,
      progress: xp.max ? 100 : xp.progress,
      blue: user.credits,
      orange: user.orange ?? 0,
      pending,
      rank: rating ?? undefined,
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
    if (!showingHome() || app.user?.id !== account) return true;
    const [k, arg] = key.split(':');
    const original = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
    const hud = (selector: string) => shellFrame?.contentDocument?.querySelector<HTMLElement>(selector)?.click();
    switch (k) {
      case 'play':
        original('#' + ['ranked', 'online', 'solo', 'league', 'collection'][Number(arg)]);
        break;
      case 'quests':
        original('#openQuests');
        break;
      case 'pass':
        original('#homeSeasonPass');
        break;
      case 'mail':
        original('#homeGifts');
        break;
      case 'profile':
        app.profile();
        break;
      case 'buddy': {
        const friend = contacts.find((f) => f.id === arg);
        if (friend) app.profile(friend.id);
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
        if (arg === '0') app.shop();
        else hud('.top-up');
        break;
      case 'system':
        app.single({ tab: 'training' });
        break;
      default:
        return false;
    }
    return true;
  }
  const refresh = () => {
    if (
      !showingHome() ||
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
    if (market && !market.querySelector('.archive-dock')) addMarketDock(market, app);
    const shell = app.root.querySelector('.lounge-shell');
    if (shell && document.body.classList.contains('integrated') && !shell.querySelector('.archive-bar')) {
      const sections = [
        ['.card-hub', 'cards'],
        ['.deck-library,.deck-screen', 'deck'],
        ['.cards-screen', 'list'],
        ['.starterArchive', 'collection'],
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
    const visible = !!onHome();
    if (reset || !visible) {
      controller?.abort();
      controller = undefined;
      clearInterval(timer);
      stage.hidden = true;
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
        data: state(),
        // Keep the controls on the same audio engine as the game and settings.
        mountSound(header) {
          stopSound?.();
          const removeControls = mountHomeSound(header);
          const removeFeedback = bindHomeFeedback(header.ownerDocument);
          stopSound = () => { removeFeedback(); removeControls(); };
        },
        act,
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
    stage.hidden = false;
    refresh();
    if (!controller) {
      controller = new AbortController();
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
    app.root.querySelectorAll('.archive-bar, .archive-dock').forEach((el) => el.remove());
    queueMicrotask(layout);
  });
  document.addEventListener('lore:user', refresh);
  layout();
}
