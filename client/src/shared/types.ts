// =====================================================// LORE — shared game types (no DOM, no platform deps).
// Imported by both the client UI and the authoritative server.
// =====================================================
import type {ProfileBackground} from './profileAppearance';
export type CardType = "mon" | "spell" | "quest" | "trap" | "starter";
export type Side = 0 | 1;

export interface CardDef {
  id: string;
  t: CardType;
  cost: number;
  name: string;
  text: string;
  atk?: number;
  def?: number;
  onSummon?: string; // monster summon effect key
  aura?: string; // persistent passive
  condAtk?: string; // conditional attack bonus
  act?: string; // spell action key
  react?: string; // trap reaction key
  star?: string; // starter kind: trash | chest | mana
  val?: number; // generic effect magnitude (also enchant duration)
  val2?: number; // secondary magnitude (e.g. heal+draw, atk+def buff, enchant amount)
  play?: number; // play/cast cost (defaults to `cost`); buy cost stays `cost`
  maxUsesPerGame?: number; // same-name committed casts per player, including negated casts
  maxUsesPerTurn?: number; // same-name casts across all copies, including generated copies and negated casts
  quick?: boolean; // spell: resolve once on purchase, then permanently leave the game
  quest?: { event: QuestEvent; target: number };
  ench?: string; // persistent field-enchantment key (spell stays on field)
  tribe?: string; // tribe key (고독/고귀/포식/귀족) for synergy monsters
  turnFx?: string; // per-turn effect while on field (fires on owner's turn start or end)
  attackFx?: string; // effect that fires whenever this monster attacks
  mult?: number; // attacks allowed per turn (default 1)
  directOnly?: boolean; // can ONLY attack the opponent player directly (never monsters) — 암살자
  summonReq?: string; // summon precondition key (checked before summoning) — 암살자 상급/특급
  cap?: number; // nullspell trap: only counters spells with play cost <= cap (undefined = any)
  lockSpell?: boolean; // nullspell trap: caster also cannot cast spells for the rest of this turn
  hatchTurns?: number; // 알(egg): hatch counter — decrements on EVERY turn start (both players)
  hatchDur?: number; // 알(egg): durability — enemy monster attacks consume 1; 0 = egg destroyed
  hatchInto?: string[]; // 알(egg): card ids the egg can hatch into (random pick)
  evolveTo?: string; // 흡혈귀: card id summoned when the owner casts a 피의 마법 (once per card)
  noShop?: boolean; // Excluded from markets (including generated-only cards); starter eligibility comes from DECK_POOL.
  exileOnDestroy?: boolean; // 영구마법: 파괴/제거 시 묘지 대신 게임에서 제외
  passive?: string[]; // 키워드 패시브 (cards.PASSIVES 키 — 기합/부패/위엄/도발/회피/공허/아우라 …)
  grantPassive?: string; // 마법(buffPerm): 강화 대상 몬스터에게 부여하는 패시브 키워드 (거암의 가호 → 도발)
  nameJa?: string; // Japanese name (falls back to name)
  textJa?: string; // Japanese effect text (falls back to text)
  nameEn?: string; // English name (falls back to name)
  textEn?: string; // English effect text (falls back to text)
}

export type QuestEvent = "healOccurrence" | "ambushAttack" | "attunePlay" | "dice" | "town" | "exile" | "opponentDamage" | "emptyTurn" | "healthGain" | "tribeSummon" | "castleTurn" | "decayKill" | "assassinHit" | "spellPlay";
export interface QuestState {
  card: CardInst;
  progress: number;
  runeProgress?: number;
  startedTurn: number;
  anchorUid?: string;
  townSeen?: string[];
}

export interface Enchant {
  waitingIncubator?: boolean;
  card: CardInst;
  turns: number;
  bornTurn?: number; // 시전 시점의 g.turn — "N턴 경과 후" 류 효과의 기준 (혈귀술 만료 / 고대 문명)
  cnt?: number; // 범용 카운터 — 상회(마켓 카운터) / 양조(와인 카운터)
}

