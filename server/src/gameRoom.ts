import {starterEditions} from '../../client/src/shared/collection';
import { ARIES_OPPONENTS, type AriesStage } from '../../client/src/shared/ariesStory';
import { restoreReworkedCards } from './reworkedCardSnapshot';
import { reserveNpcDeck } from './botRotation';
import {publicNameEvents} from './publicNames';
import {newMedalDuel} from '../../client/src/shared/medalTracking';
import {duelAppearance,settleMedals} from './medals';
import {duelProfile} from './duelProfile';
import { actionChangesState } from '../../client/src/shared/botActions';
import { experienceStatements, experienceReceipt } from './progression';
import { BOT_FIRST_CLEAR_EXP, ONLINE_WIN_EXP, ONLINE_LOSS_EXP, type ExperienceReceipt } from '../../client/src/shared/progression';
import { botDecide, type BotDifficulty } from '../../client/src/shared/bot';
import { botNpc, pickNpcDeck } from '../../client/src/shared/botNpcs';
import { BOT_REWARDS, type QuestState } from '../../client/src/shared/progression';
import { ensureDailies, settleProgression } from './progression';
// ============================================================
// LORE server — GameRoom Durable Object: the AUTHORITATIVE game.
// Holds the real GameState, validates every action, and pushes
// per-player redacted snapshots so hidden info never leaks.
// Reuses the exact same shared engine the client uses.
//
// Uses the WebSocket HIBERNATION API: the object is evicted from
// memory between messages (turn-based games are idle ~99% of the
// time), so duration (GB-s) billing is ~zero. Everything the room
// needs lives in storage; sockets carry their side/gen as an
// attachment that survives hibernation. Client heartbeat pings are
// answered by setWebSocketAutoResponse WITHOUT waking the object.
// Forfeit grace periods use the Alarms API (in-memory timers would
// not survive hibernation, and pending timers block it).
// ============================================================
import { battleLogEvents, type BattleLogEvent } from '../../client/src/shared/battleLog';
import type { Env } from "./env";
import type { Action, GameEvent, GameState, Side } from "../../client/src/shared/types";
import type { GameClientMsg, GameServerMsg } from "../../client/src/shared/protocol";
import { botOpeningHand, createGame, reduce, actingSide } from "../../client/src/shared/engine";
import { redactFor } from "../../client/src/shared/protocol";
import { BALANCE_VERSION } from "../../client/src/shared/cards";
import { settleRanked, type RankOutcome } from "./rank";
import { recordRankedDecks } from "./rankedDecks";
import { MULLIGAN_MS, DUEL_OPENING_MS, OPENING_PREPARE_MS, OPENING_LEAD_MS, OPENING_VERSION } from "../../client/src/shared/opening";
import {reserveEmote} from './emotes';
import { isClientMessage, resolveTurnTimeout } from "./gameInput";
import { matchBot, matchBotActions, matchBotsEnabled, MATCH_BOT_ACTION_MS } from './matchBots';

interface PlayerRef { look?:import('../../client/src/shared/deckLook').DuelLook; id: string; name: string; sleeve?: string | null; furniture?:string|null; effect?:string|null; frame?:string|null; deck?: string | null; }

/** Everything the room needs — persisted so deploys/evictions/hibernation can't kill a live game. */
interface RoomData {
  publicNamesVersion?: number;
  players: [PlayerRef, PlayerRef];
  game: GameState;
  initEvents: GameEvent[];
  logBatchCount?: number;
  battleLogReady?: [boolean, boolean];
  readied: [boolean, boolean];
  recorded: boolean;
  resultAt?: number;
  rankOutcome?: RankOutcome;
  experienceOutcome?: Record<string, ExperienceReceipt>;
  /** Ranked match — result also updates the seasonal Elo ladder. */
  ranked: boolean;
  daily?: [QuestState | QuestState[] | null, QuestState | QuestState[] | null];
  rewardDecks?: [string[], string[]];
  challengeDifficulty?: BotDifficulty;
  storyStage?: AriesStage;
  /** Connection generation per side — a close from an older gen is a replaced socket, not a disconnect. */
  gen: [number, number];
  /** Pending forfeit deadlines (ms epoch) per side; enforced by alarm(). */
  forfeitAt: [number | null, number | null];
  /** ms epoch when the CURRENT turn began — server-authoritative turn clock, so a
      reconnecting/reopened client resumes with the correct remaining time (not a fresh turn). */
  turnStartAt: number;
  mulliganUntil?: number;
  mulliganCapable?: [boolean, boolean];
  turnReadyCapable?: [boolean, boolean];
  /** Bounded playback wait, persisted across reconnects and hibernation. */
  turnReadyBy?: number | null;
  /** v42: extra ms granted to the CURRENT turn once the end-turn hand-discard choice (pending
      handCap) appears — the player gets +10s to pick; on expiry the engine discards from the right. */
  turnBonusMs: number;
  /** Deadline for BOTH players to join (send "ready"). If it passes with a side still
      absent, the match is VOID (no rank, no W/L) — prevents phantom-match rank loss.
      Cleared to null once both have joined. */
  joinBy: number | null;
  /** RANKED-only pre-game market preview: both players study the fixed market for up to
      PREVIEW_MS before the coin toss. previewDone=true means we're past it (or non-ranked,
      which skips it entirely). previewUntil = auto-start deadline (null until both joined).
      startReady = each side pressed "ready to start early"; both → begin immediately.
      initSent = whether the opening `init` (with initEvents) has gone to each side yet. */
  previewUntil: number | null;
  previewDone: boolean;
  startReady: [boolean, boolean];
  initSent: [boolean, boolean];
  /** ms epoch when the room was provisioned — recorded as matches.created_at so
      the admin dashboard can chart real game duration (ended_at − created_at). */
  startedAt: number;
  opening?: {version?:number;capable:[boolean,boolean];ready:[boolean,boolean];prepareBy:number|null;startsAt:number|null;playableAt?:number};
  bot?: { id: string; side: Side; nextAt: number | null };
}

const TURN_MS_RANKED = 65000; // ranked: tighter clock
const TURN_MS_CASUAL = 90000; // everything else: 90s per turn
const turnMsFor = (ranked: boolean): number => (ranked ? TURN_MS_RANKED : TURN_MS_CASUAL);
/** Reserve time to execute the rest of a long NPC turn. This changes only
 * thinking effort, never the challenge roster, market bias or rewards. */
