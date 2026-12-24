import { ariesRoomStage } from '../shared/ariesStory';
import { botNpc } from '../shared/botNpcs';
import { setOppAvatar } from '../ui/boardView';
import {OPENING_VERSION} from '../shared/opening';
import { api } from "../net/api";
// ============================================================
// LORE — OnlineController. Authoritative server: we send Actions
// and apply the redacted {state, events} snapshots it returns.
// Reconnects on transient drops (the room keeps state for a grace
// period) rather than ending the game on every blip.
// ============================================================
import type { Action, Side } from "../shared/types";
import type { GameClientMsg, GameServerMsg } from "../shared/protocol";
import { Sock } from "../net/socket";
import { BaseController, type ControllerExits } from "./controller";
import { closeOverlay, noticeModal, marketPreview } from "../ui/modal";
import { clearActiveGame, touchActiveGame } from "../net/resume";
import { eventBanner } from "../ui/anim";
import { t } from "../i18n";

import {duelEmotes} from '../ui/emoteMenu';
const MAX_RETRIES = 6;

export class OnlineController extends BaseController {
  private sock!: Sock<GameServerMsg, GameClientMsg>;
  private emotes?:ReturnType<typeof duelEmotes>;
  private roomId: string;
  private started = false;
  private connected = false;
  private closing = false;
  private retries = 0;
  private openedAt = 0; // when the current socket opened; 0 = never opened
  private hb?: ReturnType<typeof setInterval>;
  private preview?: { setUntil(u: number | null): void; close(): void };
  private lastMsgAt = 0; // last time ANY server message (incl. pong) arrived
  private onVisible = (): void => {
    // back from a background tab (mobile app switch): timers were throttled, so
    // the socket may have died silently. Probe it NOW instead of waiting a tick.
    if (document.visibilityState !== "visible" || this.closing || this.state?.over) return;
    const probed = this.sock; // close only the socket we probed — never a NEWER
    probed?.send({ type: "ping" }); // reconnect attempt that is still CONNECTING
    setTimeout(() => {
      if (this.sock === probed && !this.closing && !this.state?.over && Date.now() - this.lastMsgAt > 4_500) probed?.close();
    }, 5_000);
  };

  constructor(root: HTMLElement, you: Side, roomId: string, exits: ControllerExits, ranked = false) {
    super(root, you, exits);
    this.roomId = roomId;
    this.ranked = ranked;
    document.addEventListener("visibilitychange", this.onVisible);
    this.connect();
  }

  private connect(): void {
    if (this.closing) return;
    this.connected = false;
    const sock = new Sock<GameServerMsg, GameClientMsg>(`/ws/room/${this.roomId}`, {
      onOpen: () => {
        if (this.closing || this.sock !== sock) return;
        this.turnReadySentKey = ""; this.openedAt = Date.now(); this.lastMsgAt = Date.now();
        sock.send({ type: "ready", openingVersion:OPENING_VERSION, mulliganVersion:1, battleLogVersion:1, turnReadyVersion:1 }); this.startHb();
      },
      onMessage: (msg) => {
        if (this.closing || this.sock !== sock) return;
        this.lastMsgAt = Date.now(); this.onServer(msg);
      },
      onClose: () => { if (!this.closing && this.sock === sock) this.onSockClose(); },
    });
    this.sock = sock;
  }

  private onSockClose(): void {
    this.connected = false;
    clearTimeout(this.echoTimer);
    this.stopHb();
    if (this.closing || this.state?.over) return;
    // only a connection that STAYED UP resets the retry budget — resetting on every
    // successful open let two tabs evict each other ("replaced") in an infinite
    // reconnect ping-pong that burned the DO request quota.
    if (this.openedAt && Date.now() - this.openedAt > 15_000) this.retries = 0;
    this.openedAt = 0;
    if (this.retries < MAX_RETRIES) {
      this.retries++;
      this.banner(t("net.reconnecting"));
      setTimeout(() => { if (!this.closing && !this.state?.over) this.connect(); }, 800 * this.retries);
    } else {
      this.banner(null);
      noticeModal(t("notice.disc.title"), t("notice.disc.body"), this.exits.onHomeLabel?.()??t("modal.home"), () => {
        clearActiveGame();
        this.exits.onHome();
      });
    }
  }

