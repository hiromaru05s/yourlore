import { crystalRank } from './menuRank';

/** Compact cuts for small duel slots. Results use the articulated full-size artwork. */
export function rankEmblem(tier: string, compact = false): string {
  return crystalRank(tier, compact ? 'duel' : 'motion');
}