export interface CardInst extends CardDef {
  animated?: boolean;
  uid: string;
}

export interface FieldMon extends CardInst {
  wardenZeroTurn?: number;
  wardenZeroActive?: boolean;
  declaredAttackTurn?: number;
  mercContractKey?: string;
  bounties?: {hunterKey: string; hunterId: string; reward: number}[];
  visibleCurseAttack?: number;
  mutedEffects?: Pick<CardDef,'onSummon'|'turnFx'|'condAtk'|'attackFx'|'aura'|'evolveTo'>;
  escortLocked?: boolean;
  noAttackTurn?: number;
  boundarySuppressed?: boolean;
  realmSuppressed?: boolean;
  riftAtTurnEnd?: number;
  immuneDamageTurn?: number;
  expireOpponentOf?: Side;
  exhausted: boolean;
  tempAtk: number; // temporary atk (cleared end of turn)
  tempAtkExpiry?: { turn: number; amount: number }[]; // cross-side buffs expire on the casting turn
  atkMod: number; // permanent atk change
  defMod: number; // permanent def change
  summonedTurn: number;
  strippedConditionals?: string[];
  chosenBoonTurn?:number;
  attacksUsed?: number; // attacks made this turn (for multi-attack monsters)
  token?: boolean; // conjured by an effect (not a real deck card) — exiled on death, never enters the deck cycle
  hatch?: number; // 알: remaining hatch counter (both players' turns tick it)
  dur?: number; // 알: remaining durability (enemy attacks consume 1 instead of combat)
  evolvedUsed?: boolean; // 흡혈귀: 진화(1회) 사용됨
  trickOffsets?: {attack:number; health:number; wounds:number};
  trickSwapped?: boolean; // 트릭룸: 공/방 반전 적용 중
  dmg?: number; // v24 HP-combat: accumulated damage taken (current HP = effDef - dmg); cleared when the card leaves the field
  gcount?: number; // 누적 카운트 (암살자 길드 / 뱀파이어 집사 흡혈 카운트)
  conditionalPassives?: string[]; // recomputed from live field, never permanent
  passivesG?: string[]; // 게임 중 부여된 패시브 (암기 제작→부패, 각인 비술→위엄)
  guts?: number; // 기합: 남은 기합 토큰 (전투 파괴를 1회 무효화)
  drained?: number; // drainMana 아우라가 실제로 깎은 상대 마나 수정 (사망 시 이만큼만 복원 — 바닥 클램프 비대칭 방지)
  decayCnt?: number; // 부패: 이 몬스터에 쌓인 부패 카운터 (3이면 파괴 + 주인 3뎀)
}

export interface TrapSet {
  card: CardInst;
  /** 다회용/시한 함정의 상태 카운터 — 정보상(남은 사용 횟수) · 심판의 카운트다운(남은 턴) */
  cnt?: number;
}

export interface ExileEntry {
  card: CardInst;
  turns: number;
}

export interface RevealedCard {
  uid: string;
  id: string;
}

export interface PlayerState {
  worldTreePresent?: boolean;
  damageReceived?: {turn:number; total:number; previous:number};
  runePlays?:string[];
  runeGuidanceUses?: number;
  primalCivilizations?: number;
  runeMarket?:boolean;
  freeOrigin?:boolean;
  lastMonsterAttackTurn?: number;
  attuneBonuses?: ('heal1'|'heal2'|'heal3'|'shield'|'dew'|'crystal'|'mana'|'shine'|'spirit'|'hex'|'selfHex')[];
  attunePlaysTurn?: number;
  attuneFlowTurn?: number;
  attuneLockUntil?: number;
  wantedBans?: Record<string,number>;
  heartDue?: number;
  curseSeals?: number;
  hexerDoom?: number;
  hexerAttackCurses?: number;
  crystalFloor?: number;
  marketDiscount?: number;
  strengthAuras?: number;
  demonRealms?: number;
  monsterSilence?: boolean;
  dragonSpellLimitTurn?: number;
  extraHitTurn?: number;
  originOfferTurn?: number;
  /** Server-owned lifetime duel counters; included in rollback snapshots. */
  activity?: Partial<Record<import("./progression").Activity, number>>;
  // Legacy expansion.dominion values may remain in saved states; they no longer change play costs.
  expansion?: { turn: number; extraDraw: number; firePlayed: string[]; fireDiscount: number; dominion: number; directHits?: string[]; directHitTurn?: number; lastDirectHits?: number; lastDirectTurn?: number; reversePlays?: number };

