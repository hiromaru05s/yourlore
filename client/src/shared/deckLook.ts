import type {DeckPreset} from './cards';
import type {ProfileBackground} from './profileAppearance';

export const deckCharacters=['SEEKER_HOODED','NPC_LUMI','NPC_NOEL','NPC_VERA'] as const;
import {avatarFrames} from './avatarFrames';
export {avatarFrames};
export const fieldIds=['ivory','onyx'] as const;
export interface DeckLook {
  avatarFrame?:typeof avatarFrames[number];
  field?:typeof fieldIds[number];
  stand?:string;
  graveyard?:string;
}

// A match only receives public appearance IDs. Freeze them with the queued
// cards, without exposing other slots, watch lists or the player's inventory.
export interface DuelLook extends DeckLook {
  avatar?:string;
  background?:ProfileBackground;
}
export function duelLook(deck:DeckPreset):DuelLook {
  return {
    avatar:deck.avatar, background:deck.background,
    avatarFrame:deck.avatarFrame, field:deck.field,
    stand:deck.stand ?? deck.furniture, graveyard:deck.graveyard ?? deck.furniture,
  };
}
