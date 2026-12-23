// Reward IDs are permanent within this revision. XP still belongs to season 01.
export const season = "library-01-festival";
export const levelCap = 55;
export type PassItem =
  | "sleeve"
  | "grave"
  | "stand"
  | "lumi"
  | "rare"
  | "field"
  | "background"
  | "festivalLumi";
export type PassReward =
  { blue: number } | { orange: number } | { item: PassItem } | null;

const milestones: Record<number, [PassReward, PassReward]> = {
  5: [{ orange: 100 }, { orange: 300 }],
  10: [{ blue: 500 }, { orange: 500 }],
  15: [{ blue: 1000 }, { orange: 300 }],
  20: [{ item: "sleeve" }, { item: "rare" }],
  25: [{ orange: 100 }, { orange: 300 }],
  30: [{ item: "grave" }, { item: "field" }],
  35: [{ blue: 1000 }, { orange: 300 }],
  40: [{ item: "stand" }, { item: "background" }],
  45: [{ orange: 100 }, { orange: 300 }],
  50: [{ item: "lumi" }, { item: "festivalLumi" }],
};
function track(paid: boolean): PassReward[] {
  return Array.from({ length: levelCap }, (_, i) => {
    const level = i + 1;
    if (level > 50) return { blue: 50 };
    if (milestones[level]) return milestones[level][Number(paid)];
    if (i % 5 === 0 || i % 5 === 2) return { blue: paid ? 100 : 50 };
    return paid ? { orange: 50 } : null;
  });
}
export const freeTrack = track(false);
export const paidTrack = track(true);
export const passRewards = [...freeTrack, ...paidTrack];
export const rewardLevel = (id: number) => (id % levelCap) + 1;
export const xpRates = { days: 100, duels: 60, dailies: 40 };
export interface SeasonState {
  premium: boolean;
  serverNow: number;
  resetsAt: number;
  quests: Record<QuestPeriod, QuestGroup>;
  grantedXP: number;
  xp: number;
  activity: Record<keyof typeof xpRates, number>;
  taken: number[];
  granted: number[];
  credits: number;
  orange: number;
}

export type QuestPeriod = "daily" | "weekly";
export type QuestKind = keyof typeof xpRates;
export interface PassQuest {
  kind: QuestKind;
  target: number;
  xp: number;
  progress: number;
  claimed: boolean;
}
export interface QuestGroup {
  start: string;
  items: PassQuest[];
  paidItems: PassQuest[];
}
export const readyForXP = (q: PassQuest) =>
  !q.claimed && q.progress >= q.target;
export const maxPassXP = levelCap * 100;
export const groupReady = (p: SeasonState, group: QuestGroup) =>
  p.xp < maxPassXP &&
  (group.items.some(readyForXP) ||
    (p.premium && group.paidItems.some(readyForXP)));
export const hasQuestXP = (p: SeasonState) =>
  Object.values(p.quests ?? {}).some((group) => groupReady(p, group));