  id: string; // user id (online) or "bot"/"local"
  name: string;
  isBot: boolean;
  hp: number;
  dew?: number; // persistent healing resource; not consumed by turn-start recovery
  shield?: number; // temporary HP, active immediately
  shieldRetainTurn?: number;
  shieldExpiresTurn?: number; // expires after this opponent turn finishes
  shieldOpponentPeak?: number; // peak during the current opponent turn
  previousOpponentShieldPeak?: number; // most recent completed opponent turn

  mana: number;
  /** Successful mana crystals growth events; Ghost settles their delta after each action. */
  maxManaIncreases?: number;
  maxMana: number;
  manaPenalty: number;
  nextPenalty: number;
  deck: CardInst[];
  hand: CardInst[];
  discard: CardInst[];
  exile: ExileEntry[];
  field: FieldMon[];
  traps: TrapSet[];
  supply: (CardInst | null)[]; // compatibility mirror of the shared public offer row
  boughtCount: number;
  taxFlag: boolean;
  enchants: Enchant[]; // active persistent spells (public, on field)
  quests?: QuestState[]; // public active quests; optional for persisted older matches
  spellDiscountTurn?: number; // active Grimoire layers; legacy saves may omit charges
  spellDiscountCharges?: number[]; // each purchased Grimoire discounts the next five hand spells this turn
  tribesFired: string[]; // "<tribe>:<count>" synergy thresholds already used this game
  bonusDrawPerm: number; // permanent extra draw at turn start (귀족 3 synergy)
  bleed: number; // persistent damage taken at the start of each of this player's turns
  uses: Record<string, number>; // per-game count of how many times each card id has been played
  buys: Record<string, number>; // per-game count of how many times each card id has been bought (analytics)
  ambushUsedPreviousOwnTurn?: boolean; // last non-skipped own turn, including negated casts
  usesTurn: Record<string, number>; // per-turn count (reset each turn)
  playsTurn?: number; // total cards played this turn (monsters/spells/traps/starters)
  spellSealTurn?: boolean; // cannot cast spells for the rest of this turn (침묵의 심판)
  trapBlockNext?: boolean; // 협상: 다음 턴 함정 설치 불가 (예약)
  trapBlockTurn?: boolean; // 협상: 이번 턴 함정 설치 불가 (활성)
  freeBuysTurn?: number; // 이번 턴에 0코스트로 구매한 장수 (엘프의 쉼터 무한 구매 방지 — FREE_BUY_MAX)
  wheelUsed?: boolean; // 운명의 수레바퀴: 이번 턴 재굴림 사용됨
  brand?: number; // 낙인: 쌓인 낙인 카운터 — 1개당 매 턴 시작시 주사위 1개를 굴려 그 수만큼 자해
  bastionUses?: number; // 최후의 보루: 이 게임에서 발동한 횟수 (4회째부터 회복 없음)
  bastionDraw?: number; // 최후의 보루: 다음 자기 턴 시작시 추가 드로우 수 (1회성)
  noDirectTurn?: boolean; // 천궁의 폐문: 이번 턴 동안 직접 공격 불가 (공격측에 걸린다)
  noHighAtkTurn?: boolean; // 폐문(v37): 이번 턴 동안 코스트 4 이상 몬스터로 공격 불가 (공격측에 걸린다)
  spellsCastTurn?: number; // 이번 턴에 사용한 마법(t==="spell") 수 — 마나 역류 판정용
  drawPenaltyNext?: number; // 흉조(omen): 다음 턴 시작 드로우에서 차감할 장수 (1회성)
  soloCurse?: boolean; // 고독 4종 시너지: 매 턴 시작시 주사위 5+ 여야만 턴 진행 (걸린 쪽에 표시)
  spellCastCap?: number; // 마족 2/3종 시너지: 자기 턴당 마법 사용 한도 (2 → 0)
  manaCostMult?: number; // 마족 4종 시너지: 소모 마나 배수 (3)
  summonLockUntil?: number; // 고독1(은둔자): g.turn이 이 값 미만인 동안 몬스터 소환 불가
  summonCap?: number; // 고독 2종 시너지(v38): 필드 몬스터가 이 수 이상이면 더 소환할 수 없다
  manaRegain?: { at: number; amt: number }[]; // 마족1: 임시 마나 수정 차감의 복구 예약 (g.turn 기준)
  trapBlockTurns?: number; // 협상(v34): 남은 함정 설치 금지 턴 수 (자신 턴 시작마다 -1)
  lowSummonBanNext?: boolean; // 삼격의 불씨 ⑤⑥: 다음 턴 코스트 3 이하 소환 불가 (예약)
  lowSummonBanTurn?: boolean; // 〃 (활성)
  refreshBlockNext?: boolean; // 마켓 크래시(v34): 다음 턴 제시 갱신 불가 (예약)
  refreshBlockTurn?: boolean; // 〃 (활성)
  supplyShrink: number; // Market Crash: trim to two offers at the next own turn, retaining their identities
  defendHeal: number; // heal this much whenever this player is attacked
  magicTrainTurns?: number; // Quiet turns reserved for immediately before the next own turn.
  magicBankBonusTotal?: number; // Successful bank bonus gains, for action-level presentation.
  manaGainNext: number; // mana crystals to gain at the start of this player's next turn
  skipNext: boolean; // legacy: if true, this player's next turn is skipped
  skipTurnSources?: ("TIMEWARP" | "BLACK_NOVA" | "DOMINION" | "TIME_WRAITH" | null)[]; // FIFO provenance; old saves may omit it
  skipTurns?: number; // queued turn skips; stacks when 시공간 조작 succeeds more than once
  revealedCards?: RevealedCard[]; // cards permanently known to the opponent this game (physical-card UID + card id)
  collection?: string[]; // redacted view only: public card ids the opponent may inspect
  openingDrawReady?: boolean; // second player already received the first three cards at match start
  /** Public presentation only: already-created Cull, released visually at turn end. */
  infinityPresentation?: { sourceUid: string; amount: number }[];
  removed?: CardInst[]; // cards permanently exiled from the game (public zone)
  botTune?: { minBuy?: number; minBuyEarly?: number; chestTurn?: number }; // per-archetype bot buy discipline (see bot.ts BOT_DECKS)
  refreshTokens?: number; // 렐릭 헌터(v36): 제시 마켓 무료 갱신 카운터 — 갱신 시 마나 대신 소모
  supplyHist?: { turn: number; ids: string[] }[]; // 기록자(v36): 최근 제시 마켓 이력 (갱신분 포함)
  visibleIncubatorTrade?: boolean; // Private playability hint in the owner’s redacted view only.
  onceUsed?: string[]; // 게임당 1회 효과의 사용 기록 (시초의 재판관 등)
  buysTurn?: Record<string, number>; // v41b 매점: 이번 턴 카드별 구매 수 (턴 시작마다 리셋)
  destroyedLog?: { id: string; turn: number }[]; // v41b 윤회: 자신의 몬스터가 파괴된 기록 (최근 20건)
}