  private rewardsRequested=false;
  private retryRewards():void {
    if(ariesRoomStage(this.roomId) !== undefined || this.rewardsRequested)return;this.rewardsRequested=true;
    // Continue the bounded settlement check after leaving the result screen.
    // The account-checked exit callback refreshes balance even if HOME opened early.
    void (async()=>{for(let attempt=0;attempt<15;attempt++){
      try{if((await api.duelRewardResult(this.roomId)).settled){this.exits.onExperience?.();document.dispatchEvent(new Event('lore:rewards'));return;}}catch{/* retry transient failures */}
      await new Promise(resolve=>setTimeout(resolve,1500));
    }})();
  }
  private onServer(msg: GameServerMsg): void {
    if(msg.type==='emote'){this.emotes?.show(msg.id,msg.own);return;}
    if(msg.type==='init'&&!msg.state.over&&!this.emotes){
      this.emotes=duelEmotes(id=>{if(this.connected&&!this.state?.over)this.sock.send({type:'emote',id});});
    }
    if((msg.type==='init'||msg.type==='update')&&msg.state.over)this.emotes?.destroy();
    if (msg.type === "turnClock") { this.receiveTurnClock(msg); return; }
    if (msg.type === 'logHistory') { this.restoreLog(msg.events, msg.reset); return; }
    if(msg.type==='rewardsSettled'){this.exits.onExperience?.();document.dispatchEvent(new Event('lore:rewards'));return;}
    if (msg.type === "init" || msg.type === "update") {
      this.echoLockAt = 0;
      clearTimeout(this.echoTimer);
      if (msg.state.ranked != null) this.ranked = msg.state.ranked;
    } // server echoed — next action may go
    if (msg.type === "init") {
      this.connected = true;
      if(msg.state.botDifficulty && ariesRoomStage(this.roomId) === undefined)setOppAvatar(botNpc(msg.state.botDifficulty).avatar);
      const firstInit = !this.started; // 이 클라이언트가 처음 받는 init (새로고침/크래시 복귀 포함)
      this.started = true;
      this.banner(null); // reconnected & resynced
      this.preview?.close(); this.preview = undefined; // preview phase over → game begins (coin toss shows on turn 1)
      this.clearMulligan();
      closeOverlay();
      this.applyResult({ state: msg.state, events: msg.events }, false);
      if (this.state?.over) { clearActiveGame(); this.retryRankResult(); this.retryRewards(); } // rejoined a game that already finished
      // 진행 중인 게임에 처음 합류(=크래시/탭 종료 후 복귀): 안심 배너 + 현황 파악 시간
      else if (firstInit && this.state && this.state.turn > 1) {
        void eventBanner(`↩ ${t("fx.resume")}`, `${t("game.turn")} ${this.state.turn}`, "info", 1700);
      }
    } else if (msg.type === "update") {
      this.applyResult({ state: msg.state, events: msg.events });
      if (this.state?.over) { this.stopOppTicker(); this.banner(null); clearActiveGame(); this.retryRankResult(); this.retryRewards(); } // game ended → nothing to rejoin
      else touchActiveGame(); // keep the rejoin record alive for games longer than its TTL
    } else if (msg.type === "oppConn") {
      if (msg.connected) {
        this.stopOppTicker();
        this.banner(null);
        void eventBanner(`↩ ${t("net.oppback")}`, "", "info", 1500);
      } else if (msg.deadline) {
        this.startOppTicker(msg.deadline);
      } else {
        this.banner(t("net.oppwait")); // older server without a deadline
      }
    } else if (msg.type === "opponentLeft") {
      // server already sent the deciding update; just make sure the result shows
      this.stopOppTicker();
      this.setResultNote(t("result.oppdc")); // patches the modal even if the win update already opened it
      if (this.state?.over) this.showWin();
    } else if (msg.type === "voided") {
      // the match never really started (opponent never joined) → no rank change, back to home
      this.closing = true;
      clearActiveGame();
      noticeModal(t("notice.voided.title"), t("notice.voided.body"), this.exits.onHomeLabel?.()??t("modal.home"), () => this.exits.onHome());
    } else if (msg.type === "preview") {
      // ranked pre-game market study (before coin toss). until=null → still waiting for the opponent.
      if (!this.preview) this.preview = marketPreview(msg.market, msg.supply, () => this.sock.send({ type: "startReady" }));
      this.preview.setUntil(msg.until);
    } else if (msg.type === "experienceResult") {
      this.receiveExperience(msg);
    } else if (msg.type === "rankResult") {
      // ranked game settled — remember my MMR change and paint it onto the (already-open) result screen
      this.receiveRankChange(msg);
      clearTimeout(this.rankRecoveryTimer);
    } else if (msg.type === "error") {
      console.warn("[server]", msg.message);
    }
  }

