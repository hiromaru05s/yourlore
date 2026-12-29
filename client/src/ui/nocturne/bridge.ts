import type { Ore } from './riftOre';
export type MenuTab = 'home' | 'cards' | 'shop' | 'rank' | 'other';
export type LiveHUD = {
  account: string;
  language: 'ja' | 'en' | 'ko';
  name: string;
  avatar: string;
  level: number;
  progress: number;
  blue: number;
  orange: number;
  pending: number;
  rank?: { tier: string; mmr: number };
  quests: boolean;
  pass: boolean;
  achievements: boolean;
  mail: boolean;
  friends: { id: string; name: string; icon: string; state: number }[];
};
// Pass the fracture geometry once across the same-origin HOME frame.
export type RiftLaunch = (
  mesh: import('./riftFracture').Fracture,
  sky: HTMLCanvasElement,
  grains: Readonly<import('./skyParticles').ManaCloud>,
  skyTime: number,
) => ((progress: number) => void) | undefined;
export type LiveFrame = HTMLIFrameElement & {
  loreHome?: {
    data: LiveHUD;
    tab: MenuTab;
    launchRift?: RiftLaunch;
    claimOre?: () => Ore | undefined;
    select?: (tab: MenuTab) => void;
    resize: (top: number, bottom: number) => void;
    mountSound: (header: HTMLElement) => void;
    remove: (id: string) => Promise<void>;
    act: (key: string) => boolean;
    panel: (kind: 'quests'|'pass'|'achievements'|'mail', box: HTMLDialogElement, signal:AbortSignal) => void;
    sound: (id:'draw'|'coin', rate:number) => void;
    firstPaint: Promise<void>;
    ready: () => void;
    update?: (data: LiveHUD) => void;
  };
};
