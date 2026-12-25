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
  mail: boolean;
  friends: { id: string; name: string; icon: string; state: number }[];
};
export type LiveFrame = HTMLIFrameElement & {
  loreHome?: {
    data: LiveHUD;
    mountSound: (header: HTMLElement) => void;
    remove: (id: string) => Promise<void>;
    act: (key: string) => boolean;
    firstPaint: Promise<void>;
    ready: () => void;
    update?: (data: LiveHUD) => void;
  };
};
