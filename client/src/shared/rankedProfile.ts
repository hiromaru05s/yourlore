/** Ranked-only, lifetime telemetry. Rates are fractions; missing data is null/empty. */
export interface PurchaseCard { id:string; games:number; rate:number }
export interface PurchaseStats { sampleGames:number; cards:PurchaseCard[] }
export interface RankedProfile {
  games:number; wins:number; losses:number; draws:number; winRate:number|null;
  recentDecks:{matchId:string;at:number;cards:string[]|null}[];
  purchases:PurchaseStats;
}

/** Owner only. Each card contributes at most once per recorded ranked game. */
export interface RankedCardStats {
  samples:number;
  cards:{id:string; games:number; wins:number}[];
}
export interface RankedAnalysis {
  purchases:RankedCardStats;
  starters:RankedCardStats;
}