export function npcThinkingDifficulty(difficulty: BotDifficulty, remainingMs: number): BotDifficulty {
  return (difficulty === 'hard' || difficulty === 'hell') && remainingMs < 45000 ? 'normal' : difficulty;
}
/** Stronger Normal search also needs a bounded finish when the turn is nearly
 * spent. Keep its policy and last completed comparison, reduce only node effort. */
export function npcThinkingNodes(remainingMs: number): number | undefined {
  return remainingMs < 8000 ? 500 : remainingMs < 20000 ? 2000 : undefined;
}
const TURN_READY_MAX_MS = 45000; // stalled clients must not hold the opponent forever
const HAND_CAP_BONUS_MS = 10000; // v42: end-turn hand-discard choice grants +10s
/** Server-side slack past the client's clock before the room force-ends a turn.
 *  Honest clients auto-end themselves at 0 — this only catches stalled/modified
 *  ones, so the opponent can never be frozen indefinitely. */
const TURN_ENFORCE_GRACE_MS = 7000;

/** Attached to each socket; survives hibernation. */
interface Att { side: Side; gen: number; }

const FORFEIT_GRACE_MS = 30000;
const JOIN_GRACE_MS = 45000; // both players must connect within this or the match is voided
const PREVIEW_MS = 15000;    // ranked: fixed-market study window before the coin toss

export class GameRoom {
  private env: Env;
  private state: DurableObjectState;
  private room: RoomData | null = null;
  // ---- flood guards (in-memory: reset on hibernation, which is fine — a flood keeps the DO awake) ----
  /** recent join (WS upgrade) timestamps per side — two tabs of one user evict each
   *  other in an infinite "replaced"→reconnect ping-pong; cap the join rate. */
  private joinTimes: [number[], number[]] = [[], []];
  /** recent message timestamps per socket — a looping client must not burn the DO request budget. */
  private recording: Promise<void> | null = null;
  private provisioning = false;
  private msgTimes = new Map<WebSocket, number[]>();

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  private logWrites: Record<string, BattleLogEvent[]> = {};

  private recordLog(events: GameEvent[]): void {
    if (!this.room) return;
    const logs = battleLogEvents(events);
    for (let i = 0; i < logs.length; i += 64) {
      const seq = this.room.logBatchCount ?? 0;
      this.logWrites[`battle-log:${String(seq).padStart(8, '0')}`] = logs.slice(i, i + 64);
      this.room.logBatchCount = seq + 1;
    }
  }

  private async persist(): Promise<void> {
    if (!this.room) return;
    const writes = this.logWrites;
    this.logWrites = {};
    try {
      // One atomic write keeps the game snapshot and its journal cursor together.
      if (Object.keys(writes).length) await this.state.storage.put({...writes, room:this.room});
      else await this.state.storage.put("room", this.room);
    }
    catch { this.room=null; this.logWrites={}; console.error('room_persistence_failed'); throw new Error('room persistence failed'); }
  }

  private restoring: Promise<RoomData | null> | null = null;
  private async restore(): Promise<RoomData | null> {
    if (this.room) return this.room;
    if (this.restoring) return this.restoring;
    this.restoring = this.loadRoom();
    try { return await this.restoring; } finally { this.restoring = null; }
  }

