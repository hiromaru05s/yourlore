// The permanent IDs below are also account receipt IDs. Never reorder a published track.
export const season = "library-01";
export const freeTrack = [
  { blue: 200 },
  { blue: 300 },
  { picture: "HALF_ELF" },
  { orange: 10 },
  { blue: 400 },
  { blue: 500 },
  { picture: "ELF_HAVEN" },
  { orange: 10 },
  { blue: 500 },
  { picture: "ANCIENT_CIV" },
] as const;
export const xpRates = { days: 100, duels: 60, dailies: 40 };
export interface SeasonState {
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
}
export const readyForXP = (q: PassQuest) =>
  !q.claimed && q.progress >= q.target;
export const maxPassXP = freeTrack.length * 100;
export const hasQuestXP = (p: SeasonState) =>
  p.xp < maxPassXP &&
  Object.values(p.quests ?? {}).some((group) => group.items.some(readyForXP));
