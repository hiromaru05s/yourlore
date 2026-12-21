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
  xp: number;
  activity: Record<keyof typeof xpRates, number>;
  taken: number[];
  granted: number[];
  credits: number;
  orange: number;
}
