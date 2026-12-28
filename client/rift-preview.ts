import { setLang } from './src/i18n';
import { api } from './src/net/api';
import { api as mail, addBlue } from './rift-preview-mail';
import { mountHomeSound } from './src/ui/homeSound';
import { bindHomeFeedback } from './src/ui/homeFeedback';
import { mountGiftInbox, openHomeInbox } from './src/ui/giftInbox';
import { initSound, warmSounds, sfx } from './src/ui/sound';
import { mountFolio } from './src/ui/nocturne/flash/folio';
import type { LiveFrame } from './src/ui/nocturne/bridge';
setLang('ja', false);
initSound();
void warmSounds(['home-confirm', 'draw', 'home-hover', 'coin']);
const data = {
  name: 'シーカー',
  account: 'local-preview',
  level: 21,
  progress: 220,
  language: 'ja' as const,
  avatar: '/art/seekers/daylight-v1/portrait.webp',
  blue: 18240,
  orange: 500,
  pending: 0,
  rank: { tier: 'gold', mmr: 1560 },
  mail: true,
  quests: true,
  achievements: true,
  pass: true,
  friends: [],
};
const user = { id: data.account, credits: data.blue };
const target = document.createElement('button');
const app = { user, collection: () => {}, seasonPass: () => {} } as any;
const rewards = [
  ['shield', 20, 20],
  ['heal', 40, 26],
  ['draw', 10, 7],
].map(([kind, target, progress], slot) => ({
  day: 'local',
  revision: 0,
  quest: { kind, target, reward: 500 },
  progress,
  slot,
  rerollsLeft: 3,
  claimed: false,
}));
const goals = ['character', 'emote', 'background', 'effect', 'starter', 'character'].map((category, i) => ({
  id: String(i),
  category,
  kind: 'unique',
  target: [3, 6, 6, 5, 31, 4][i],
  current: [3, 6, 4, 3, 26, 3][i],
  earned: i < 2,
  claimed: false,
}));
const group = () => ({
  items: ['days', 'duels', 'dailies'].map((kind, i) => ({
    kind,
    progress: 1,
    target: i + 1,
    xp: 100,
    claimed: false,
  })),
  paidItems: [],
});
const pass = {
  taken: [0, 2, 4],
  xp: 1360,
  quests: { daily: group(), weekly: group() },
  credits: 18240,
  premium: false,
};
const progress = () => ({ dailies: rewards, credits: user.credits });
const collection = () => ({ archive: { goals }, credits: user.credits });
Object.assign(api, mail, {
  progression: progress,
  collection,
  seasonPass: () => pass,
  claimDaily: (_: string, r: number, i: number) => {
    rewards[i].claimed = true;
    user.credits = addBlue(500);
    return progress();
  },
  rerollDaily: (_: string, r: number, i: number) => {
    rewards[i].quest.kind = 'damage';
    rewards[i].progress = 0;
    rewards.forEach((t) => t.rerollsLeft--);
    return progress();
  },
  claimAchievement: (_: string, id: string) => {
    for (const g of goals)
      if ((id === 'all' || g.id === id) && g.earned && !g.claimed) {
        g.claimed = true;
        user.credits = addBlue(100);
      }
    return collection();
  },
  claimSeason: (_: string, id: any) => {
    pass.taken.push(...(id === 'all' ? Array.from({ length: Math.floor(pass.xp / 100) }, (_, i) => i) : [id]));
    return pass;
  },
  claimPassXP: (_: string, key: 'daily' | 'weekly', start: string, kind: string) => {
    for (const t of pass.quests[key].items)
      if ((kind === 'all' || kind === t.kind) && !t.claimed && t.progress >= t.target) {
        t.claimed = true;
        pass.xp += 100;
      }
    return pass;
  },
});
mountGiftInbox(app, target);
document.body.dataset.split = '1';
if (new URLSearchParams(location.search).has('slow')) document.body.dataset.slow = 'true';
const host: NonNullable<LiveFrame['loreHome']> = {
  data,
  tab: 'home',
  act: () => true,
  remove: async () => {},
  resize() {},
  firstPaint: Promise.resolve(),
  mountSound(el) {
    mountHomeSound(el);
    bindHomeFeedback(el.ownerDocument);
  },
  ready() {},
  sound(id, rate) {
    sfx(id, { gain: id === 'coin' ? 0.42 : 0.2, rate });
  },
  panel(kind, box, signal) {
    if (kind === 'mail') openHomeInbox(target, box, signal);
    else mountFolio(app, kind, box, signal, () => {});
  },
};
document.addEventListener('lore:user', () => {
  data.blue = user.credits;
  host.update?.(data);
});
import { claimOre } from './src/ui/nocturne/riftOre';
import { loadingScreen } from './src/ui/loadingScreen';
import { screenMotion } from './src/ui/loadingMotion';
import { homeOpening } from './src/ui/nocturne/opening';
const params = new URLSearchParams(location.search);
const ore = params.get('ore');
host.claimOre =
  ore === 'star'
    ? () => 'RIFT_MATTER'
    : ore === 'metal'
      ? () => 'RIFT_METALIGHT'
      : ore === 'none'
        ? () => undefined
        : claimOre;
const frame = document.getElementById('nocturne-home') as LiveFrame;
const cover = loadingScreen('screen-loader is-home-loader', '世界線を観測しています', true).element;
cover.id = 'startup';
document.body.append(cover);
const abort = new AbortController();
const motion = screenMotion(cover);
const launch = homeOpening(cover, abort.signal);
const until = performance.now() + (params.has('slow') ? 3900 : 1350);
frame.inert = true;
host.ready = async () => {
  const img = frame.contentDocument?.querySelector<HTMLImageElement>('.sky-library img');
  await Promise.all([
    img?.decode().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, until - performance.now())),
  ]);
  await motion.finish(abort.signal, () => {}, launch);
  cover.remove();
  frame.inert = false;
};
frame.loreHome = host;
frame.src = '/home-hud.html';