export interface Pending {
  owner?: Side; // effect choice may belong to the non-active player
  kind: "cardChoice" | "oppMon" | "myMon" | "seek" | "recall" | "purge" | "oppRmz" | "oppBoard" | "reroll" | "giantShop"; // oppRmz: 흑룡 · oppBoard: 신수 · reroll: 수레바퀴 · giantShop: 시초의 거인 교역
  hint: string;
  hintJa: string; // Japanese target hint
  reason: string; // which effect awaits input
  allowCancel: boolean;
  data?: Record<string, unknown>;
}

export interface TribePactDefeat {
  kind: "tribePact"; player: Side; uid: string; turn: number;
}

export interface GameState {
  runeReworkApplied?:boolean;
  runeZonesAudited?: boolean;
  incubatorsReworked?: boolean;
  balance97Applied?: boolean;
  balance98Applied?: boolean;
  balance99Applied?: boolean;
  balance100Applied?: boolean;
  balance101Applied?: boolean;
  cardRework1120Applied?: boolean;
  balance94Applied?: boolean | 2 | 3;
  novemberBalanceApplied?: boolean | 2 | 3; // true in v90, 2 in v91–92, 3 after the v93 adjustments
  incubatorEndTurn?: number;
  golemsReworked?: boolean;
  threeFireNamed?: boolean;
  diplomacyApplied?: boolean;
  truceThroughTurn?: number;
  mindSecret?: {owner:Side; attackerUid:string; targetUid:string};
  mindCombat?: {turn:number; attackerUid:string; attacksBefore:number};
  starterQuestReworkApplied?: boolean;
  fireBrandReworkApplied?: boolean;
  demonRealmReworkApplied?: boolean;
  casinoRallyApplied?: boolean;
  mercReworkApplied?: boolean | 2;
  hexerReworkApplied?: boolean;
  armyAttuneApplied?: boolean;
  heartFirstUid?: string;
  heartUsed?: boolean;
  lastWantedName?: string;
  castleReworkApplied?: boolean;
  questReworkApplied?: boolean;
  medals?: [string|null,string|null];
  duelProfiles?: [import("./duelProfile").DuelProfile|null,import("./duelProfile").DuelProfile|null];
  /** Server-authoritative achievement counters; never sent to the opponent. */
  medalDuel?: import("./medalTracking").MedalDuel;
  botDifficulty?: import("./bot").BotDifficulty;
  /** Only explicitly provisioned NPC challenges may bias market generation. */
  botMarket?: { side: Side; recent: string[] };
  /** Resume a requested turn end after a mandatory attack's optional choices. */
  endingTurn?: { turn: number; force: boolean; hexers?: string[] };
  /** A turn-start Chosen Mage offer waiting for another turn-start choice to finish. */
  chosenMageQueued?: boolean;
  spellDamageTurn?: number;
  spellDamageAmount?: number;
  expansionChoices?: { owner: Side; reason: string; hint: string; data?: Record<string, unknown> }[];