  private rankRecoveryTimer?: ReturnType<typeof setTimeout>;
  private rankRecoveryBusy = false;
  private rankRecoveryAttempts = 0;
  protected retryRankResult(): void {
    if (!this.ranked || !this.state?.over || this.rankChange || this.closing || this.rankRecoveryBusy) return;
    clearTimeout(this.rankRecoveryTimer);
    this.rankRecoveryBusy = true;
    this.rankResultPending();
    void api.rankResult(this.roomId).then(result => {
      if (result && !this.closing) this.receiveRankChange(result);
    }).catch(() => {}).finally(() => {
      this.rankRecoveryBusy = false;
      if (this.closing || this.rankChange) return;
      if (++this.rankRecoveryAttempts < 10) this.rankRecoveryTimer = setTimeout(() => this.retryRankResult(), 3000);
      else { this.rankRecoveryAttempts = 0; this.rankResultPending(true); }
    });
  }

  // one INDEX-BASED mutating action per server round-trip: a double-tap resolved
  // the same hand/market index twice, and after the first play shifted the array
  // the second played/bought whichever card slid into that slot. Cleared on every
  // init/update. A missing echo reconnects for an authoritative snapshot;
  // elapsed time must never authorize replaying an index that may have shifted.
  protected openingPrepared():void { this.sock.send({type:"openingReady"}); }
  private turnReadySentKey = "";
  protected turnPlayable():void {
    const key = `${this.state.turn}:${this.state.cur}`;
    if (this.turnReadySentKey === key) return;
    this.turnReadySentKey = key;
    this.sock.send({type:"turnReady",turn:this.state.turn,cur:this.state.cur});
  }
  private echoLockAt = 0;
  private echoTimer?: ReturnType<typeof setTimeout>;
  protected submit(action: Action): void {
    if (this.closing || !this.connected || !this.started || this.state?.over || action.type!=="surrender"&&this.openingLocked) return;
    const locking = action.type === "play" || action.type === "buyMarket" || action.type === "buySupply"
      || action.type === "claimDeal" || action.type === "attack" || action.type === "refresh" || action.type === "endTurn";
    if (locking) {
      const now = Date.now();
      if (this.echoLockAt) return;
      this.echoLockAt = now;
      const sock = this.sock;
      this.echoTimer = setTimeout(() => {
        if (!this.closing && this.sock === sock && this.echoLockAt) sock.close();
      }, 8000);
    }
    this.sock.send({ type: "action", action });
  }

  // 상대 이탈 카운트다운: 서버가 준 몰수 데드라인까지 남은 초를 배너에 실시간 표시.
  // "언제까지 기다리는지 모른 채 방치"가 아니라 승리 확정까지의 여정이 보이게 한다.
  private oppTicker?: ReturnType<typeof setInterval>;
  private startOppTicker(deadline: number): void {
    this.stopOppTicker();
    const paint = (): void => {
      const s = Math.ceil((deadline - Date.now()) / 1000);
      this.banner(s > 0 ? t("net.oppwait.cd").replace("{s}", String(s)) : t("net.oppwait.judge"));
    };
    paint();
    this.oppTicker = setInterval(paint, 500);
  }
  private stopOppTicker(): void { if (this.oppTicker) clearInterval(this.oppTicker); this.oppTicker = undefined; }

  // heartbeat: keep the WS path warm through idle thinking time (edge/NAT timeouts kill silent sockets).
  // Doubles as a DEAD-SOCKET WATCHDOG: pings are answered (auto-response pairs), so a
  // connection with no message for 2+ intervals is half-dead even if readyState still
  // says OPEN — force-close it so the reconnect path (and the server's 30s forfeit
  // resync) takes over instead of leaving a zombie "still playing" board.
  private startHb(): void {
    this.stopHb();
    this.hb = setInterval(() => {
      if (this.lastMsgAt && Date.now() - this.lastMsgAt > 45_000) { this.sock.close(); return; }
      this.sock.send({ type: "ping" });
    }, 20000);
  }
  private stopHb(): void { if (this.hb) clearInterval(this.hb); this.hb = undefined; }

  /** Non-blocking connection banner at the top of the board (null hides it). */
  private banner(text: string | null): void {
    let el = document.getElementById("net-banner");
    if (!text) { el?.remove(); return; }
    if (!el) {
      el = document.createElement("div");
      el.id = "net-banner";
      el.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:999;background:#1d2735;color:#ffd166;border:1px solid #ffd16655;border-radius:8px;padding:8px 16px;font-size:14px;box-shadow:0 4px 16px rgba(0,0,0,.4)";
      document.body.appendChild(el);
    }
    el.textContent = text;
  }

  destroy(): void { this.emotes?.destroy(); this.closing = true; this.connected = false; clearTimeout(this.echoTimer); clearTimeout(this.rankRecoveryTimer); document.removeEventListener("visibilitychange", this.onVisible); this.stopHb(); this.stopOppTicker(); this.preview?.close(); this.preview = undefined; this.banner(null); this.sock?.close(); super.destroy(); }
}