  private async loadRoom(): Promise<RoomData | null> {
    const r = await this.state.storage.get<Partial<RoomData>>("room");
    if (r?.game && r.players) {
      restoreReworkedCards(r.game);
      if (r.storyStage === 0 && r.players[1].id === 'STORY_SHION') {
        const luca = ARIES_OPPONENTS[0];
        const oldName = r.players[1].name;
        const lang = oldName.includes('시온') ? 'ko' : oldName.includes('Shion') ? 'en' : 'ja';
        for (const player of [r.players[1], r.game.players[1]]) {
          player.id = luca.avatar;
          player.name = luca.name[lang];
        }
        if (r.bot) r.bot.id = luca.avatar;
        if (r.game.portraitAvatars) r.game.portraitAvatars[1] = luca.avatar;
      }
      // Old rooms may contain provider names in both snapshots and public logs.
      // Resolve names and scrub the journal before exposing any restored state.
      if (r.publicNamesVersion !== 1) {
        const replacements = new Map<string,string>();
        for (const [side,player] of r.players.entries()) {
          if (r.bot?.side === side) continue;
          const fresh = await this.env.DB.prepare('SELECT display FROM users WHERE id = ?').bind(player.id).first<{display:string}>();
          const name = fresh?.display ?? 'Seeker';
          for (const old of [player.name, r.game.players[side].name]) if(old && old !== name) replacements.set(old, name);
          player.name = name; r.game.players[side].name = name;
        }
        r.initEvents=publicNameEvents(r.initEvents??[],replacements);
        if(replacements.size && r.logBatchCount) {
          const batches=await this.state.storage.list<BattleLogEvent[]>({prefix:'battle-log:'});
          for(const [key,events] of batches)await this.state.storage.put(key,publicNameEvents(events,replacements));
        }
        r.publicNamesVersion=1;
        await this.state.storage.put('room',r);
      }
      // defaults cover blobs written by the pre-hibernation version
      this.room = {
        publicNamesVersion: r.publicNamesVersion,
        players: r.players as [PlayerRef, PlayerRef],
        game: r.game as GameState,
        initEvents: r.initEvents ?? [],
        logBatchCount: r.logBatchCount ?? 0,
        battleLogReady: r.battleLogReady,
        readied: r.readied ?? [false, false],
        joinBy: r.joinBy ?? null,
        recorded: r.recorded ?? false,
        resultAt: r.resultAt,
        rankOutcome: r.rankOutcome,
        experienceOutcome: r.experienceOutcome,
        ranked: r.ranked ?? false,
        gen: r.gen ?? [0, 0],
        forfeitAt: r.forfeitAt ?? [null, null],
        turnStartAt: r.turnStartAt ?? Date.now(),
        mulliganUntil: r.mulliganUntil,
        mulliganCapable: r.mulliganCapable,
        turnReadyCapable: r.turnReadyCapable,
        turnReadyBy: r.turnReadyBy,
        turnBonusMs: r.turnBonusMs ?? 0,
        previewUntil: r.previewUntil ?? null,
        previewDone: r.previewDone ?? true, // pre-existing rooms are already in-game → no preview
        startReady: r.startReady ?? [false, false],
        initSent: r.initSent ?? [true, true],
        opening: r.opening,
        bot: r.bot,
        daily:r.daily, rewardDecks:r.rewardDecks, challengeDifficulty:r.challengeDifficulty, storyStage:r.storyStage,
        startedAt: r.startedAt ?? Date.now(), // old blobs: degrade to duration≈0 (excluded by admin query)
      };
    }
    return this.room;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/npc-deck") return reserveNpcDeck(this.state.storage, req);
    await this.restore();

    if (url.pathname === '/story-win' && req.method === 'POST') {
      const owner = await req.text();
      const room = this.room;
      const won = room?.storyStage !== undefined && room.players[0].id === owner && room.game.over && room.game.winner === 0 && room.readied.every(Boolean);
      return new Response(null, {status: won ? 204 : 403});
    }
    // provisioning call from the matchmaker
    if (url.pathname === "/setup") {
      if (req.method !== "POST") return new Response("method not allowed", { status: 405 });
      if (this.provisioning) return new Response("room provisioning; retry", { status: 503 });
      if (this.room) return new Response("already provisioned", { status: 409 });
      const body = (await req.json()) as { players: [PlayerRef, PlayerRef]; seed: number; ranked?: boolean; botId?: string; challengeDifficulty?: BotDifficulty; challengeDeckIndex?: number; storyStage?: AriesStage };
      // Reading the request body yields; a concurrent setup may have won meanwhile.
      if (this.provisioning) return new Response("room provisioning; retry", { status: 503 });
      if (this.room) return new Response("already provisioned", { status: 409 });
      if(body.challengeDifficulty && (!Object.hasOwn(BOT_REWARDS,body.challengeDifficulty)||body.ranked||body.botId))return new Response('invalid difficulty',{status:400});
      const npc=body.challengeDifficulty?botNpc(body.challengeDifficulty):undefined;
      const challenge=npc?{id:'lore-challenge-bot-'+npc.difficulty,name:body.players[1].name,deck:Number.isInteger(body.challengeDeckIndex)&&npc.decks[body.challengeDeckIndex!] ? npc.decks[body.challengeDeckIndex!] : pickNpcDeck(npc).deck}:undefined;
      const story = body.storyStage === undefined ? undefined : ARIES_OPPONENTS[body.storyStage];
      if (body.storyStage !== undefined && (!story || body.challengeDifficulty !== 'hell')) return new Response('invalid story', {status:400});
      const storyBot = story && {id:story.avatar, name:body.players[1].name, deck:{cards:story.deck, tune:story.tune}};
      const bot = storyBot ?? challenge ?? (body.botId ? matchBot(body.botId) : undefined);
      if (body.botId && (!matchBotsEnabled(this.env) || !bot || body.players[1]?.id !== bot.id || body.players[0]?.id === bot.id)) return new Response('invalid test bot', {status:403});
      if (bot) body.players[1] = {id:bot.id,name:bot.name,deck:bot.deck.cards.join(',')};
      this.provisioning = true;
      try {
        // Only server-owned counts are eligible. The game transmits the edition
        // on individual visible cards, never a player's collection.
        const editions=await Promise.all(body.players.map(async(player,i)=>{
          if(bot&&i===1)return undefined;
          const record=await this.env.DB.prepare('SELECT starter_cards FROM users WHERE id=?').bind(player.id).first<{starter_cards:string|null}>();
          return starterEditions(record?.starter_cards).animated;
        }));
        const res = createGame({
          mode: "online",
          challenge: body.challengeDifficulty ? {difficulty: body.challengeDifficulty, side: 1} : undefined,
          seed: body.seed,
          p0: { animated:editions[0], id: body.players[0].id, name: body.players[0].name, deck: body.players[0].deck ? body.players[0].deck.split(",") : undefined },
          p1: { animated:editions[1], scriptedDeck:!!story, id: body.players[1].id, name: body.players[1].name, deck: body.players[1].deck ? body.players[1].deck.split(",") : undefined },
          starting: (body.seed & 1) as Side, // coin toss: seed parity decides who goes first (fair, server-authoritative)
        });
        const room: RoomData = {
          players: body.players,
          game: res.state,
          initEvents: res.events,
          readied: [false, !!bot],
          mulliganCapable: [false, !!bot],
          joinBy: Date.now() + JOIN_GRACE_MS,
          recorded: false,
          ranked: body.ranked ?? false,
          challengeDifficulty:body.challengeDifficulty, storyStage:body.storyStage,
          gen: [0, 0],
          forfeitAt: [null, null],
          turnStartAt: Date.now(),
          turnBonusMs: 0,
          previewUntil: null,
          previewDone: !(body.ranked ?? false), // ranked → run the 15s market preview; else start on ready
          startReady: [false, !!bot],
          initSent: [false, false],
          startedAt: Date.now(),
          publicNamesVersion: 1,
          opening: {version:OPENING_VERSION,capable:[false,!!bot],ready:[false,!!bot],prepareBy:null,startsAt:null},
          bot: bot ? {id:bot.id,side:1,nextAt:null} : undefined,
        };
        if (bot) room.game.players[1].botTune = {...bot.deck.tune};
        room.game.botDifficulty=body.challengeDifficulty;
        room.game.medalDuel=newMedalDuel();
        const [first, second] = await Promise.all(room.players.map((p,i) => bot && i === 1 ? null : duelAppearance(this.env,p.id)));
        room.game.medals = [first?.medal ?? null, second?.medal ?? null];
        room.game.duelProfiles = await Promise.all(room.players.map((p,i)=>bot&&i===1?Promise.resolve(null):duelProfile(this.env,p.id,room.ranked))) as NonNullable<GameState["duelProfiles"]>;
        const [left,right]=room.players.map(p=>p.look??null);
        room.game.deckLooks=[left,right];
        room.game.portraitAvatars = [left?.avatar ?? first?.avatar ?? null, story?.avatar ?? npc?.avatar ?? (body.botId ? matchBot(body.botId)?.avatar : right?.avatar ?? second?.avatar) ?? null];
        room.game.portraitBackgrounds = [left?.background ?? first?.background ?? 'plain', right?.background ?? second?.background ?? 'plain'];
        room.rewardDecks=room.game.players.map(p=>[...p.hand,...p.deck,...p.discard].map(c=>c.id)) as [string[],string[]];
        room.game.players.forEach(p=>{p.activity={};});
        room.daily=await Promise.all(room.players.map((p,i)=>bot&&i===1?Promise.resolve(null):ensureDailies(this.env,p.id))) as [QuestState[]|null,QuestState[]|null];
        // Do not expose partially initialized rooms to retries or sockets. Arm the
        // deadline first: a failed room write may leave a harmless empty alarm,
        // but a persisted room must never be left without its cleanup deadline.
        room.joinBy = Date.now() + JOIN_GRACE_MS;
        await this.state.storage.setAlarm(room.joinBy);
        await this.state.storage.put("room", room);
        this.room = room;
        return new Response("ok");
      } finally { this.provisioning = false; }
    }

    // player WebSocket
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const room = this.room;
    if (!room) return new Response("room not ready", { status: 409 });

    const userId = url.searchParams.get("uid") || "";
    const side = room.players.findIndex((p) => p.id === userId) as Side | -1;
    if (side === -1) return new Response("not a participant", { status: 403 });
    const sd = side as Side;
    if (room.bot?.side === sd) return new Response('server controlled participant', {status:403});

    // heartbeat pings answered by the runtime without waking the object (exact-string match)
    this.state.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair(JSON.stringify({ type: "ping" }), JSON.stringify({ type: "pong" })),
    );