  players: [PlayerState, PlayerState];
  cur: Side;
  turn: number;
  phase: "main" | "over";
  pending: Pending | null;
  over: boolean;
  winner: Side | null;
  defeatCause?: TribePactDefeat;
  market: CardInst[];
  marketStock?: number[]; // v40: 고정 마켓 슬롯별 남은 재고 (없으면 MARKET_STOCK 기본) — 0이 되면 슬롯이 새 카드로 교체
  dmgTally: [number, number];
  rng: number; // mutable PRNG state (mulberry32)
  uidSeq: number;
  mode: "bot" | "online";
  /** Authoritative ladder eligibility for online result presentation. */
  ranked?: boolean;
  trickLeft?: number; // 트릭룸: 남은 턴 수 (매 턴 시작마다 -1, 0이면 반전 해제)
  /** 운명의 수레바퀴: 재굴림용 시전 직전 스냅샷 — redactFor가 양쪽 모두에서 제거(클라 불필요) */
  _wheelSnap?: {
    state: unknown;
    action?: Action;
    resolved?: {state: unknown; events: GameEvent[]};
    idx?: number; // legacy persisted rooms
    outcome?: {pending: Pending | null; over: boolean; phase: GameState["phase"]; winner: Side | null};
  } | null;
  /** server-stamped remaining ms for the current turn (online only); lets a reconnecting
      client resume the turn clock instead of restarting it from full. */
  turnLeftMs?: number;
  /** Clock waits for the active client to finish turn-start playback. */
  turnClockWaiting?: boolean;
  /** Present only for new rooms' first turn. Null startsAt means asset preparation. */
  /** Present only while the opening hands are being decided; true means confirmed. */
  mulligan?: [boolean, boolean];
  mulliganUntil?: number; // server deadline in a redacted snapshot
  opening?: {startsAt:number|null;playableAt:number|null;serverNow:number};
  /** server-stamped full turn length in ms (online only): ranked 65s / casual 90s.
      drives the timer ring's full-scale so it drains correctly regardless of mode. */
  turnTotalMs?: number;
  /** each side's equipped card-back sleeve id (online only), so a client can render the
      OPPONENT's card backs with their chosen sleeve. index = Side. null = default back. */
  sleeves?: [string | null, string | null];
  deckLooks?: [import('./deckLook').DuelLook|null, import('./deckLook').DuelLook|null];
  portraitAvatars?: [string | null, string | null];
  portraitBackgrounds?: [ProfileBackground, ProfileBackground];
  furnitures?: [string | null, string | null];
  effects?: [string | null, string | null];
  frames?: [string | null, string | null];
}

// --- Actions: the only way to mutate a GameState ---
export type Action =
  | { type: "mulligan"; player: Side; uids: string[] }
  | { type: "play"; idx: number; sourceUid?: string; targets?: string[] }
  | { type: "buyMarket"; i: number }
  | { type: "buySupply"; i: number }
  | { type: "refresh" }
  | { type: "attack"; uid: string }
  | { type: "claimDeal"; uid: string; cost: 3 | 5 | 8 }
  | { type: "reorder"; from: number; to: number } // rearrange own field monsters (cosmetic, no rules impact)
  | { type: "chooseTarget"; uid: string | null } // null = cancel
  | { type: "pick"; uid: string | null } // resolve seek / recall (null = cancel)
  | { type: "endTurn" }
  | { type: "surrender"; player: Side };

// --- Events: emitted by reduce(), consumed by the UI for animation/log ---
export type DiceSource = { player: Side } & ({ id: string; status?: never } | { status: "brand" | "solitude"; id?: never });

/** Public result of spending one counter to survive lethal damage. */
export interface GutsSurvival { player: Side; uid: string; before: number; after: number }

/** Resolved origin-rite reaction. No hidden card identity is needed for presentation. */
export interface OriginRiteReaction {
  summonUid: string;
  targetPlayer: Side;
  outcome: 'destroy' | 'brand' | 'blocked';
  target?: {uid: string; kind: 'monster' | 'trap' | 'enchant'; destination?: 'discard' | 'rift'};
  brandBefore?: number;
  brandAfter?: number;
}