    // join-flood guard: >8 joins per side / 30s = a reconnect loop, not a human. 429 makes the
    // client's retry counter run out (429 closes before onOpen, so retries never reset).
    {
      const now = Date.now();
      const jt = this.joinTimes[sd].filter((t2) => now - t2 < 30_000);
      jt.push(now);
      this.joinTimes[sd] = jt;
      if (jt.length > 8) return new Response("too many reconnects", { status: 429 });
    }

    // this socket supersedes any previous one for this side; a reconnect cancels a pending forfeit
    const hadPendingForfeit = room.forfeitAt[sd] != null;
    room.forfeitAt[sd] = null;
    room.gen[sd]++;
    await this.persist();
    await this.syncAlarm();
    for (const old of this.state.getWebSockets(String(sd))) {
      try { old.close(1000, "replaced"); } catch { /* already gone */ }
    }

    const pair = new WebSocketPair();
    const client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server, [String(sd)]);
    server.serializeAttachment({ side: sd, gen: room.gen[sd] } satisfies Att);

    // tell the other player their opponent is (back) online
    if (hadPendingForfeit) {
      const other = this.sockFor((1 - sd) as Side);
      if (other) { try { this.send(other, { type: "oppConn", connected: true }); } catch { /* dropped */ } }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The one live socket for a side (current generation), if connected. */
  private sockFor(side: Side): WebSocket | undefined {
    const room = this.room;
    if (!room) return undefined;
    for (const ws of this.state.getWebSockets(String(side))) {
      if (this.att(ws)?.gen === room.gen[side]) return ws;
    }
    return undefined;
  }

  private att(ws: WebSocket): Att | null {
    try { return (ws.deserializeAttachment() as Att) ?? null; } catch { return null; }
  }

  private send(ws: WebSocket, msg: GameServerMsg): void { ws.send(JSON.stringify(msg)); }

  // -------- hibernation handlers (wake the object from storage) --------

  async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string): Promise<void> {
    // message-flood guard: >60 msgs / 10s from one socket = a client-side loop → drop the socket.
    // (normal play incl. multi-pick auto-submits stays far below; pings are auto-responded and never land here)
    {
      const now = Date.now();
      const times = (this.msgTimes.get(ws) ?? []).filter((t2) => now - t2 < 10_000);
      times.push(now);
      this.msgTimes.set(ws, times);
      if (times.length > 60) { try { ws.close(1011, "rate limited"); } catch { /* gone */ } return; }
    }
    const room = await this.restore();
    const att = this.att(ws);
    if (!room || !att) return;
    let msg: GameClientMsg;
    if (typeof message !== "string" || message.length > 4096) return;
    try { const value: unknown = JSON.parse(message); if (!isClientMessage(value)) return; msg = value; } catch { return; }

    if (msg.type === "ping") { try { this.send(ws, { type: "pong" }); } catch { /* dropped */ } return; } // autoResponse fallback
    if (att.gen !== room.gen[att.side]) return;
    if(msg.type==='emote'){
      if(room.game.over||!room.readied.every(Boolean)||!room.previewDone)return;
      if(!await reserveEmote(this.env,room.players[att.side].id,msg.id))return;
      if(room.game.over||att.gen!==room.gen[att.side])return;
      for(const side of [0,1] as const){
        const socket=this.sockFor(side);
        if(socket)try{this.send(socket,{type:'emote',id:msg.id,own:side===att.side});}catch{/* transient only */}
      }
      return;
    }
    if (msg.type === "turnReady") {
      if (msg.turn === room.game.turn && msg.cur === room.game.cur && att.side === room.game.cur) await this.startTurnClock();
      return;
    }
    if (msg.type === "openingReady") {
      if (!room.game.over && room.opening && room.previewDone) {
        room.opening.ready[att.side] = true;
        await this.persist();
        if (room.readied.every(Boolean) && room.opening.ready.every(Boolean)) await this.startOpening();
      }
      return;
    }
    if (msg.type === "ready") {
      if (room.mulliganCapable && !room.readied[att.side]) room.mulliganCapable[att.side] = msg.mulliganVersion === 1;
      // A client from before mulligans keeps its opening hand.
      if (room.game.mulligan && msg.mulliganVersion !== 1 && !room.game.mulligan[att.side]) {
        room.game = reduce(room.game, {type:'mulligan', player:att.side, uids:[]}).state;
        if (!room.game.mulligan && room.mulliganUntil != null) {
          delete room.mulliganUntil;
          this.prepareTurnClock(); await this.persist(); this.broadcast([]);
        }
      }
      (room.turnReadyCapable ??= [false, false])[att.side] = msg.turnReadyVersion === 1;
      (room.battleLogReady ??= [false,false])[att.side] = msg.battleLogVersion === 1;
      if (room.opening && room.opening.startsAt == null) room.opening.capable[att.side] = msg.openingVersion === OPENING_VERSION;
      room.readied[att.side] = true;
      if (room.readied[0] && room.readied[1]) room.joinBy = null; // both joined → no join-timeout void
      // a reconnect cancels this side's pending forfeit and un-pauses the opponent
      if (room.forfeitAt[att.side] != null) { room.forfeitAt[att.side] = null; }
      await this.syncAlarm();
      const other = this.sockFor((1 - att.side) as Side);
      if (other) { try { this.send(other, { type: "oppConn", connected: true }); } catch { /* dropped */ } }

      // RANKED pre-game phase: show the two public market rows before the coin toss.
      // Arm the 15s auto-start deadline once BOTH have joined; players may skip it via startReady.
      if (!room.previewDone) {
        const bothIn = room.readied[0] && room.readied[1];
        if (bothIn && room.previewUntil == null) { room.previewUntil = Date.now() + PREVIEW_MS; await this.syncAlarm(); }
        await this.persist();
        const targets: Side[] = bothIn ? [0, 1] : [att.side];
        for (const s of targets) {
          const w = this.sockFor(s);
          if (w) { try { this.send(w, { type: "preview", until: room.previewUntil, market: room.game.market, supply: room.game.players[room.game.cur].supply }); } catch { /* dropped */ } }
        }
        return;
      }

      if (room.opening && room.opening.startsAt == null && room.readied.every(Boolean)) {
        await this.prepareOpening();
        return;
      }
      // normal start (non-ranked) or a mid-game reconnect resync
      await this.persist();
      await this.sendInit(att.side);
      const outcome=room.rankOutcome?.[room.players[att.side].id];
      if (room.game.over && outcome) this.send(ws,{type:"rankResult",...outcome});
      const experience=room.experienceOutcome?.[room.players[att.side].id];
      if(room.game.over && experience) this.send(ws,{type:"experienceResult",...experience});
      return;
    }
    if (msg.type === "startReady") {
      if (room.previewDone) return;
      room.startReady[att.side] = true;
      await this.persist();
      if (room.startReady[0] && room.startReady[1]) await this.endPreview(); // both agreed → begin now
      return;
    }
    if (msg.type === "action") await this.handleAction(att.side, msg.action);
  }

  async webSocketClose(ws: WebSocket): Promise<void> { await this.dropped(ws); }
  async webSocketError(ws: WebSocket): Promise<void> { await this.dropped(ws); }

  private async dropped(ws: WebSocket): Promise<void> {
    this.msgTimes.delete(ws); // flood-guard bookkeeping
    const room = await this.restore();
    const att = this.att(ws);
    if (!room || !att) return;
    if (att.gen !== room.gen[att.side]) return; // an older socket that was already replaced
    if (room.game.over || room.forfeitAt[att.side] != null) return;
    // grace period: the alarm declares the forfeit unless a reconnect clears it first
    room.forfeitAt[att.side] = Date.now() + FORFEIT_GRACE_MS;
    // tell the other player we're waiting for a reconnect — with the forfeit
    // deadline so their client can show a live countdown instead of a vague wait
    const other = this.sockFor((1 - att.side) as Side);
    if (other) { try { this.send(other, { type: "oppConn", connected: false, deadline: room.forfeitAt[att.side]! }); } catch { /* dropped */ } }
    await this.persist();
    await this.syncAlarm();
  }

  /** Keep the storage alarm pointed at the earliest pending deadline (forfeit or join). */
  private async syncAlarm(): Promise<void> {
    try {
    const room = this.room;
    if (!room) return;
    if (room.game.over) {
      if (!room.recorded) await this.state.storage.setAlarm(Date.now() + 5000);
      else await this.state.storage.deleteAlarm();
      return;
    }
    const times = [...room.forfeitAt, room.joinBy, room.previewUntil, room.opening?.prepareBy, room.mulliganUntil].filter((t): t is number => t != null);
    if (room.bot) {
      const bot = room.bot;
      const canAct = !room.game.mulligan && room.readied.every(Boolean) && room.previewDone &&
        (!room.opening || room.opening.startsAt != null) && room.forfeitAt[1-bot.side] == null && actingSide(room.game) === bot.side;
      const next = canAct ? bot.nextAt ?? Math.max(Date.now(), room.turnStartAt) + MATCH_BOT_ACTION_MS : null;
      if (next !== bot.nextAt) { bot.nextAt = next; await this.persist(); }
      if (next != null) times.push(next);
    }
    // authoritative turn clock: arm the force-end deadline for the running turn
    if (!room.game.mulligan && !room.game.over && room.previewDone && room.readied[0] && room.readied[1] && (!room.opening || room.opening.startsAt != null)) {
      times.push(room.turnReadyBy ?? (room.turnStartAt + turnMsFor(room.ranked) + (room.turnBonusMs || 0) + TURN_ENFORCE_GRACE_MS));
    }
    if (times.length) await this.state.storage.setAlarm(Math.min(...times));
    else await this.state.storage.deleteAlarm();
      } catch { this.room=null;this.logWrites={};console.error('room_alarm_failed');throw new Error('room alarm failed'); }
  }

  async alarm(): Promise<void> {
    const room = await this.restore();
    if (!room) return;
    if (room.game.over) { await this.recordResult(); await this.syncAlarm(); return; }
    const now = Date.now();
    const bothJoined = room.readied[0] && room.readied[1];

    // ---- join timeout: a side never showed up → VOID the match (no rank, no W/L) ----
    if (room.joinBy != null && room.joinBy <= now + 250 && !bothJoined && !room.game.over) {
      room.joinBy = null;
      room.game.over = true; room.game.phase = "over"; room.game.winner = null;
      room.recorded = true; // no-contest — never touch the ladder
      await this.persist();
      await this.syncAlarm();
      for (const s of [0, 1] as Side[]) {
        const ws = this.sockFor(s);
        if (ws) { try { this.send(ws, { type: "voided", message: "상대가 참가하지 않아 매칭이 취소되었습니다 (점수 변동 없음)" }); } catch { /* dropped */ } }
      }
      await this.persist();
      await this.syncAlarm();
      return;
    }

    // ---- ranked preview auto-start: 15s elapsed with no mutual early-start → begin the game ----
    if (room.previewUntil != null && room.previewUntil <= now + 250 && !room.previewDone) {
      await this.endPreview(); // persists + re-arms the alarm and sends init to both
      return;
    }

    if (room.opening?.prepareBy != null && room.opening.prepareBy <= now && bothJoined && room.previewDone) await this.startOpening();

    // process due forfeits in DEADLINE order: if both sides are due in one (late)
    // alarm firing, the side that disconnected FIRST forfeits — not side 0 by index.
    const forfeitOrder = ([0, 1] as Side[]).sort((a, b) => (room.forfeitAt[a] ?? Infinity) - (room.forfeitAt[b] ?? Infinity));
    for (const s of forfeitOrder) {
      const at = room.forfeitAt[s];
      if (at == null || at > now + 250) continue; // not due yet (alarm re-armed below)
      room.forfeitAt[s] = null;
      if (room.game.over || this.sockFor(s)) continue; // already decided, or they reconnected
      const winner = (1 - s) as Side;
      // If the "winner" never actually joined, this was never a real game → void, don't award rank.
      if (!room.readied[winner]) { room.game.over = true; room.game.phase = "over"; room.game.winner = null; room.recorded = true; continue; }
      room.game.over = true; room.game.phase = "over"; room.game.winner = winner;
      if(room.game.medalDuel)room.game.medalDuel.forfeited=true;
      const forfeitEvents: GameEvent[] = [{type:'log',html:`${room.players[s].name}: 연결 끊김 — 패배`,htmlJa:`${room.players[s].name}: 接続切れにより敗北`},{type:'win',winner}];
      this.recordLog(forfeitEvents);
      await this.persist();
      await this.syncAlarm();
      const remaining = this.sockFor(winner);
      if (remaining) {
        try {
          this.send(remaining, { type: "update", state: redactFor(room.game, winner), events: forfeitEvents });
          this.send(remaining, { type: "opponentLeft" });
        } catch { /* dropped */ }
      }
      await this.recordResult();
    }

    if (room.mulliganUntil != null && room.mulliganUntil <= now && !room.game.over) {
      for (const player of [0, 1] as const) {
        if (room.game.mulligan && !room.game.mulligan[player])
          room.game = reduce(room.game, {type:'mulligan', player, uids:[]}).state;
      }
      delete room.mulliganUntil;
      this.prepareTurnClock();
      await this.persist();
      await this.syncAlarm();
      this.broadcast([]);
    }

    // ---- server-side turn timeout: force-end a turn the active client never ended.
    // The clock was previously display-only — a stalled or modified client on its
    // turn could freeze the opponent forever (no action → no forfeit, no end).
    if (!room.game.mulligan && !room.game.over && room.previewDone && bothJoined && (!room.opening || room.opening.startsAt != null)) {
      if (room.turnReadyBy != null && room.turnReadyBy <= now) await this.startTurnClock();
      const dl = room.turnStartAt + turnMsFor(room.ranked) + (room.turnBonusMs || 0) + TURN_ENFORCE_GRACE_MS;
      if (room.turnReadyBy == null && dl <= now + 250) {
        const prevTurn = room.game.turn, prevCur = room.game.cur;
        const { state: st, events: evs } = resolveTurnTimeout(room.game);
        room.game = st;
        this.recordLog(evs);
        if (st.turn !== prevTurn || st.cur !== prevCur || st.over) {
          this.prepareTurnClock();
          await this.persist();
          await this.syncAlarm();
          this.broadcast(evs);
        } else {
          // engine refused (unclearable pending) — retry in 10s instead of hot-looping
          room.turnStartAt += 10_000;
        }
        if (room.game.over) await this.recordResult();
      }
    }

    if (!room.game.over && room.bot?.nextAt != null && room.bot.nextAt <= now) await this.runBot();
    await this.persist();
    await this.syncAlarm();
  }

  /** One public-information decision per durable alarm; resumes after hibernation. */
  private async runBot(): Promise<void> {
    const room = this.room!, bot = room.bot!;
    bot.nextAt = null;
    if (actingSide(room.game) !== bot.side || room.forfeitAt[1-bot.side] != null || Date.now() < room.turnStartAt) return;
    const remainingMs=room.turnStartAt+turnMsFor(room.ranked)+(room.turnBonusMs||0)-Date.now();
    const thinking=room.challengeDifficulty ? npcThinkingDifficulty(room.challengeDifficulty,remainingMs) : undefined;
    const choices=thinking?[botDecide(room.game,thinking,undefined,npcThinkingNodes(remainingMs)),...matchBotActions(room.game,bot.side)]:matchBotActions(room.game,bot.side);
    for (const action of choices) {
      // Engine validation uses the authoritative state, never the strategy's redacted copy.
      const result = reduce(room.game, action);
      if (!actionChangesState(room.game,result.state) && result.state.rng===room.game.rng) continue;
      await this.handleAction(bot.side, action);
      return;
    }
    console.error('match_bot_no_action', bot.id, room.game.pending?.reason);
    // The normal server turn timeout remains armed if an unknown future card has no valid choice.
    bot.nextAt = Date.now() + 10000;
  }

  // -------- game logic --------

  private async handleAction(side: Side, action: Action): Promise<void> {
    const room = this.room!;
    const g = room.game;
    if (g.over) return;
    // No gameplay before both players have joined, studied the market and reached the shared start.
    if (action.type !== "surrender" && (!room.readied.every(Boolean) || !room.previewDone || (room.opening && (room.opening.startsAt == null || Date.now() < room.turnStartAt)))) return;
    if (action.type === 'mulligan') {
      if (action.player !== side || room.mulliganUntil == null || Date.now() >= room.mulliganUntil) return;
      const res = reduce(g, action);
      if (res.state === g) return;
      room.game = res.state;
      if (!room.game.mulligan) {
        delete room.mulliganUntil;
        this.prepareTurnClock();
      }
      await this.persist();
      await this.syncAlarm();
      // Opening exchanges are private. Only the redacted hand and confirmation update.
      this.broadcast([]);
      return;
    }
    if (g.mulligan && action.type !== 'surrender') return;
    // authorization
    if (action.type === "surrender") {
      if (action.player !== side) return;
    } else if (actingSide(g) !== side) {
      return; // not this player's turn
    }
    // A valid gameplay action also proves readiness (older/reconnected clients).
    if (room.turnReadyBy != null && side === g.cur && action.type !== "surrender") await this.startTurnClock();
    const prevCur = g.cur;
    const prevTurn = g.turn;
    const res = reduce(g, action);
    room.game = res.state;
    const rejected = res.events.some(e => e.type === 'log' && e.rejected);
    if (!rejected) this.recordLog(res.events);
    // Restart the server clock whenever a NEW turn begins. Keying off turn NUMBER (not just
    // cur) is essential: a skip (e.g. TIMEWARP) runs endTurn twice, so cur returns to the same
    // player while turn advances by 2 — checking cur alone would leave a stale turnStartAt,
    // making the resumed turn's clock read ~0 and instantly auto-end (cascading turn skips).
    if (res.state.turn !== prevTurn || res.state.cur !== prevCur) { this.prepareTurnClock(); await this.syncAlarm(); } // re-arm the turn-timeout alarm
    else if (res.state.pending?.reason === "handCap" && !room.turnBonusMs) { room.turnBonusMs = HAND_CAP_BONUS_MS; await this.syncAlarm(); } // v42: +10s to choose the discards

    await this.persist();
    // A rejected play (condition not met, sealed, etc.) produces only "log" events and
    // no state advance. Don't broadcast it to the OPPONENT — otherwise their client logs
    // the blocked attempt and their timer blinks, leaking that the actor spammed a card.
    // Send the rejection privately to the actor so they still get the friendly popup.

    if (rejected) {
      const ws = this.sockFor(side);
      if (ws) { try { this.send(ws, { type: "update", state: this.redact(side), events: res.events }); } catch { /* dropped */ } }
    } else {
      this.broadcast(res.events);
    }
    // AWAITED: fire-and-forget let the DO hibernate mid-write after `recorded=true`
    // persisted, permanently dropping the W/L + Elo + match row for the common
    // in-game ending (lethal/surrender). Awaiting keeps the object alive.
    if (room.game.over) await this.recordResult();
    if (room.bot) await this.syncAlarm();
  }

  private prepareTurnClock(earliest = Date.now()): void {
    const room = this.room!;
    room.turnStartAt = earliest;
    room.turnBonusMs = 0;
    room.turnReadyBy = !room.game.over && room.bot?.side !== room.game.cur && room.turnReadyCapable?.[room.game.cur]
      ? earliest + TURN_READY_MAX_MS : null;
  }

  private async startTurnClock(): Promise<void> {
    const room = this.room!;
    if (room.game.mulligan || room.turnReadyBy == null || room.game.over || !room.previewDone || !room.readied.every(Boolean)
      || (room.opening && (room.opening.startsAt == null || Date.now() < room.turnStartAt))) return;
    room.turnReadyBy = null;
    room.turnStartAt = Date.now();
    await this.persist();
    await this.syncAlarm();
    // Clock-only messages never enqueue playback or unlock an outstanding action.
    for (const side of [0, 1] as Side[]) {
      const ws = this.sockFor(side);
      if (ws) { try { this.send(ws, {type:'turnClock', turn:room.game.turn, cur:room.game.cur,
        turnTotalMs:turnMsFor(room.ranked)+(room.turnBonusMs||0),
        turnLeftMs:Math.max(0,turnMsFor(room.ranked)+(room.turnBonusMs||0)-(Date.now()-room.turnStartAt))}); } catch { /* dropped */ } }
    }
  }

  /** Redacted state for `side`, stamped with the turn's remaining/total ms (server-authoritative clock). */
  private redact(side: Side): GameState {
    const s = redactFor(this.room!.game, side) as GameState & { turnLeftMs?: number; turnTotalMs?: number; sleeves?: [string | null, string | null] };
    const total = turnMsFor(this.room!.ranked) + (this.room!.turnBonusMs || 0);
    s.ranked = this.room!.ranked;
    s.turnTotalMs = total;
    s.turnClockWaiting = this.room!.turnReadyBy != null;
    s.turnLeftMs = s.turnClockWaiting ? total : Math.min(total, Math.max(0, total - (Date.now() - this.room!.turnStartAt)));
    if (s.mulligan) {
      s.mulliganUntil = this.room!.mulliganUntil;
      s.turnClockWaiting = true;
      s.turnLeftMs = total;
    }
    if (this.room!.opening && s.turn === 1) {
      const startsAt=this.room!.opening.startsAt;
      s.opening={startsAt,playableAt:startsAt==null?null:(this.room!.opening.playableAt ?? this.room!.turnStartAt),serverNow:Date.now()};
      if(startsAt==null)s.turnLeftMs=total;
    }
    const pl = this.room!.players;
    s.sleeves = [this.room!.players[0].sleeve||"default",this.room!.players[1].sleeve||"default"];
    s.frames = [this.room!.players[0].frame||"default",this.room!.players[1].frame||"default"];
    s.effects = [this.room!.players[0].effect||"default",this.room!.players[1].effect||"default"];
    s.furnitures = [this.room!.players[0].furniture||"default",this.room!.players[1].furniture||"default"];
    return s;
  }

  private broadcast(events: GameEvent[]): void {
    const room = this.room!;
    for (const side of [0, 1] as Side[]) {
      const ws = this.sockFor(side);
      if (!ws) continue;
      try { this.send(ws, { type: "update", state: this.redact(side), events }); } catch { /* dropped */ }
    }
  }

  /** Send the opening snapshot to a side; the initEvents (draw animations) ride along only once. */
  private async sendInit(side: Side): Promise<void> {
    const room = this.room!;
    const ws = this.sockFor(side);
    if (!ws) return;
    const events = room.initSent[side] ? [] : room.initEvents;
    room.initSent[side] = true;
    await this.persist();
    if (!room.battleLogReady?.[side]) {
      // Tabs opened before this release still consume their original init events.
      try { this.send(ws, {type:'init',you:side,state:this.redact(side),events}); } catch { /* dropped */ }
      return;
    }
    // Read all batches before sending anything. No awaits between history and init,
    // so a live action cannot interleave with the restored snapshot on this socket.
    const batches = await this.state.storage.list<BattleLogEvent[]>({prefix:'battle-log:'});
    try {
      this.send(ws, {type:'logHistory', reset:true, events:battleLogEvents(room.initEvents)});
      for (const batch of batches.values()) this.send(ws, {type:'logHistory', reset:false, events:batch});
      this.send(ws, { type: "init", you: side, state: this.redact(side), events:events.filter(e => e.type !== 'log' && e.type !== 'turnHeader') });
    } catch { /* dropped */ }
  }

  /** End the ranked market-preview phase → the game truly begins (coin toss happens client-side on init). */
  private async endPreview(): Promise<void> {
    const room = this.room;
    if (!room || room.previewDone) return;
    room.previewDone = true;
    room.previewUntil = null;
    if(room.opening){await this.prepareOpening();return;}
    room.turnStartAt = Date.now(); room.turnBonusMs = 0; // legacy room
    await this.persist();
    await this.syncAlarm();
    for (const s of [0, 1] as Side[]) await this.sendInit(s);
  }

  /** Resource readiness is bounded and persisted; repeated messages never restart it. */
  private async prepareOpening(): Promise<void> {
    const room=this.room!;const opening=room.opening;
    if(!opening||opening.startsAt!=null||!room.readied.every(Boolean)||!room.previewDone)return;
    if (room.mulliganCapable?.some(Boolean) && !room.game.mulligan) {
      room.game.mulligan = [!room.mulliganCapable[0], !room.mulliganCapable[1]];
      if (room.bot) room.game = reduce(room.game, botOpeningHand(room.game, room.bot.side)).state;
    }
    if(opening.version!==OPENING_VERSION||!opening.capable.every(Boolean)) {
      // Mixed/older clients keep the legacy immediate-start path; never use a mismatched cinematic clock.
      delete room.opening;this.prepareTurnClock();
      if (room.game.mulligan) room.mulliganUntil = room.turnStartAt + MULLIGAN_MS;
    } else if(opening.prepareBy==null) opening.prepareBy=Date.now()+OPENING_PREPARE_MS;
    await this.persist();
    await this.syncAlarm();
    for(const side of [0,1] as Side[])await this.sendInit(side);
    if(room.opening?.ready.every(Boolean))await this.startOpening();
  }

  private async startOpening(): Promise<void> {
    const room=this.room!;const opening=room.opening;
    if(!opening||opening.startsAt!=null||!room.readied.every(Boolean)||!room.previewDone||room.game.over)return;
    opening.startsAt=Date.now()+OPENING_LEAD_MS;opening.prepareBy=null;
    // Pending pre-release rooms may still have v1 clients and an already-armed alarm.
    this.prepareTurnClock(opening.startsAt+(opening.version===OPENING_VERSION?DUEL_OPENING_MS:10450));
    if (room.game.mulligan) {
      opening.playableAt = room.turnStartAt;
      room.mulliganUntil = room.turnStartAt + MULLIGAN_MS;
    }
    await this.persist();
    await this.syncAlarm();
    for(const side of [0,1] as Side[])await this.sendInit(side);
  }

  private async recordResult(): Promise<void> {
    if (this.recording) return this.recording;
    this.recording = this.settleResult();
    try { await this.recording; } finally { this.recording = null; }
  }

  private async settleResult(): Promise<void> {
    const room = this.room;
    if (!room || room.recorded || !room.game.over) return;
    if (!(room.readied[0] && room.readied[1])) { room.recorded = true; await this.persist(); return; }
    room.resultAt ??= Date.now();
    await this.persist();
    // The DO id is stable across reconnects, eviction and retries.
    const matchId = this.state.id.toString();
    const winner = room.game.winner == null ? null : room.players[room.game.winner].id;
    const loser = room.game.winner == null ? null : room.players[(1-room.game.winner) as Side].id;
    const usesOf = (s: Side) => JSON.stringify(room.game.players[s].uses ?? {});
    const buysOf = (s: Side) => JSON.stringify(room.game.players[s].buys ?? {});
    try {
      if (room.storyStage !== undefined) {
        if (room.storyStage === 2 && room.game.winner === 0) {
          await this.env.DB.prepare('INSERT OR IGNORE INTO rewards (user_id,key,amount,created_at) VALUES (?,?,0,?)')
            .bind(room.players[0].id,'story:aries:clear',room.resultAt).run();
        }
        room.recorded = true;
        await this.persist();
        const ws = this.sockFor(0);
        if (ws) this.send(ws,{type:'rewardsSettled'});
        return;
      }
      // Gate totals on the same match row. Retrying telemetry never increments twice.
      await this.env.DB.batch([
        ...(winner && loser && !room.challengeDifficulty ? [...experienceStatements(this.env,winner,`match:${matchId}`,ONLINE_WIN_EXP,room.resultAt),...experienceStatements(this.env,loser,`match:${matchId}`,ONLINE_LOSS_EXP,room.resultAt)] : []),
        ...(room.challengeDifficulty && room.game.winner===0 ? experienceStatements(this.env,room.players[0].id,`bot:${room.challengeDifficulty}`,BOT_FIRST_CLEAR_EXP[room.challengeDifficulty],room.resultAt) : []),
        this.env.DB.prepare(`UPDATE users SET wins=wins+1 WHERE id=? AND NOT EXISTS (SELECT 1 FROM matches WHERE id=?)`).bind(winner,matchId),
        this.env.DB.prepare(`UPDATE users SET losses=losses+1 WHERE id=? AND NOT EXISTS (SELECT 1 FROM matches WHERE id=?)`).bind(loser,matchId),
        this.env.DB.prepare(`INSERT OR IGNORE INTO matches (id,player_a,player_b,winner,mode,created_at,ended_at,cards_a,cards_b,turns,buys_a,buys_b,bver) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(matchId,room.players[0].id,room.players[1].id,winner,room.challengeDifficulty?"bot":room.ranked?"ranked":"online",room.startedAt,room.resultAt,usesOf(0),usesOf(1),room.game.turn??null,buysOf(0),buysOf(1),BALANCE_VERSION),
      ]);
      room.experienceOutcome = {};
      if (winner && loser) for (const side of [0,1] as Side[]) {
        const id=room.players[side].id,key=room.challengeDifficulty?`bot:${room.challengeDifficulty}`:`match:${matchId}`;
        if(room.challengeDifficulty && (side!==0 || room.game.winner!==0))continue;
        if(room.challengeDifficulty){const event=await this.env.DB.prepare('SELECT created_at FROM experience_events WHERE user_id=? AND key=?').bind(id,key).first<{created_at:number}>();if(event?.created_at!==room.resultAt)continue;}
        const receipt=await experienceReceipt(this.env,id,key);
        if(receipt){room.experienceOutcome[id]=receipt;const ws=this.sockFor(side);if(ws)try{this.send(ws,{type:"experienceResult",...receipt});}catch{/* reconnect replays saved receipt */}}
      }
      if (room.ranked) {
        const outcome = await settleRanked(this.env,matchId,room.players[0].id,room.players[1].id,winner,room.resultAt);
        await recordRankedDecks(this.env,room.players,room.resultAt,matchId);
        room.rankOutcome=outcome;
        for (const side of [0,1] as Side[]) {
          const ws=this.sockFor(side), change=outcome[room.players[side].id];
          if (ws && change) try { this.send(ws,{type:"rankResult",...change}); } catch { /* disconnected */ }
        }
      }
      for(const side of [0,1] as Side[]) {
        if(room.bot?.side===side)continue;
        if(!room.challengeDifficulty)await settleMedals(this.env,matchId,room.game,side,room.resultAt!);
        await settleProgression(this.env,{matchId,userId:room.players[side].id,mode:room.challengeDifficulty?'bot':room.ranked?'ranked':'online',difficulty:room.challengeDifficulty,
          won:room.game.winner==null?null:room.game.winner===side,player:room.game.players[side],deck:room.rewardDecks?.[side]??[],daily:room.daily?.[side]??undefined,endedAt:room.resultAt!});
        const ws=this.sockFor(side);if(ws)try{this.send(ws,{type:'rewardsSettled'});}catch{/* reconnect reads the ledger */}
      }
      room.recorded = true;
      await this.persist();
    } catch (error) {
      room.recorded = false;
      console.error("match_settlement_retry", matchId, String(error));
      await this.state.storage.setAlarm(Date.now()+5000);
    }
  }
}