export type GameEvent =
  | { type: "wheelResolve"; reroll: boolean; player: Side; uid: string }
  | { type: "voidShot"; player: Side; count: number; target: Side } // Resolved public Rift count; damage remains a separate engine event.
  | { type: "treason"; player: Side; target: Side; sourceUid: string; targets: {uid:string;zone:"monster"|"enchant";destination:"discard"|"rift"}[] }
  | { type: "timewarp"; player: Side; sourceUid: string }
  | { type: "turnSkipped"; player: Side; source?: "TIMEWARP" | "BLACK_NOVA" | "DOMINION" | "TIME_WRAITH"; remaining: number }
  | { type: "voidGrant"; player: Side; uids: string[] } // Newly granted by Dimension Rite; public field UIDs only.
  | { type: "creationGranted"; player: Side; sourceUid: string; handIndex: number } // Public hand position, never the private generated identity or UID.
  | { type: "creationBorn"; player: Side; id: string; uid: string; sourceUid?: string; copy: boolean } // New public instance; never includes hidden deck identities.
  | { type: "infinityStored"; player: Side; sourceUid: string; cardUids: string[] }
  | { type: "infinityRelease"; player: Side; sourceUid: string; amount: number }
  | ({ type: "gutsSurvive" } & GutsSurvival)
  | { type: "statusExtinction"; player: Side; resource: "shield" | "brand" | "dew"; before: number; after: 0 }
  | { type: "statusGrant"; player: Side; resource: "shield" | "brand" | "dew"; before: number; after: number; sourceUid?: string }
  | { type: "tribeSynergy"; player: Side; tribe: string; threshold: number; uids: string[] }
  | { type: "monsterActivate"; player: Side; uid: string }
  | { type: "greedPriceRift"; player: Side; uids: string[] }
  | { type: "cullExile"; player: Side; sourceUid: string; cards: { card: CardInst; from: "discard" | "deck" | "hand" }[] }
  | { type: "enchantActivate"; player: Side; uid: string; id: string; originRite?: OriginRiteReaction }
  | { type: "log"; html: string; htmlJa: string; htmlEn?: string; rejected?: boolean }
  | { type: "turnHeader"; turn: number; name: string; isBot: boolean; player?: Side } // player: whose turn (log tinting)
  | { type: "summon"; player: Side; uid: string; id?: string; source?: string; ritual?: string; rebirth?: { card: CardInst }; hatchFrom?: { uid: string; id: string }; fusionFrom?: { dragon: { uid: string; id: string }; mate: { uid: string; id: string } } } // id: card id (drives the summon ghost when the monster dies in the same batch)
  | { type: "attack"; player: Side; uid: string; targetUid: string | null; targetPlayer?: Side; contactDamage?: number; guts?: GutsSurvival }
  | { type: "counter"; player: Side; uid: string; targetUid: string; targetPlayer: Side; contactDamage: number }
  | { type: "elementalStart"; group:string; player:Side; id:string; uid:string; targets:Array<{player:Side;uid:string|null;amount:number}> }
  | { type: "elementalImpact"; group:string; index:number }
  | { type: "elementalEnd"; group:string }
  | { type: "hit"; uid: string; amount?: number }
  | { type: "reverseDamage"; id: number; from: Side; to: Side; sourceUids: string[] }
  | { type: "damage"; reversed?: true; reverseId?: number; player: Side; amount: number; srcKo?: string; srcJa?: string } // src: what dealt it (death-cause display)
  | { type: "monsterHeal"; player: Side; uid: string; amount: number; hp: number }
  | { type: "heal"; player: Side; amount: number; growthSourceUid?: string; bloodRiteSources?: string[] }
  | { type: "decayCounterGrant"; player: Side; uid: string; before: number; after: number }
  | { type: "destroy"; player: Side; uid: string; id?: string; cause?: "decay" | "fusion" | "massacre" }
  | { type: "manaSpent"; player: Side; before: number; amount: number }
  | { type: "buy"; player: Side; from: "market" | "supply"; i: number; id: string; paidMana?: number }
  | { type: "marketRestock"; i: number; id: string } // v40: 고정 마켓 슬롯 매진 → 새 카드 입고
  | { type: "draw"; player: Side; count: number }
  | { type: "reshuffle"; player: Side; count: number } // public count only; no card order
  | { type: "treasure"; player: Side; kind: string; text: string; textJa: string; isBot: boolean }
  | { type: "dice"; source: DiceSource; player: Side; rolls: number[]; need?: number; success?: boolean; variant?: "casino"; evasion?: { targetUid: string; attackerUid: string }; taunt?: { sourceUid: string; attackerUid: string } } // evasion identifies the public defender, including granted passives and duplicates
  | { type: "curseGenerated"; player: Side; sourceUid: string; sourceId?: string; before: number; after: number }
  | { type: "nova"; player: Side; from: number; to: 1 } // Resolved HP cost and time theft, never spell damage.
  | { type: "playSpell"; player: Side; id: string; dest: "discard" | "field" | "vanish"; riftCount?: number } // spell/starter/enchant played from hand
  | { type: "trapSet"; player: Side } // a face-down trap was set (identity hidden)
  | { type: "trapReveal"; player: Side; id: string } // a trap fired → reveal then discard
  | { type: "win"; winner: Side; cause?: TribePactDefeat }
  | { type: "matchDraw" } // 60-turn limit reached with tied HP — the game ends in a draw
  | { type: "needTarget"; pending: Pending };

export interface ReduceResult {
  state: GameState;
  events: GameEvent[];
}
