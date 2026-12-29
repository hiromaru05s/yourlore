import {mountDuelFullscreen} from './duelFullscreen';
import {hudArt,installGems} from './glassBoard/hud';
import '../styles/duelIdentityFurniture.css';
import '../styles/duelBuffIcons.css';
import {medalHtml} from './medal';
import '../styles/duelHud.css';
import '../styles/handPhysics.css';
import {highlightAttackTarget,highlightAttackSource,prepareAttackTarget} from './attackTarget';
import '../styles/duelNameplate.css';
import {prepareHeldOutline,showHeldOutline} from './heldCardOutline';
import {holdPhysicalCard} from './handPhysics';
import {cloneCardNode} from './cardClone';
import {PlayDropGuide} from './playDropGuide';
import {isGoblinMonster} from '../shared/goblinCards';
import { CurseSealBadge } from './curseSeal/badge';
import {pendingText} from '../shared/pendingText';
import {placeReadingHand} from './readingBoardLayout';
import {syncCardFrames,disposeCardFrames} from './cardFrame';
import {retainCardPrint} from './cardContinuity';
import {createBoardEnchantTimes,enchantTimeState,enchantTimeDescription} from './enchantTime';
import {activeEnchantmentTile} from './enchantmentView';
import {createBoardCardCounters,createCardCounter,enchantCounterValue} from './cardCounter';
import {syncCardEffects,disposeCardEffects} from './cardFinish';
import {MarketCrashPresentation} from './marketCrash/runtime';
import {AnesthesiaPresentation} from './anesthesia/runtime';
import {bindOriginTrap} from './originRite/anchors';
import {paintSpaceRiteCard,spaceRiteReason,spaceRiteSourceText,syncSpaceRiteStatus} from './spaceRiteStatus';
import {dualReadyActive} from './monster/dualReady';
import {availableDealRewards} from '../shared/starterQuests';
import { questProgressText, sortedSupplyEntries } from '../shared/cardPresentation';
import { npcPortrait } from "../shared/botNpcs";
import {prepareManaPurchase} from './manaPurchase';
import {monsterCanAttack,monsterCanTarget} from '../shared/engine';
import type {DuelLook} from '../shared/deckLook';
import {frameReward} from '../shared/avatarFrames';
import {frameLayer} from './avatarFrameArt';
import {mountFields,setFieldSkin} from './glassBoard/skin';
import {portraits,pieceArt} from './deckLookArt';
import {mountNpcReaction, disposeNpcReactions} from './npcReaction';
import {characterAppearance} from './characterAppearance';
import {SEEKER_ID} from './seekerMotion';
import {boardSeeker, disposeSeekers} from './seekerAnimation';
import {HandConditionHighlights} from './handCondition';
import {handFan} from './handFan';
import {fieldPositions,settleField} from './fieldLayout';
import {clearBiblionFx} from './biblionFx';
import {silverTypeMark} from './silverCard';
import {prepareDuel} from './duelReadiness';
// ============================================================
// LORE — board view. Renders the whole game from a GameState
// (from the viewer's perspective) and wires interaction handlers.
// All animation lives in anim.ts; this file only draws + binds.
// ============================================================
import type { CardInst, GameState, PlayerState, QuestState, Side } from "../shared/types";
import { publicDeckCollection, purchaseAllowed, freeBuyBlocked, playBlockReason, cardPlayConditionMet } from "../shared/engine";
import { MAX_MANA, FIELD_MAX, ST_MAX, effMaxMana, playCost, buyCost, effAtk, effDef, curHp, isGolem, marketStockOf } from "../shared/engine";
import { fieldFrameFor, frameFor, FRAME_BACK, sleeveUrl, DB as DBC, STARTERS, hasPassive } from "../shared/cards";
import { cardPicker, deckViewer , showControlsHelp } from "./modal";
import { artUrl, cardEl, ensureCardCompositing, prefetchZoomArt, questTile } from "./cardView";
import { bindZoom, zoomCard, setPlayOrigin } from "./anim";
import { bindInspectContext } from "./cardInspection";
import { t, getLang, esc, cardName, cardText } from "../i18n";
import { getSfxVolume, setSfxVolume } from "./sound";
import { duelUtilityGlyph } from "./loungeNavGlyphs";
import { deckBucket, refinedArt } from "./duelMaterials";
import { avatarHtml } from "./social";
import { projectBoardDOM } from './boardProjection';
import { installGameCursor } from './gameCursor';
import { createAttackAim } from './attackAim';
import { createBoardStatRise } from './statRise';
import {TrickRoomPresentation} from './trickRoom/runtime';
import {createRiftRecordWindow,recordVariant} from './riftRecordCount';

import {profileBackground, type ProfileBackground} from '../shared/profileAppearance';

// The local player's profile appearance when playing without a room snapshot.
let myPortraitBackground: ProfileBackground = 'plain';
let MY_AVATAR: string | null | undefined;
export function setMyAvatar(a?: string | null, background?: string): void { MY_AVATAR = a; myPortraitBackground = profileBackground(background); }
// The opponent avatar comes from the online profile or local NPC roster.
let OPP_AVATAR: string | null | undefined;
export function setOppAvatar(a?: string | null): void { OPP_AVATAR = a; }

// each side's equipped card-sleeve URL — used for deck/hand/set-trap backs.
// Local games use the active preset; online snapshots pin BOTH players to
// their match-start equipment, including after reconnecting.
let MY_SLEEVE = FRAME_BACK;
let localLook:DuelLook|undefined;
export function setLocalDeckLook(look?:DuelLook):void{localLook=look;}
let OPP_SLEEVE = FRAME_BACK;
export function setMySleeve(id?: string | null): void { MY_SLEEVE = sleeveUrl(id); }
// 마켓 알림이: 활성 덱 프리셋의 워치리스트 — 마켓/제시에 뜨면 은은하게 표시
let MARKET_WATCH = new Set<string>();
export function setMarketWatch(ids?: string[] | null): void { MARKET_WATCH = new Set(ids ?? []); }
/** card-back image for a pile/back that belongs to `isMe`. */
function backFor(isMe: boolean): string { return isMe ? MY_SLEEVE : OPP_SLEEVE; }

const pickBattlefieldBg = (): string => "/art/biblion/duel-table.png";

/** Eat the click that follows THIS press (capture, once) — but self-expire: a
 *  cancelled touch (scroll/palm rejection) never fires the click, and a stale
 *  swallower would silently eat the user's NEXT legitimate tap. */
function swallowNextClick(el: HTMLElement): void {
  const swallow = (ce: Event): void => { ce.stopPropagation(); ce.preventDefault(); };
  el.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => el.removeEventListener("click", swallow, { capture: true }), 500);
}

const MON_SLOTS = FIELD_MAX;
const ST_SLOTS = ST_MAX;

export interface BoardHandlers {
  onPlay(uid: string): void;
  onBlockedPlay(uid: string): void;
  /** targetUid: drag-to-attack picked the defender up front (undefined = let the engine ask). */
  onAttack(uid: string, targetUid?: string | null): void;
  /** Tried to hit the player directly while enemy monsters are still standing. */
  onBlockedAttack(): void;
  onDealRewards?(uid: string): void;
  onReorder(from: number, to: number): void;
  onChooseTarget(uid: string | null): void;
  onBuyMarket(i: number): void;
  onBuySupply(i: number): void;
  onRefresh(): void;
  onEndTurn(): void;
  onSurrender(): void;
}

export class GameView {
  private readonly curseSeals = {me:new CurseSealBadge(), opp:new CurseSealBadge()};
  private inspectionOwner?: PlayerState;
  private handConditions = new HandConditionHighlights();
  private riftContents = new Map<string, Set<string>>();
  root: HTMLElement;
  you: Side;
  h: BoardHandlers;
  logEl!: HTMLElement;
  /** battlefield art for THIS match — rolled once at construction (see pickBattlefieldBg) */
  private disposed = false;
  private marketCrash: MarketCrashPresentation;
  private cardCounters:ReturnType<typeof createBoardCardCounters>;
  private enchantTimes:ReturnType<typeof createBoardEnchantTimes>;
  private statRise: ReturnType<typeof createBoardStatRise>;
  private trickRoom:TrickRoomPresentation;
  private anesthesia:AnesthesiaPresentation;
  private disposeScene?: () => void;
  private readonly battlefieldBg = pickBattlefieldBg();

  constructor(root: HTMLElement, you: Side, h: BoardHandlers) {
    this.root = root;
    root.dataset.duelHud='gauge';root.dataset.alignedRail='true';root.dataset.buffIcons='true';
    this.you = you;
    this.h = h;
    this.cardCounters = createBoardCardCounters(root);
    this.enchantTimes = createBoardEnchantTimes(root);
    this.statRise = createBoardStatRise(root);
    this.marketCrash = new MarketCrashPresentation(root);
    this.trickRoom = new TrickRoomPresentation(root);
    this.anesthesia = new AnesthesiaPresentation(root);
    delete this.root.dataset.sceneReady;delete this.root.dataset.boardRendered;delete this.root.dataset.preloadedImages;
    this.root.dataset.tableState=typeof WebGL2RenderingContext!=='undefined'?'loading':'fallback';
    // Select projected-board CSS before inserting nodes: otherwise the browser
    // fetches legacy hidden furniture atlases during the first style pass.
    if(typeof WebGL2RenderingContext!=='undefined')this.root.classList.add('reading-board');
    this.buildSkeleton();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)void prepareManaPurchase();
    this.cleanups.push(installGameCursor(this.root));
    if(root.dataset.board03){
      root.classList.add('reading-board');
      root.dataset.tableState='glass';
      mountFields(root);
      this.cleanups.push(mountDuelFullscreen(root.querySelector<HTMLElement>('.game')!));
      installGems(root);
      const scene=import('./glassBoard/arc/scene.js').then(async ({mountArc})=>{
        if(this.disposed)return;
        const dispose=await mountArc(root);
        if(this.disposed)dispose();else this.cleanups.push(dispose);
      }).catch(error=>console.warn('[duel] Static field fallback',error));
      const flights=import('./glassBoard/flight').then(({mountCardFlights})=>{
        if(!this.disposed)this.disposeScene=mountCardFlights(root);
      }).catch(error=>console.warn('[duel] Card flight layer unavailable',error));
      const ready=Promise.all([scene,flights]).then(()=>{if(!this.disposed)root.dataset.sceneReady='true';});
      prepareDuel(root,ready);
      return;
    }
    const mount=typeof WebGL2RenderingContext!=='undefined'
      ? import('./duelScene').then(({mountDuelScene})=>{if(!this.disposed){this.disposeScene=mountDuelScene(this.root);if(this.root.dataset.tableState==='fallback')this.root.classList.remove('reading-board');}}).catch(()=>{this.root.dataset.tableState='fallback';this.root.classList.remove('reading-board');})
      : Promise.resolve();
    prepareDuel(this.root,mount);
  }

  private buildSkeleton(): void {
    this.root.innerHTML = `
      <div class="game">
        <div class="topbar">
          <div class="brand"><div class="mark"></div><h1>LORE</h1></div>
          <div class="turn-info" id="turnInfo"></div>
        </div>
        <button class="mute-fab utility-control" id="muteBtn" title="${t("game.mute")}" aria-label="${t("game.mute")}"></button>
        <button class="help-fab utility-control" id="helpBtn" title="${t("help.title")}" aria-label="${t("help.title")}">${duelUtilityGlyph('help')}<span class="hf-label">${t("help.open")}</span></button>
        <button class="giveup-btn utility-control" id="giveupBtn" title="${t("game.surrender")}" aria-label="${t("game.surrender")}">${duelUtilityGlyph('surrender')}<span class="gv-label">${t("game.surrender")}</span></button>
        <div class="stage">
          <div class="board-col">
            <div class="pcluster pcluster--opp">
              <div class="pc-side pc-side--l"></div>
              <div class="portrait portrait--opp" id="portraitOpp"></div>
              <div class="pc-side pc-side--r"><div class="opp-hand" id="oppHand"></div></div>
            </div>
            <div class="prow" id="oppRow"></div>
            <div class="mid-row">
              <div class="panel market" id="market"></div>
              <!-- turn timer + END TURN live just right of the market (with a gap) -->
              <div class="mid-aside">
                <div class="mp-clock" id="clock-opp" aria-hidden="true"></div>
                <div class="mp-clock" id="clock-me" aria-hidden="true"></div>
                <div class="end-turn-wrap"><button class="btn btn-primary" id="endBtn">${t("game.endturn")}</button></div>
              </div>
            </div>
            <div class="prow" id="meRow"></div>
            <div class="hand-area" id="handArea">
              <div class="pcluster pcluster--me">
                <div class="pc-side pc-side--l"></div>
                <div class="portrait portrait--me" id="portraitMe"></div>
                <div class="pc-side pc-side--r"><div class="hand" id="hand"></div></div>
              </div>
            </div>
          </div>
        </div>
        <!-- battle log: a left-edge drawer with a mid-left toggle tab.
             The backdrop guarantees a tap anywhere outside the drawer closes it,
             whatever is (or isn't) under the finger. -->
        <div class="log-backdrop" id="logBackdrop"></div>
        <button class="log-tab utility-control" id="logTab" title="${t("game.log")}" aria-label="${t("game.log")}">${duelUtilityGlyph('log')}<span class="log-label">${t("game.log")}</span></button>
        <div class="panel logpanel" id="logPanel">
          <div class="panel-title" id="logTitle">${t("game.log")}</div>
          <div class="log" id="log"></div>
        </div>
      </div>
      <div class="target-hint" id="targetHint" style="display:none"></div>`;
    this.logEl = this.q("log");
    this.root.querySelector(".mid-aside")!.prepend(this.q("turnInfo"));
    (this.q("endBtn") as HTMLButtonElement).onclick = () => this.h.onEndTurn();
    (this.q("giveupBtn") as HTMLButtonElement).onclick = () => this.h.onSurrender();
    // Sound control: click opens the volume slider popover.
    // (ON/OFF만 있던 것을 인게임 볼륨 조절로 확장 — 슬라이더 0 = 음소거)
    const helpBtn = this.q("helpBtn") as HTMLButtonElement;
    helpBtn.onclick = () => showControlsHelp();
    const muteBtn = this.q("muteBtn") as HTMLButtonElement;
    let lastVol = getSfxVolume() || 0.7;
    const paintMute = () => { const m = getSfxVolume() <= 0; muteBtn.innerHTML = `${duelUtilityGlyph('sound')}<span class="sound-label">${t("settings.sound")}</span><i class="mute-mark" aria-hidden="true">×</i>`; muteBtn.classList.toggle("muted", m);muteBtn.setAttribute('aria-label',t('settings.sound.volume'));muteBtn.title=t('settings.sound.volume'); };
    const volPop = document.createElement("div");
    volPop.className = "vol-pop";
    volPop.innerHTML = `<input type="range" min="0" max="100" step="5" aria-label="${t('settings.volume')}">`;
    muteBtn.insertAdjacentElement("afterend", volPop);
    const volRange = volPop.querySelector("input") as HTMLInputElement;
    volRange.value = String(Math.round(getSfxVolume() * 100));
    volRange.oninput = () => {
      const v = Number(volRange.value) / 100;
      if (v > 0) lastVol = v;
      setSfxVolume(v);
      paintMute();
    };
    let volOpen = false;
    const setVolOpen = (o: boolean) => { volOpen = o; volPop.classList.toggle("open", o); };
    muteBtn.onclick = (e) => { e.stopPropagation(); volRange.value = String(Math.round(getSfxVolume() * 100)); setVolOpen(!volOpen); };
    volPop.onclick = (e) => e.stopPropagation();
    // double-click the button = quick mute/unmute (기존 동작 유지)
    muteBtn.ondblclick = () => { if (getSfxVolume() > 0) { lastVol = getSfxVolume(); setSfxVolume(0); } else { setSfxVolume(lastVol || 0.7); } volRange.value = String(Math.round(getSfxVolume() * 100)); paintMute(); };
    const closeVolPop = (): void => { if (volOpen) setVolOpen(false); };
    document.addEventListener("click", closeVolPop);
    this.cleanups.push(() => document.removeEventListener("click", closeVolPop));
    paintMute();
    // battle log — CLOSED by default; a mid-left edge tab opens the drawer.
    // Once opened it stays open (state persisted in localStorage).
    const gameEl = this.root.querySelector(".game") as HTMLElement;
    // hand the pre-rolled battlefield to CSS (the .game background renders it
    // full-viewport under a thin dark readability overlay — see game.css)
    gameEl.style.setProperty("--battlefield-bg", `url("${this.battlefieldBg}")`);
    let logOpen = false;
    try { logOpen = localStorage.getItem("lore_log_open") === "1"; } catch { /* ignore */ }
    const applyLog = () => {
      gameEl.classList.toggle("log-open", logOpen);
      this.q("logTab").classList.toggle("on", logOpen);
      this.q("logTab").setAttribute("aria-expanded",String(logOpen));
    };
    const setLog = (open: boolean) => {
      if (logOpen === open) return;
      logOpen = open;
      try { localStorage.setItem("lore_log_open", logOpen ? "1" : "0"); } catch { /* ignore */ }
      applyLog();
    };
    const toggleLog = () => setLog(!logOpen);
    (this.q("logTab")).onclick = toggleLog;
    // explicit ✕ inside the panel — on a phone the drawer is a bottom sheet that
    // COVERS its own edge tab, so the tab alone left no way back out.
    const logClose = document.createElement("button");
    logClose.className = "log-close";
    logClose.id = "logClose";
    logClose.setAttribute("aria-label", "close");
    logClose.textContent = "✕";
    logClose.onclick = (e) => { e.stopPropagation(); setLog(false); };
    this.q("logPanel").appendChild(logClose);
    // tap anywhere outside the drawer closes it (phones/tablets only — on
    // desktop the log is a persistent side panel and every board click would
    // dismiss it). Two belts: a real backdrop element that swallows the tap,
    // plus a capture-phase listener for anything that renders above it.
    const backdrop = this.q("logBackdrop");
    const eatOutside = (e: Event): void => {
      if (!document.body.contains(this.root)) return;   // screen was swapped
      if (!logOpen || !GameView.isDrawerLog()) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("#logPanel") || el?.closest("#logTab")) return;
      e.preventDefault(); e.stopPropagation();
      setLog(false);
    };
    backdrop.addEventListener("pointerdown", eatOutside);
    backdrop.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("pointerdown", eatOutside, { capture: true });
    this.cleanups.push(() => document.removeEventListener("pointerdown", eatOutside, { capture: true }));
    applyLog();
    const noCtx = (e: Event): void => e.preventDefault();
    document.addEventListener("contextmenu", noCtx);
    this.cleanups.push(() => document.removeEventListener("contextmenu", noCtx));

    // ---- hand: Hearthstone-style two states. Default = COMPACT stack held to the
    // right of my portrait; clicking it EXPANDS the hand large at bottom-center.
    // Clicking anywhere outside the expanded hand collapses it back. ----
    const collapse = (e: PointerEvent) => {
      if (!document.body.contains(this.root)) return;      // screen was swapped
      if (!this.handOpen || this.root.classList.contains('choosing-discard')) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("#hand") || el?.closest(".zoom-overlay") || el?.closest(".tutorial-tour-coach")) return; // zoom close ≠ hand close
      this.setHandOpen(false);
    };
    document.addEventListener("pointerdown", collapse, { capture: true });
    this.cleanups.push(() => document.removeEventListener("pointerdown", collapse, { capture: true }));

    // A press ANYWHERE on the compact stack expands it. This lives on the
    // container (not just the cards) because the invisible hit-pad — and the
    // lowest card's own stacking order — used to swallow the press on card #0.
    const handEl = this.q("hand");
    handEl.addEventListener("pointerdown", (e) => {
      // Card presses must reach bindHandCard: the same gesture can expand AND
      // drag. Only empty hit-pad presses are handled by the container.
      if (this.handOpen || (e.target as Element)?.closest('.card')) return;
      e.stopPropagation();
      this.setHandOpen(true);
      swallowNextClick(handEl);
    }, { capture: true });
    // Re-measure compact and expanded hand steps after responsive sizing.
    this.onLayout = () => {this.layoutHand();this.layoutOpponentHand();if(this.root.dataset.board03)projectBoardDOM(this.root);};
    window.addEventListener("lore:layout", this.onLayout);
  }

  /** The log is an overlay drawer (not a persistent side panel) below 860px. */
  private static drawerMq: MediaQueryList | null =
    typeof matchMedia === "function" ? matchMedia("(max-width: 860px), (pointer: coarse)") : null;
  private static isDrawerLog(): boolean { return !!GameView.drawerMq?.matches; }

  private onLayout: ((e: Event) => void) | null = null;
  /** document/mediaQuery listeners installed by buildSkeleton — the SPA swaps
   *  screens by replacing innerHTML, so anything global MUST be detached here
   *  or it stacks per match (and retains the whole board DOM via closures). */
  private cleanups: Array<() => void> = [];
  /** Detach the window/document-level listeners this view installed. */
  destroy(): void {
    this.disposed = true;
    this.curseSeals.me.dispose();
    this.curseSeals.opp.dispose();
    disposeCardEffects(this.root);disposeCardFrames(this.root);
    disposeSeekers(this.root); disposeNpcReactions(this.root);
    this.cancelHandDrag?.();
    this.playGuide?.destroy();
    this.disposeScene?.();
    this.trickRoom.dispose();
    this.anesthesia.dispose();
    this.cardCounters.dispose();
    this.enchantTimes.dispose();
    this.statRise.dispose();
    this.marketCrash.dispose();
    this.handConditions.dispose();
    clearBiblionFx(true);
    if (this.onLayout) window.removeEventListener("lore:layout", this.onLayout);
    for (const fn of this.cleanups.splice(0)) { try { fn(); } catch { /* already gone */ } }
  }

  private handOpen = false;
  private handDock: { parent: Node; next: Node | null } | null = null;
  private playGuide: PlayDropGuide | null = null;
  private cancelHandDrag: (() => void) | null = null;
  private physicalHandUid: string | null = null;
  setHandOpen(open: boolean): void {
    if (this.handOpen === open) return;
    this.handOpen = open;
    const game = this.root.querySelector<HTMLElement>(".game");
    const hand = this.root.querySelector<HTMLElement>("#hand");
    // Keep the expanded hand outside the stage stacking context, so summon
    // prints mounted on body cannot cover it. Preserve the live card nodes and
    // their pointer handlers; compact mode returns to the original layout.
    if (open && game && hand?.parentNode) {
      this.handDock = { parent: hand.parentNode, next: hand.nextSibling };
      game.append(hand);
    } else if (!open && hand && this.handDock) {
      this.handDock.parent.insertBefore(hand, this.handDock.next);
      this.handDock = null;
    }
    game?.classList.toggle("hand-open", open);
    this.layoutHand();
    const board=this.root.closest<HTMLElement>('.reading-board');
    if(board && !board.dataset.board03)placeReadingHand(board);
  }

  private q(id: string): HTMLElement { return this.root.querySelector("#" + id) as HTMLElement; }

  /** Append a compact event icon to the topbar rail (glanceable history when the log is closed). */
  pushIcon(kind: string): void {
    const map: Record<string, [string, string]> = {
      summon: ["🐾", ""], attack: ["⚔", ""], destroy: ["💥", "dmg"], buy: ["🛒", "gold"],
      draw: ["🃏", ""], playSpell: ["✨", ""], trapReveal: ["⚡", "dmg"], heal: ["✚", "good"], hitme: ["🩸", "dmg"],
    };
    const m = map[kind]; if (!m) return;
    const rail = this.root.querySelector("#iconRail"); if (!rail) return;
    const chip = document.createElement("span");
    chip.className = "rail-ico" + (m[1] ? " " + m[1] : "");
    chip.textContent = m[0];
    rail.appendChild(chip);
    while (rail.children.length > 18) rail.removeChild(rail.firstChild as Node);
    requestAnimationFrame(() => chip.classList.add("in"));
  }

  /** Playback marker only — input is NEVER locked (the player can always act;
   *  acting fast-forwards whatever is still animating). */
  setPlaying(on: boolean): void {
    (this.root.querySelector(".game") as HTMLElement | null)?.classList.toggle("fx-playing", on);
  }

  private turnSnapshot = -1;
  private endingTurn = false;
  beginEndTurn(): void {
    this.endingTurn = true;
    this.root.dataset.readingTurn = 'opponent';
    this.q('endBtn').querySelector('.end-turn-label')!.textContent = t("duel.enemyLabel");
    (this.q('endBtn') as HTMLButtonElement).disabled = true;
  }
  /** Logical ownership changes immediately, independently of visual playback. */
  syncTurn(g: GameState, newPracticeScene = false): void {
    // A new tutorial exercise is a different local game, not a stale duel snapshot.
    if(newPracticeScene){this.turnSnapshot=-1;this.endingTurn=false;}
    if(g.turn < this.turnSnapshot)return;
    this.turnSnapshot=g.turn;
    this.anesthesia.advanceTurn(g.turn);
    this.endingTurn=false;
    this.root.dataset.readingTurn=g.cur===this.you&&!g.over?'player':'opponent';
  }

  /** Present a reducer draw before its triggered effects; all other zones stay on the old board. */
  presentDrawHand(g:GameState,player:Side,cards:CardInst[]):void{
    const p={...g.players[player],hand:cards};
    if(player===this.you)this.renderHand(g,p,g.cur===this.you&&!g.over);
    else this.renderOpponentHand(p);
  }
  private renderOpponentHand(opp:PlayerState):void{
    // opponent hand (face-down): straight upright stack held to the right of their
    // portrait. Overlap tightens as the count grows so the RIGHT edge stays put.
    const oh = this.q("oppHand");
    // Online UIDs are opaque hand-slot IDs, not hidden card identities. Reuse
    // their native backs (and animated sleeve canvases) across snapshots.
    const old = new Map([...oh.querySelectorAll<HTMLElement>(':scope > .card--back')].map(el => [el.dataset.uid, el]));
    const keep = new Set(opp.hand.map(c => c.uid));
    for (const [uid, node] of old) if (!keep.has(uid!)) node.remove();
    const n = opp.hand.length;
    for (let i = 0; i < n; i++) {
      const uid = opp.hand[i].uid;
      const cb = old.get(uid) ?? document.createElement("div");
      if (!old.has(uid)) { cb.className = "card--back"; cb.dataset.uid = uid; }
      if (cb.dataset.handSleeve !== OPP_SLEEVE) {
        cb.style.backgroundImage = `url(${OPP_SLEEVE})`;
        cb.dataset.handSleeve = OPP_SLEEVE;
      }
      // A completed play/exile can leave its old slot hidden until this render.
      // Restoring it is essential when a redacted slot now holds another card.
      if (cb.style.visibility) cb.style.visibility = '';
      const z = String(n-i);
      if (cb.style.zIndex !== z) cb.style.zIndex = z;
      if (oh.children[i] !== cb) oh.insertBefore(cb, oh.children[i] ?? null);
    }
    let cnt = oh.querySelector<HTMLElement>(':scope > .opp-hand-count');
    if (n > 0) {
      if (!cnt) { cnt = document.createElement("div"); cnt.className = "opp-hand-count"; oh.appendChild(cnt); }
      if (cnt.textContent !== String(n)) cnt.textContent = String(n);
    } else cnt?.remove();
    this.layoutOpponentHand();
  }

  render(g: GameState, healthPresented:ReadonlySet<string>=new Set(), animate=true): Promise<void> {
    syncCardEffects(g,this.you);syncCardFrames(g,this.you);
    // Contact callbacks own battle damage. Capture the value they actually
    // printed before replacing the row, including endurance and recovery.
    const shownHealth=new Map<string,number>();
    for(const node of this.root.querySelectorAll<HTMLElement>('.zone-mon .card[data-uid]')){
      if(!healthPresented.has(node.dataset.uid!))continue;
      const label=node.querySelector('.ad-def .seal-value');
      const hp=label?Number(label.textContent):NaN;
      if(Number.isFinite(hp))shownHealth.set(node.dataset.uid!,hp);
    }
    this.trickRoom.finish();
    const fieldBefore=fieldPositions(this.root);
    const readyPiles=new Set([...this.root.querySelectorAll('.pile--3d-ready')].map(el=>el.id));
    const oldCards=new Map([...this.root.querySelectorAll<HTMLElement>('.card[data-uid]')].map(el=>[el.dataset.uid,{width:el.offsetWidth,fonts:[...el.querySelectorAll<HTMLElement>('.seal-value')].map(e=>({text:e.textContent,font:e.style.fontSize}))}]));
    this.root.querySelector('.card-block-tip')?.remove();
    const me = g.players[this.you];
    const opp = g.players[1 - this.you];
    const myTurn = g.cur === this.you && !g.over;
    const pending = g.pending;
    if(g.turn>=this.turnSnapshot&&!this.endingTurn)this.syncTurn(g);
    // opponent's equipped sleeve (server-synced); falls back to default for bot/local games
    OPP_SLEEVE = sleeveUrl(g.sleeves?.[1 - this.you]);
    if(g.sleeves)setMySleeve(g.sleeves[this.you]);
    const mine=g.deckLooks?.[this.you]??localLook, theirs=g.deckLooks?.[1-this.you];
    setFieldSkin(this.root,'me',mine?.field??'ivory');
    setFieldSkin(this.root,'opp',theirs?.field??'onyx');

    this.q("turnInfo").innerHTML = `<span class="turn-badge"><span class="tb-label">${t("game.turn")}</span><span class="tb-num">${g.turn}</span></span><span class="turn-cur"><b>${t(myTurn ? "fx.yourturn" : "fx.oppturn")}</b></span>`;
    // refresh static labels (so a live language switch updates them)
    this.q("endBtn").innerHTML = `<span class="end-turn-label">${t(this.root.dataset.readingTurn==='player' ? "duel.endLabel" : "duel.enemyLabel")}</span>`;
    const gvl = this.q("giveupBtn").querySelector(".gv-label"); if (gvl) gvl.textContent = t("game.surrender");
    this.q("logTitle").textContent = t("game.log");
    for(const [id,key] of [['logTab','game.log'],['giveupBtn','game.surrender'],['helpBtn','help.open'],['muteBtn','settings.sound']] as const){
      const button=this.q(id);const label=button.querySelector(':scope > span:not(.duel-utility-glyph)');if(label)label.textContent=t(key);button.setAttribute('aria-label',t(key));button.setAttribute('title',t(key));
    }

    // Hearthstone-style center portraits (opp top / me bottom)
    this.renderPortrait(this.q("portraitOpp"), opp, false, g.portraitAvatars ? g.portraitAvatars[1-this.you] : OPP_AVATAR, profileBackground(g.portraitBackgrounds?.[1-this.you]), g.medals?.[1-this.you],theirs);
    this.renderPortrait(this.q("portraitMe"), me, true, g.portraitAvatars ? g.portraitAvatars[this.you] : MY_AVATAR, profileBackground(g.portraitBackgrounds?.[this.you] ?? myPortraitBackground), g.medals?.[this.you],mine);
    this.q("portraitMe").classList.toggle("is-active", myTurn);
    this.q("portraitOpp").classList.toggle("is-active", !myTurn && !g.over);

    this.renderOpponentHand(opp);
    this.renderRow(this.q("oppRow"), g, opp, false, myTurn, pending);
    this.renderRow(this.q("meRow"), g, me, true, myTurn, pending);
    this.renderMarket(g, me, myTurn);
    this.renderHand(g, me, myTurn);

    (this.q("endBtn") as HTMLButtonElement).disabled = this.root.dataset.readingTurn!=='player' || (!!pending && pending.reason !== 'attack');

    // Warm the full-resolution art for everything enlargeable on this board, at
    // idle. A tap on a phone has no hover to hint from, so without this the
    // player waits for the master to download the first time they enlarge a
    // card. Bounded by what is actually on screen (~30 cards), de-duped for the
    // session, and skipped entirely on a metered or slow connection.
    for (const c of [...me.hand, ...me.field, ...opp.field, ...g.market, ...(g.players[g.cur].supply.filter(Boolean) as CardInst[])]) {
      if (c && c.id !== "HIDDEN") prefetchZoomArt(c.id);
    }

    // target hint banner
    const hint = this.q("targetHint");
    if (pending && pending.reason !== 'attack' && myTurn && (pending.kind === "oppMon" || pending.kind === "myMon")) {
      hint.style.display = "block";
      hint.innerHTML = `▸ ${pendingText(pending,getLang())}` + (pending.allowCancel ? ` &nbsp; <a id="cancelTarget" style="cursor:pointer">[${t("common.cancel")}]</a>` : "");
      const c = hint.querySelector("#cancelTarget") as HTMLElement | null;
      if (c) c.onclick = () => this.h.onChooseTarget(null);
    } else {
      hint.style.display = "none";
    }
    // Keep fitted text and the board plane stable across a synchronous snapshot.
    for(const el of this.root.querySelectorAll<HTMLElement>('.card[data-uid]')){
      const previous=oldCards.get(el.dataset.uid);
      if(!previous||previous.width!==el.offsetWidth)continue;
      [...el.querySelectorAll<HTMLElement>('.seal-value')].forEach((label,i)=>{
        const old=previous.fonts[i];if(old?.text===label.textContent&&old.font)label.style.fontSize=old.font;
      });
    }
    for(const id of readyPiles)this.root.querySelector(`#${id}`)?.classList.add('pile--3d-ready');
    this.cardCounters.sync(!!g.over);
    this.enchantTimes.sync(!!g.over);
    projectBoardDOM(this.root);
    this.root.dataset.boardRendered="true";
    this.anesthesia.sync(g);
    settleField(this.root,fieldBefore);
    const trick=this.trickRoom.track(g);
    const stats=this.statRise.update(g,new Set(trick.changes.map(c=>c.uid)),shownHealth,animate);
    return Promise.all([stats,this.trickRoom.present(trick)]).then(()=>{});
  }

  private questCard(q: QuestState, isMe: boolean, myTurn: boolean, pending: GameState["pending"]): HTMLElement {
    const tile = questTile(q.card,q.progress,q.runeProgress ?? 0);
    tile.tabIndex=0;tile.setAttribute("role","button");
    tile.dataset.uid = q.card.uid;
    const lang = getLang();
    const progress = q.card.id === 'Q_UNDERWORLD_DEAL'
      ? {ja: 'カウンター', ko: '카운터', en: 'Counters'}[lang] + ' ×' + q.progress
      : questProgressText(q.progress, q.card.quest?.target ?? 0, lang, q.card.id === 'Q_RUNE_SECRET' ? q.runeProgress ?? 0 : undefined);
    tile.title = `${cardName(q.card)} · ${progress} · ${cardText(q.card)}`;
    tile.setAttribute("aria-label", `${cardName(q.card)} ${progress}`);
    bindZoom(tile, q.card, undefined, progress);
    tile.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();zoomCard(q.card, undefined, progress);}};
    if (isMe && myTurn && !pending && availableDealRewards(q).length && this.h.onDealRewards) {
      const claim = {ja: '報酬を選ぶ', ko: '보상 선택', en: 'Claim reward'}[lang];
      tile.querySelector('.quest-progress')!.textContent = q.progress + ' · ' + claim;
      tile.setAttribute('aria-label', tile.getAttribute('aria-label') + ' · ' + claim);
      tile.onclick = () => this.h.onDealRewards?.(q.card.uid);
      tile.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tile.click(); } };
    }
    return tile;
  }

  /** Show committed progress even while the hand play and mana effects are still running. */
  syncQuestProgress(before: GameState, after: GameState): void {
    if (before === after) return;
    for (const side of [0, 1] as const) {
      const previous = before.players[side].quests;
      if (!previous?.length) continue;
      const isMe = side === this.you;
      const row = this.q(isMe ? "meRow" : "oppRow");
      for (const q of after.players[side].quests ?? []) {
        const old = previous.find(entry => entry.card.uid === q.card.uid);
        if (!old || (old.progress === q.progress && old.runeProgress === q.runeProgress)) continue;
        const tile = row.querySelector<HTMLElement>(`.buff-icon--quest[data-uid="${CSS.escape(q.card.uid)}"]`);
        if (tile) tile.replaceWith(this.questCard(q, isMe, after.cur === this.you && !after.over, after.pending));
      }
    }
  }

  private renderRow(row: HTMLElement, g: GameState, p: PlayerState, isMe: boolean, myTurn: boolean, pending: GameState["pending"]): void {
    const previousFaces=new Map([...row.querySelectorAll<HTMLElement>('.zone-mon > .card[data-uid]')].map(n=>[n.dataset.uid!,n]));
    const previousGrave=row.querySelector<HTMLElement>('.pile--shelf .pile-print:not([data-mana-landing]) .card');
    row.innerHTML = "";
    const onTurn = !g.over && g.cur === (g.players.indexOf(p) as Side);

    // 필드 오른쪽 더미 열: [묘지][덱] — 둘 다 정사각 타일과 "같은 폭", 높이는 카드 정상 비율
    // (폭을 타일에 맞추면 카드 비율상 한 줄보다 높아지므로 두 줄에 걸쳐 세운다.)
    const sortByCost = (cards: CardInst[]) => [...cards].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    const side=isMe?this.you:1-this.you;
    const look=g.deckLooks?.[side]??(isMe?localLook:undefined);
    const legacy=g.furnitures?.[side]??'default';
    const graveTop = p.discard[p.discard.length - 1];
    const graveArt = graveTop && graveTop.id !== "HIDDEN" ? artUrl.full(graveTop.id) : graveTop ? frameFor(graveTop.t) : null;
    const gravePile = this.pileEl(isMe ? "pile-myDisc" : "pile-oppDisc", p.discard.length, graveArt, graveTop ?? null, t("game.discard"),
      () => cardPicker(`${esc(p.name)} — ${t("game.discard")} (${p.discard.length})`, sortByCost(p.discard), () => {}, true, { browse: true, owner: p }));
    const nextGrave=gravePile.querySelector<HTMLElement>('.pile-print .card');
    if(previousGrave&&nextGrave&&previousGrave.dataset.cardId===nextGrave.dataset.cardId)retainCardPrint(previousGrave,nextGrave);
    // clicking the DECK opens the full composition (own or opponent's public aggregate)
    const collection = this.collectionOf(p, isMe);
    // my deck → also show the cards still remaining (undrawn); opponent's remaining deck is hidden
    const remaining = isMe ? [...p.deck].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)) : null;
    const deckPile = this.pileEl(isMe ? "pile-myDeck" : "pile-oppDeck", p.deck.length, backFor(isMe), null, t("game.deck"),
      () => deckViewer(`${esc(p.name)} — ${t("deck.view")}`, collection, remaining, !isMe, p));

    const grave=look?.graveyard??legacy, stand=look?.stand??legacy;
    gravePile.dataset.material=grave==='default'?'':pieceArt('graveyard',grave);
    deckPile.dataset.material=stand==='default'?'':pieceArt('stand',stand);
    const block = document.createElement("div");
    block.className = "field-block" + (isMe ? " is-mine" : " is-opp") + (onTurn ? " is-turn" : "");

    // monster zone
    const mz = document.createElement("div");
    mz.className = "zone zone-mon";
    // anySide(파괴 선택, v21): oppMon pending이라도 자신 필드의 몬스터를 고를 수 있다
    const targetableZone = !!pending && ((pending.kind === "oppMon" && (!isMe || !!(pending.data as { anySide?: boolean } | undefined)?.anySide)) || (pending.kind === "myMon" && isMe)) && myTurn;
    p.field.forEach((m, idx) => {
      // 아우라(ward): 공격 대상으로는 지정 가능하지만 마법·몬스터 "효과"의 대상은 안 됨
      // 고급 부화기(incubate): 자신의 "알"만 선택 가능
      const targetableMon = targetableZone
        && !(pending!.data?.sourceId === "FORGE" && !isGoblinMonster(m))
        && !(pending!.data?.sourceId === "S3" && m.tribe)
        && (pending!.reason !== "attack" || g.players[g.cur].field.some(a => a.uid === pending!.data?.attackerUid && monsterCanTarget(g,g.players[g.cur],a,m)))
        && !(pending!.kind === "oppMon" && !isMe && pending!.reason !== "attack" && hasPassive(m, "aura")) // 아우라는 상대 효과만 차단 — 내 카드는 내 효과로 파괴 가능
        && !(pending!.kind === "oppMon" && pending!.reason === "decayMark" && m.hatch != null) // 카운터: 알 제외
        && !(pending!.kind === "oppMon" && (pending!.reason === "destroyMon" || pending!.reason === "bounceLow") && pending!.data?.maxCost != null && m.cost > (pending!.data.maxCost as number)) // 룬 파열: 코스트 캡
        && !(pending!.kind === "myMon" && pending!.reason === "incubate" && (m.hatch ?? 0) < 1)
        && !(pending!.kind === "myMon" && pending!.reason === "chosenMage" && (m.id !== "CHOSEN_MAGE" || ((pending!.data?.fired as string[] | undefined) ?? []).includes(m.uid))) // 마법사만 발동 가능
        && !(pending!.kind === "myMon" && pending!.reason === "grantDecay" && hasPassive(m, "decay")) // 이미 부패 보유
        && !(pending!.kind === "myMon" && pending!.reason === "grantMajesty" && hasPassive(m, "majesty")) // 이미 위엄 보유
        && !(pending!.kind === "myMon" && pending!.reason === "emberBuff" && m.tribe !== "시초") // 시초의 불씨: 시초만
        && !(pending!.kind === "myMon" && pending!.reason === "golemBuff" && !isGolem(m)) // 앤티크 인핸스 매직: 골램만
        && !(pending!.kind === "myMon" && pending!.reason === "worldTree" && (m.id !== "WORLD_TREE" || (m.gcount || 0) <= 0)) // 세계수: 카운터 있는 세계수만
        && !(pending!.kind === "myMon" && (((pending!.data?.excl as string[] | undefined) ?? []).includes(m.uid))); // 지원 나팔: 이미 고른 몬스터는 중복 선택 불가
      const canAttack = isMe && myTurn && !pending && monsterCanAttack(g,p,m);
      const card = cardEl(m, { field: true, owner: p, game: g, attacker: canAttack, targetable: targetableMon, exhausted: isMe && myTurn && m.exhausted });
      const previousFace=previousFaces.get(m.uid);
      if(previousFace?.dataset.cardId===m.id)retainCardPrint(previousFace,card);
      if (dualReadyActive(m, canAttack)) card.dataset.monsterDualReady = '04';
      if (pending?.reason === "attack" && isMe && myTurn && pending.data?.attackerUid === m.uid) card.onclick = () => this.h.onChooseTarget(null);
      else if (targetableMon) card.onclick = () => this.h.onChooseTarget(m.uid);
      else if (canAttack && (!g.players[1-this.you].field.length || hasPassive(m,'boundary'))) card.onclick = () => this.h.onAttack(m.uid);
      // zoom shows the monster's CURRENT atk/hp (buffs/mods applied) — and, when damaged,
      // "현재/최대" exactly like the field tile (v29: the zoom used to show HP only,
      // so a 4/20 monster read as a healthy 20 in the view players trade off).
      bindZoom(card, { ...m, atk: effAtk(p, m, g), def: effDef(p, m) }, { now: curHp(p, m), max: effDef(p, m), turn: g.turn });
      // 드래그 = 공격(상대 몬스터/초상화로) + 내 필드 안에서는 순서 변경.
      // 예전엔 몬스터가 2체 이상일 때만 드래그가 붙어서 1체일 땐 공격 드래그가 아예 없었다.
      if (isMe && myTurn && !pending && !g.over && (canAttack || p.field.length > 1)) {
        const opp = g.players[1 - (g.players.indexOf(p) as Side)];
        this.enableMonsterDrag(card, idx, mz, {
          uid: m.uid,
          canReorder: p.field.length > 1,
          canAttack,
          oppHasMon: opp.field.length > 0,
          canPassDefenders: hasPassive(m,'ambush') || hasPassive(m,'boundary'),
          targetUids: new Set(opp.field.filter(target => monsterCanTarget(g,p,m,target)).map(target => target.uid)),
        });
      }
      mz.appendChild(card);
    });
    for (let i = p.field.length; i < MON_SLOTS; i++) mz.appendChild(this.slotEl());

    // spell/trap zone
    const sz = document.createElement("div");
    sz.className = "zone zone-st";
    ensureCardCompositing();
    const trapLabel = t("duel.setTrap");
    p.traps.forEach((t) => {
      // Generic trap icon and unknown cost preserve hidden identity for both players.
      const tile = document.createElement("div");
      tile.className = "buff-icon buff-icon--trap";
      bindOriginTrap(tile,t.card.uid);
      tile.innerHTML = `<span class="buff-frame" style="background-image:url(${fieldFrameFor('trap')})"></span><span class="buff-art" style="background-image:url(${refinedArt('trap-seal')})"></span><span class="buff-cost" aria-hidden="true"><span>?</span></span>`;
      tile.append(silverTypeMark('trap'));
      tile.title = trapLabel;
      tile.setAttribute("aria-label", trapLabel);
      // v30 카운터 배지 — 카운트다운(⏳남은 턴) / 정보상(×남은 사용 횟수).
      // 자신의 함정은 항상, 상대 함정은 발동으로 정체가 공개된 정보상만 (카운트다운은 비공개 유지)
      if (t.cnt != null && (isMe || t.card.react === "infoDealer")) {
        tile.append(createCardCounter(t.card.uid,t.card.id,'charge',t.cnt));
      }
      sz.appendChild(tile);
    });
    p.enchants.forEach((e) => {
      const time=enchantTimeState(e,g,p),lang=getLang();
      const state=time?enchantTimeDescription(time):(lang==='ja'?'永続魔法':lang==='en'?'Permanent spell':'지속 마법');
      const counterValue=enchantCounterValue(e);
      const stateText=state+(counterValue!=null?` · ${lang==='ja'?'カウンター':lang==='en'?'Counter':'카운터'} ${counterValue}`:'');
      const card=activeEnchantmentTile({enchant:e,game:g,owner:p});
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `${cardName(e.card)} ${stateText}`);
      card.title = `${cardName(e.card)} · ${stateText}`;
      card.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); zoomCard(e.card, undefined, stateText); } };
      bindZoom(card, e.card, undefined, stateText);
      sz.appendChild(card);
    });
    for (const q of p.quests ?? []) sz.appendChild(this.questCard(q, isMe, myTurn, pending));
    for (let i = p.traps.length + p.enchants.length + (p.quests?.length ?? 0); i < ST_SLOTS; i++) sz.appendChild(this.slotEl());

    // Monster zone nearest the center line: me → mon on top, opp → mon on bottom.
    const monRow = this.zoneRow(mz);
    const stRow = this.zoneRow(sz);
    monRow.dataset.label = `${t("duel.monsters")} ${p.field.length}/${MON_SLOTS}`;
    stRow.dataset.label = `${t("duel.spellsTraps")} ${p.traps.length + p.enchants.length + (p.quests?.length ?? 0)}/${ST_SLOTS}`;
    mz.setAttribute("aria-label", monRow.dataset.label);
    sz.setAttribute("aria-label", stRow.dataset.label);
    const zones = document.createElement("div");
    zones.className = "zones";
    if (isMe) zones.append(monRow, stRow); else zones.append(stRow, monRow);

    // 더미 열: 덱 → 묘지 순(바깥쪽이 묘지). 넓은 화면에선 필드 오른쪽에 세로로,
    // 좁은 화면(.board-underpile)에선 7칸 두 줄 ARABE 아래에 가로로 깔린다 — CSS만으로 전환.
    const piles = document.createElement("div");
    piles.className = "pile-col";
    piles.append(deckPile, gravePile);

    block.append(zones, piles);

    // 제외는 자기 필드 블록 바로 오른쪽 (레일이 아니라 본인 필드 옆)
    const aside = document.createElement("div");
    aside.className = "row-aside";
    const removed = (p.removed ?? []).slice().sort((a, b) => a.cost - b.cost);
    {
      const rbtn = document.createElement("button");
      rbtn.className = "rift-button";
      rbtn.id = isMe ? "rift-me" : "rift-opp";
      const previousCards = this.riftContents.get(rbtn.id);
      const previous = previousCards?.size;
      // Receiving light belongs exclusively to the actual transfer clock.
      // A rendered count delta is not a second arrival (or a CSS animation).
      this.riftContents.set(rbtn.id,new Set(removed.map(c=>c.uid)));
      rbtn.innerHTML = '<span class="rift-sprite" aria-hidden="true"></span>';
      rbtn.append(createRiftRecordWindow(removed.length, previous, isMe ? 'me' : 'opp', recordVariant(this.root.dataset.riftCountVariant)));
      rbtn.title = `${t("deck.removed")} ${removed.length}`;
      rbtn.setAttribute('aria-label', rbtn.title);
      const openRift = () => cardPicker(`${esc(p.name)} — ${t("deck.removed")} (${removed.length})`, removed, () => {}, true, { browse: true, owner: p });
      rbtn.onclick = openRift;
      bindInspectContext(rbtn, openRift);
      piles.appendChild(rbtn);
    }

    row.append(block, aside);
  }

  /** One zone line (slots only — 덱/묘지 더미는 field-block 오른쪽의 pile-col로 빠졌다). */
  private zoneRow(zone: HTMLElement): HTMLElement {
    const rowEl = document.createElement("div");
    rowEl.className = "zone-row";
    rowEl.append(zone);
    return rowEl;
  }

  /**
   * Drag & drop reordering of my own field monsters (my turn only).
   * Pointer-based so it works with mouse AND touch; a short tap still
   * clicks (attack), and the 380ms long-press zoom keeps working:
   * - drag only starts past a 14px move threshold (zoom cancels at 12px)
   * - on touch, if the long-press window already elapsed, the zoom owns
   *   the gesture and we abort instead of dragging behind the overlay.
   */
  /** Pointer drag on one of MY monsters:
   *   - sideways inside my own monster zone  → reorder (drop marker)
   *   - up toward the opponent               → ATTACK (drop on a monster, or on the
   *     enemy portrait for a direct attack)
   *  Tap attacks only an empty opposing field; a long press still zooms.
   *  Releasing away from a target cancels, so another drag can start immediately. */
  private enableMonsterDrag(
    card: HTMLElement, index: number, zone: HTMLElement,
    o: { uid: string; canReorder: boolean; canAttack: boolean; oppHasMon: boolean; canPassDefenders: boolean; targetUids: Set<string> },
  ): void {
    card.style.touchAction = "none"; // keep pointermove alive on touch
    // native HTML5 drag (e.g. of the card art <img>) fires pointercancel and
    // kills our pointer stream — suppress it so drags stay pointer-based
    card.draggable = false;
    card.addEventListener("dragstart", (e) => e.preventDefault());
    card.addEventListener("pointerdown", (e: PointerEvent) => {
      if (e.button !== 0) return;
      const isTouch = e.pointerType === "touch";
      const sx = e.clientX, sy = e.clientY, t0 = performance.now();
      let ghost: HTMLElement | null = null;
      let marker: HTMLElement | null = null;
      let aim: ReturnType<typeof createAttackAim> | null = null;
      let started = false;
      let to = index;
      let done = false;
      let mode: "reorder" | "attack" = "reorder";
      let hot: HTMLElement | null = null; // currently highlighted attack target
      let hotBounds:DOMRect|null=null;
      let releaseHot:((immediate?:boolean)=>void)|null=null;
      let releaseSource:((immediate?:boolean)=>void)|null=null;
      let finishHotImmediately=true;
      void prepareAttackTarget(card);
      // Warm the shared contour before the pointer reaches the opposing row.
      for(const target of this.root.querySelectorAll<HTMLElement>('#oppRow .zone-mon .card'))void prepareAttackTarget(target);
      let pointer={x:sx,y:sy};

      const others = (): DOMRect[] =>
        ([...zone.children] as HTMLElement[])
          .filter((el) => el.classList.contains("card") && el !== card)
          .map((el) => el.getBoundingClientRect());

      const setHot = (el: HTMLElement | null,immediate=false): void => {
        if (hot === el) return;
        hot?.classList.remove("is-atk-target");
        releaseHot?.(immediate);releaseHot=null;
        hot = el;
        hotBounds=el?.getBoundingClientRect()??null;
        hot?.classList.add("is-atk-target");
        if(hot?.classList.contains('card'))releaseHot=highlightAttackTarget(hot);
      };

      /** What is under the pointer? (the ghost is pointer-events:none so it never blocks) */
      const targetAt = (x: number, y: number): { mon: HTMLElement | null; portrait: HTMLElement | null } => {
        const el = document.elementFromPoint(x, y) as HTMLElement | null;
        let mon = el?.closest<HTMLElement>("#oppRow .zone-mon .card") ?? null;
        // Lifting must not make a stationary pointer near the original lower
        // edge lose its target. Keep the original hit area during this lock.
        if(!mon&&hot?.classList.contains('card')&&hotBounds&&x>=hotBounds.left&&x<=hotBounds.right&&y>=hotBounds.top&&y<=hotBounds.bottom)mon=hot;
        return {
          mon: mon?.dataset.uid && o.targetUids.has(mon.dataset.uid) ? mon : null,
          portrait: (el?.closest("#portraitOpp .pt-ring,#portraitOpp .pt-vitals") as HTMLElement | null) ?? null,
        };
      };

      const place = (x: number, y: number): void => {
        if (!started) return;
        pointer={x,y};
        const zr = zone.getBoundingClientRect();
        const t = o.canAttack ? targetAt(x, y) : { mon: null, portrait: null };
        // above my own monster row = aiming at the opponent
        mode = o.canAttack && (!!t.mon || !!t.portrait || (mode === "attack" && y < zr.top + zr.height*.6) || y < zr.top - 10 || (y < sy-12 && Math.abs(y-sy)>Math.abs(x-sx)*.65)) ? "attack" : "reorder";
        card.classList.toggle('is-aiming',mode==='attack');
        card.classList.toggle('is-dragging',mode==='reorder');
        if (mode === "attack") {
          releaseSource??=highlightAttackSource(card);
          if(ghost)ghost.style.display='none';
          if(!aim)aim=createAttackAim(()=>{
            if(!card.isConnected)return null;const target=targetAt(pointer.x,pointer.y),valid=!!target.mon||!!target.portrait&&(!o.oppHasMon||o.canPassDefenders);
            const a=card.getBoundingClientRect(),b=(target.mon??(target.portrait?document.querySelector('#portraitOpp .pt-ring'):null))?.getBoundingClientRect();
            return {x:a.left+a.width/2,y:a.top+a.height*.045,sourceWidth:a.width,targetWidth:b?.width,tx:b?b.left+b.width/2:pointer.x,ty:b?b.top+b.height/2:pointer.y,valid,blocked:!!target.portrait&&!valid};
          });
          if (marker) marker.style.display = "none";
          const valid=!!t.mon || (!!t.portrait && (!o.oppHasMon || o.canPassDefenders));
          setHot(valid ? t.mon ?? t.portrait : null);
          const a=card.getBoundingClientRect(),b=(t.portrait?document.querySelector('#portraitOpp .pt-ring'):hot)?.getBoundingClientRect();
          aim.update(a.left+a.width/2,a.top+a.height*.045,b?b.left+b.width/2:x,b?b.top+b.height/2:y,valid,!!t.portrait&&!valid);
          return;
        }
        aim?.remove();aim=null;
        releaseSource?.(true);releaseSource=null;
        if(!ghost){ghost=card.cloneNode(true) as HTMLElement;ghost.className=card.className+' drag-ghost';ghost.classList.remove('is-attacker','is-aiming','is-dragging');ghost.style.opacity='1';ghost.style.zIndex='135';ghost.style.width=`${card.offsetWidth}px`;ghost.style.height=`${card.offsetHeight}px`;document.body.append(ghost);}
        ghost.style.display='';ghost.style.left=`${x}px`;ghost.style.top=`${y}px`;
        setHot(null);
        if (!marker) return;
        marker.style.display = "";
        const rects = others();
        to = rects.filter((r) => x > r.left + r.width / 2).length;
        const mx = rects.length === 0 ? zr.left + 6 : to === 0 ? rects[0].left - 4 : rects[to - 1].right + 1;
        marker.style.left = `${mx - zr.left}px`;
      };

      const cleanup = (): void => {
        if(done)return;
        done = true;
        if (started) swallowNextClick(card);
        ghost?.remove(); marker?.remove(); aim?.remove();
        setHot(null,finishHotImmediately);
        releaseSource?.(finishHotImmediately);releaseSource=null;
        card.classList.remove("is-dragging", "is-aiming");
        try { if(card.hasPointerCapture(e.pointerId))card.releasePointerCapture(e.pointerId); } catch { /* detached */ }
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("blur", cleanup);
        window.removeEventListener("resize", cleanup);
        document.removeEventListener("visibilitychange", cleanup);
        window.removeEventListener("keydown", onKey);
        const idx=this.cleanups.indexOf(cleanup);if(idx>=0)this.cleanups.splice(idx,1);
      };

      const onCancel=():void=>{finishHotImmediately=false;cleanup();};
      const onKey=(ev:KeyboardEvent):void=>{if(ev.key==="Escape")onCancel();};
      const onMove = (ev: PointerEvent): void => {
        if (done || ev.pointerId !== e.pointerId) return;
        if (!started) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 14) return;
          if (isTouch && performance.now() - t0 > 340) { cleanup(); return; } // zoom overlay owns this gesture
          try { card.setPointerCapture(ev.pointerId); } catch { /* ok */ }
          started=true;
          if (o.canReorder) {
            marker = document.createElement("div");
            marker.className = "drop-marker";
            zone.appendChild(marker);
          }
        }
        place(ev.clientX, ev.clientY);
      };

      const onUp = (ev: PointerEvent): void => {
        if (done || ev.pointerId !== e.pointerId) return;
        const dragged = started;
        const t = dragged && o.canAttack ? targetAt(ev.clientX, ev.clientY) : { mon: null, portrait: null };
        const aimed = mode === "attack";
        cleanup();
        if (!dragged) return;
        if (aimed && o.canAttack) {
          const tUid = t.mon?.dataset.uid;
          if (tUid) { this.h.onAttack(o.uid, tUid); return; }               // dropped on a monster
          if (t.portrait) {                                                // dropped on the face
            if (o.oppHasMon && !o.canPassDefenders) { this.h.onBlockedAttack(); return; }
            this.h.onAttack(o.uid,null); return;
          }
          return;                                                         // no target: cancel without opening a target picker
        }
        if (o.canReorder && to !== index) this.h.onReorder(index, to);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("blur", cleanup);
      window.addEventListener("resize", cleanup);
      document.addEventListener("visibilitychange", cleanup);
      window.addEventListener("keydown", onKey);
      this.cleanups.push(cleanup);
    });
  }

  /** Full owned-card list for the deck-view button (opponent side uses only public info). */
  private collectionOf(p: PlayerState, isMe: boolean): CardInst[] {
    const fieldCards = p.field as unknown as CardInst[];
    const enchCards = p.enchants.map((e) => e.card);
    let pool: CardInst[];
    if (isMe) {
      pool = [...p.deck, ...p.hand, ...p.discard, ...fieldCards, ...p.traps.map((tr) => tr.card), ...(p.quests ?? []).map(q=>q.card), ...enchCards];
    } else {
      const ids = p.collection ?? publicDeckCollection(p);
      pool = ids.map((id, i) => { const d = DBC[id] ?? STARTERS[id]; return d ? { uid: `v_${i}`, ...d } : null; }).filter((c): c is CardInst => !!c);
    }
    return pool.filter((c) => c && c.id !== "HIDDEN").sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }

  private renderMarket(g: GameState, me: PlayerState, myTurn: boolean): void {
    // Both player fields mirror the same public row. Costs/controls use the active player.
    const owner = g.players[g.cur];
    const mk = this.q("market");
    // 재렌더로 카드 노드가 갈리면 body에 떠 있던 확인 배지는 가리킬 대상을 잃는다
    document.querySelectorAll(".buy-confirm").forEach((b) => b.remove());
    mk.innerHTML = `
      <div class="market-heading"><span>${t("duel.market")}</span></div>
      <div class="market-counter">
        <div class="market-sub market-sub--supply">
          <div class="sub-head"><button class="refresh-btn" id="refreshBtn" aria-label="${esc(t("duel.rerollFour").replace("4", String(owner.supply.length)))} · 1 ◈" aria-describedby="rerollHint"><span class="rf-ico" aria-hidden="true">⟳</span><span class="rf-cost" aria-hidden="true"><b>1</b> ◈</span></button></div>
          <div class="market-cards" id="supplyMarket"></div>
          <span class="reroll-hint" id="rerollHint">${t("duel.rerollHint").replace("4", String(owner.supply.length))}</span>
        </div>
        <div class="market-sub market-sub--fixed"><div class="market-cards" id="fixedMarket"></div></div>
      </div>`;

    // 오클릭 구매 방지: 첫 클릭 = 선택(확인 배지 표시), 같은 카드 재클릭 = 구매.
    // 빠른 더블클릭도 그대로 구매가 된다. 다른 곳 클릭/2.5초 경과 시 해제.
    let armedEl: HTMLElement | null = null;
    let armedKey = "";
    let armTimer = 0;
    // 확인 배지는 카드의 자식이 아니라 body 직속 고정 레이어다: 배지 문구가 카드
    // 폭보다 훨씬 넓어서(카드 65px vs 배지 113px) 카드 안에 두면 .market의
    // overflow:hidden에 잘리고, 카드 스태킹 컨텍스트에 갇혀 옆 카드 사이에 끼어
    // 보였다. body에 띄우면 항상 맨 앞, 절대 안 잘린다.
    const dropBadge = () => document.querySelectorAll(".buy-confirm").forEach((b) => b.remove());
    const disarm = () => {
      clearTimeout(armTimer);
      armedEl?.classList.remove("is-armed");
      dropBadge();
      armedEl = null; armedKey = "";
    };
    // Selection is immediate; a second explicit action buys. Inspection stays on right-click / hold.
    const armBuy = (card: HTMLElement, key: string, buy: () => void, _inst: CardInst) => {
      card.tabIndex=0;card.setAttribute('role','button');
      card.onclick = (e) => {
        e.stopPropagation();
        if (armedKey === key) { disarm(); buy(); return; }
        arm(card, key);
      };
      card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();card.click();}};
      const arm = (c2: HTMLElement, k: string): void => {
        disarm();
        armedEl = c2; armedKey = k;
        c2.classList.add("is-armed");
        const badge = document.createElement("button");
        badge.type="button";
        badge.onclick=e=>{e.stopPropagation();disarm();buy();};
        badge.className = "buy-confirm";
        badge.textContent = t("market.confirm");
        document.body.appendChild(badge);
        const place = (): void => {
          const r = c2.getBoundingClientRect();
          const bw = badge.offsetWidth;
          // 카드 위에 붙이되, 화면 좌우로는 절대 안 넘치게 클램프
          const x = Math.min(Math.max(r.left + r.width / 2, bw / 2 + 6), window.innerWidth - bw / 2 - 6);
          const above = r.top - 8 > badge.offsetHeight;
          badge.style.left = x + "px";
          badge.style.top = (above ? r.top - 6 : r.bottom + 6) + "px";
          badge.classList.toggle("below", !above);
        };
        place();
        armTimer = window.setTimeout(disarm, 2500);
      };
    };
    mk.onclick = () => disarm(); // 마켓 빈 곳 클릭 시 해제

    // 마켓 알림이: 덱 프리셋에 등록한 카드가 뜨면 은은한 링 + 🔔 점 표시
    const markWatch = (card: HTMLElement, id: string): void => {
      if (!MARKET_WATCH.has(id)) return;
      card.classList.add("is-watch");
      const dot = document.createElement("div");
      dot.className = "watch-dot";
      dot.textContent = "🔔";
      card.appendChild(dot);
    };

    const fixed = this.q("fixedMarket");
    g.market.forEach((c, i) => {
      const bc = buyCost(owner, c);
      const aff = myTurn && !g.pending && me.mana >= bc && purchaseAllowed(g, me, c) && !freeBuyBlocked(me, c);
      const card = cardEl(c, { size: "mkt", buyable: aff, dim: !aff, costOverride: bc }); // same size as 제시
      if(!aff)card.dataset.blockReason=!myTurn?t('play.block.turn'):g.pending?t('play.block.pending'):me.mana<bc?t('play.block.mana'):t('play.block.cond');
      if (aff) armBuy(card, "mkt" + i, () => this.h.onBuyMarket(i), c);
      // v40: 슬롯 재고 — 다 팔리면 새 카드로 교체되므로 남은 수를 보여준다
      const stock = marketStockOf(g, i);
      const st = document.createElement("div");
      st.className = "mkt-stock" + (stock <= 1 ? " mkt-stock--last" : "");
      st.textContent = `×${stock}`;
      st.title = `${t("market.stock")} ${stock}`;
      card.appendChild(st);
      markWatch(card, c.id);
      bindZoom(card, c);
      fixed.appendChild(card);
    });

    // 제시(supply): show sorted by type (monster → spell → trap), keeping the
    // ORIGINAL slot index for the buy handler; bought (null) slots render last.
    const sup = this.q("supplyMarket");
    const filled = sortedSupplyEntries(owner.supply);
    for (const { c, i } of filled) {
      const bc = buyCost(owner, c);
      const aff = myTurn && !g.pending && me.mana >= bc && purchaseAllowed(g, me, c) && !freeBuyBlocked(me, c);
      const card = cardEl(c, { size: "mkt", buyable: aff, dim: !aff, costOverride: bc });
      const stock = document.createElement("div");
      stock.className = "mkt-stock mkt-stock--single";
      stock.textContent = "×1";
      stock.title = `${t("market.stock")} 1`;
      card.appendChild(stock);
      card.dataset.supIdx = String(i);  // ORIGINAL supply index (display is sorted) — buy anim finds it by this
      if(!aff)card.dataset.blockReason=!myTurn?t('play.block.turn'):g.pending?t('play.block.pending'):me.mana<bc?t('play.block.mana'):t('play.block.cond');
      if (aff) armBuy(card, "sup" + i, () => this.h.onBuySupply(i), c);
      if (myTurn) markWatch(card, c.id); // 제시는 내 턴의 내 제시만 (상대 제시엔 표시 무의미)
      bindZoom(card, c);
      sup.appendChild(card);
    }
    for (let k = filled.length; k < owner.supply.length; k++) sup.appendChild(this.slotEl("mkt", true));

    const rb = this.q("refreshBtn") as HTMLButtonElement;
    const rtok = me.refreshTokens || 0; // 렐릭 헌터(v36): 카운터가 있으면 무료 갱신
    rb.disabled = !myTurn || !!g.pending || !!owner.refreshBlockTurn || (me.mana < 1 && rtok <= 0);
    const rbCost = rb.querySelector("b"); if (rbCost) rbCost.textContent = rtok > 0 ? `0 (${rtok})` : "1";
    rb.title=`${t("duel.rerollFour").replace("4",String(owner.supply.length))} · ${rbCost?.textContent??"1"} ◈`;
    rb.setAttribute("aria-label",rb.title);
    rb.onpointerenter = () => mk.classList.add("reroll-focus");
    rb.onpointerleave = () => mk.classList.remove("reroll-focus");
    rb.onfocus = () => mk.classList.add("reroll-focus");
    rb.onblur = () => mk.classList.remove("reroll-focus");
    rb.onclick = () => this.h.onRefresh();
    this.marketCrash.sync(g);
  }

  /** Portrait counters: health upper-left, shield lower-left, Dew upper-right, Brand lower-right. */
  private renderPortrait(el: HTMLElement, p: PlayerState, isMe: boolean, avatar: string | null | undefined, background: ProfileBackground, medal?:string|null, look?:DuelLook|null): void {
    const sd = isMe ? "me" : "opp";
    const emax = effMaxMana(p);
    const hp = Math.max(0, p.hp);
    const shield = Math.max(0, p.shield ?? 0), dew = Math.max(0, p.dew ?? 0), brand = Math.max(0, p.brand ?? 0);
    const sealCount = Math.max(0,p.curseSeals ?? 0);
    const sealLabel = {ja:'呪印',en:'Curse Seals',ko:'주인'}[getLang()];
    const oldRing=el.querySelector<HTMLElement>('.pt-ring');
    const oldPortrait=oldRing?.querySelector<HTMLCanvasElement>('.seeker-motion');
    const oldMana=el.querySelector<HTMLElement>('.pt-mana');
    const previousMax=Number(oldMana?.dataset.maximum??emax),previousMana=Number(oldMana?.dataset.mana??p.mana);
    const crystals = Array.from({ length: Math.min(MAX_MANA, Math.max(0, emax)) }, (_, i) => `<i class="mana-crystal${i < p.mana ? " is-lit" : ""}" aria-hidden="true"></i>`).join("");
    const npc = npcPortrait(avatar);
    const character = characterAppearance(avatar);
    const reward=frameReward(look?.avatarFrame);
    const frame=reward?.id??'silver';
    const retained = oldRing?.dataset.avatar === (avatar ?? '') && oldRing.dataset.background === background && oldRing.dataset.frame===frame ? oldRing : null;
    const content = document.createElement('template');
    content.innerHTML = `
      <span class="pt-vitals"><span class="pt-hp" title="HP ${hp}"><span class="pt-hp-ico">HP</span><b id="hp-${sd}">${hp}</b></span>
      </span>
      <span class="pt-ring">${retained ? '' : avatarHtml(character.id, p.name, 100)}</span>
      ${shield > 0 || dew > 0 || brand > 0 ? `<span class="pt-resources">
        ${shield > 0 ? `<span class="pt-shield" role="img" aria-label="${t('game.shield')} ${p.shield ?? 0}" title="${esc(t('game.shieldTip'))}" style="--resource-number-scale:${Math.min(.14,.32/String(p.shield ?? 0).length)}"><b id="shield-${sd}" aria-hidden="true">${shield}</b></span>` : ""}
        ${dew > 0 ? `<span class="pt-dew" role="img" aria-label="${t('game.dew')} ${p.dew ?? 0}" title="${esc(t('game.dewTip'))}" style="--resource-number-scale:${Math.min(.14,.32/String(p.dew ?? 0).length)}"><b id="dew-${sd}" aria-hidden="true">${dew}</b></span>` : ""}
        ${brand > 0 ? `<span class="pt-brand" role="img" aria-label="${esc(t('game.brand'))} ${brand}" title="${esc(t('game.brandTip').replace('{n}', String(brand)))}" style="--resource-number-scale:${Math.min(.14,.32/String(brand).length)}"><b id="brand-${sd}" aria-hidden="true">${brand}</b></span>` : ""}
      </span>` : ""}
      <span class="duel-hud">
        ${this.root.dataset.board03 ? hudArt[sd] : ""}
        <span class="pt-name">${medalHtml(medal)}<span class="pt-player-name${Array.from(p.name).length>7?' long-name':''}" title="${esc(p.name)}">${esc(p.name)}</span></span>
        <span class="pt-mana pips" data-mana="${p.mana}" data-maximum="${emax}" data-previous-maximum="${previousMax}" data-previous-mana="${previousMana}" aria-label="${t("game.mana")} ${p.mana}/${emax}"><span class="mana-readout"><b>${p.mana}</b><span class="pt-mana-max">/${emax}</span></span><span class="mana-crystals" style="--mana-rows:${Math.max(1,Math.ceil(Math.min(MAX_MANA,emax)/10))}">${crystals}</span></span>
      </span>`;
    const ring = content.content.querySelector<HTMLElement>('.pt-ring')!;
    if (retained) {
      // Detaching a native animated image can restart its clock during an HP update.
      for (const child of [...el.childNodes]) if (child!==retained) child.remove();
      while (content.content.firstChild!==ring) retained.before(content.content.firstChild!);
      ring.remove();retained.after(content.content);
    } else {
      el.replaceChildren(content.content);
      if (oldRing) disposeNpcReactions(oldRing);
      if (oldPortrait) disposeSeekers(oldRing!);
      ring.dataset.avatar = avatar ?? '';
      ring.dataset.background = background;
      ring.dataset.frame=frame;
      if(reward){
        ring.dataset.shape=reward.shape;
        ring.insertAdjacentHTML('beforeend',frameLayer(reward));
      }
      if (character.id === SEEKER_ID) {
        ring.querySelector('.avatar')!.replaceChildren(...boardSeeker(background));
      }
      else if (npc && look?.avatar && portraits[look.avatar]) {
        const img=new Image();
        img.src=portraits[look.avatar];img.alt='';img.className='deck-portrait';
        ring.querySelector('.avatar')!.replaceChildren(img);
      }
      else if (npc) mountNpcReaction(ring, npc);
    }
    this.curseSeals[sd].sync(retained ?? ring, sealCount, sealLabel);
  }

  /** MY hand — straight upright cards (no fan) in two states:
   *  - compact (default): small stack right of my portrait; overlap tightens with
   *    the card count so the RIGHT edge stays anchored ("completes to the right").
   *    Any press on it just expands the hand.
   *  - open: large, bottom-center. Click a card = zoom preview; DRAG it up = play. */
  private renderHand(g: GameState, me: PlayerState, myTurn: boolean): void {
    this.inspectionOwner = me;
    // Preserve an in-flight pointer session across authoritative board renders.
    const handEl = this.q("hand");
    const discarding = myTurn && g.pending?.reason === 'handCap';
    if (discarding) this.setHandOpen(true);
    else if(this.root.dataset.board03 && !myTurn && this.handOpen)this.setHandOpen(false);
    const old=new Map([...handEl.querySelectorAll<HTMLElement>(':scope > .card')].map(el=>[el.dataset.uid,el]));
    const keep=new Set(me.hand.map(c=>c.uid));
    for(const [uid,node] of old)if(!keep.has(uid!))node.remove();
    syncSpaceRiteStatus(this.root,g,this.you,!!discarding);
    const conditionCards:HTMLElement[]=[];
    me.hand.forEach((c, idx) => {
      const pc = playCost(c, me);
      const blocked=playBlockReason(g,this.you,c);
      const aff = myTurn && !g.pending && !blocked;
      const key=JSON.stringify([c,pc,aff,blocked,discarding,getLang(),c.id === 'STARTER_MANA' ? me.attuneBonuses : null]);
      let card=old.get(c.uid);
      if(!card||card.dataset.handSnapshot!==key){
        const next=cardEl(c,{size:'hand',owner:me,playable:aff,dim:!aff&&!discarding,costOverride:pc});
        next.dataset.handSnapshot=key;
        this.bindHandCard(next,c);
        if(card)card.replaceWith(next);
        card=next;
      }
      const spaceReason=discarding?null:spaceRiteReason(g,this.you,c);
      paintSpaceRiteCard(card,spaceReason,c);
      if(spaceReason)card.dataset.spaceRiteReason=spaceReason+" "+spaceRiteSourceText(g,this.you);
      if(!g.over && !discarding && !spaceReason && cardPlayConditionMet(g,this.you,c)===true)conditionCards.push(card);
      card.classList.remove('is-played');
      if(this.physicalHandUid===c.uid)card.classList.add('is-dragging','is-physical-dragging');
      if(!aff&&!discarding)card.dataset.blockReason=!myTurn?t('play.block.turn'):g.pending?t('play.block.pending'):me.mana<pc?t('play.block.mana'):(getLang()==='ja'?blocked?.ja:getLang()==='ko'?blocked?.ko:null)||t('play.block.cond');
      else delete card.dataset.blockReason;
      if(spaceReason)card.dataset.blockReason=card.dataset.spaceRiteReason;
      if (c.id === 'FLAME') {
        const count = me.uses.FLAME ?? 0;
        card.dataset.cardStateText = getLang() === 'ja' ? `この対戦での使用回数：${count}回` : getLang() === 'ko' ? `이번 대전 사용 횟수: ${count}회` : `Uses this duel: ${count}`;
        card.tabIndex = 0;
      }
      card.style.setProperty("--hi", String(idx));
      card.style.zIndex = String(me.hand.length - idx);
      const position=handEl.children[idx];
      if(position!==card)handEl.insertBefore(card,position??null);
    });
    this.handConditions.sync(conditionCards);
    this.layoutHand();
  }

  private layoutOpponentHand():void {
    const hand=this.q('oppHand'),cards=[...hand.querySelectorAll<HTMLElement>('.card--back')];
    const w=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--card-w-hand'))||100)*.42;
    const fan=handFan(cards.length,w,Math.min(innerWidth*.43,w*4.4));
    cards.forEach((c,i)=>{const p=fan.cards[i];c.style.width=w+'px';c.style.height=w/.64+'px';c.style.left=(fan.width/2+p.x-w/2)+'px';c.style.top=p.y+'px';c.style.transform=`rotate(${p.angle}deg)`;c.style.transformOrigin='50% 100%';});
    hand.style.width=fan.width+'px';hand.style.height=w/.64+'px';
  }

  /** Per-state overlap steps (CSS picks the var by .hand-open on .game).
   *  Measured against the REAL card width, and re-run on every layout solve —
   *  the solver's settle passes resize cards after the first render. */
  /** Re-seat the remaining cards as soon as an overflow drop is accepted. */
  reflowHand(): Promise<void> {
    const cards=[...this.q('hand').querySelectorAll<HTMLElement>(':scope > .card')];
    cards.forEach((card,i)=>{card.style.setProperty('--hi',String(i));card.style.zIndex=String(cards.length-i);});
    this.layoutHand();
    // Flush layout so these are the transitions just started by re-seating the
    // fan. Decorative CSS animations may loop forever; only await transitions.
    const hand=this.q('hand');
    void hand.offsetWidth;
    return Promise.all(hand.getAnimations({subtree:true})
      .filter(animation=>animation instanceof CSSTransition)
      .map(animation=>animation.finished.catch(()=>{}))).then(()=>{});
  }

  private layoutHand(): void {
    const handEl = this.root.querySelector("#hand") as HTMLElement | null;
    if (!handEl) return;
    const n = handEl.children.length;
    const cw = (handEl.querySelector(".card") as HTMLElement | null)?.offsetWidth || 100;
    const vw = Math.round(window.visualViewport?.width || window.innerWidth) || 960; // hidden tabs report 0
    const openStep = n <= 1 ? cw : Math.min(cw + 8, Math.max(cw * 0.42, (Math.min(vw * 0.86, 960) - cw) / (n - 1)));
    const compactStep = n <= 1 ? cw : Math.min(cw * 0.6, Math.max(cw*.16, (cw*3.4) / (n - 1)));
    const compact=handFan(n,cw,Math.min(vw*.42/.42,cw*4.4));
    const opened=handFan(n,cw,Math.min(vw*.88/.667,cw*6.3),18);
    [...handEl.children].forEach((el,i)=>{const card=el as HTMLElement;const p=compact.cards[i],o=opened.cards[i];
      card.style.setProperty('--hand-angle',`${p.angle}deg`);card.style.setProperty('--fan-x',`${p.x}px`);card.style.setProperty('--fan-y',`${p.y}px`);
      card.style.setProperty('--fan-open-angle',`${o.angle}deg`);card.style.setProperty('--fan-open-x',`${o.x}px`);card.style.setProperty('--fan-open-y',`${o.y}px`);
    });
    const overhang=(fan:ReturnType<typeof handFan>,scale:number)=>Math.max(0,...fan.cards.map(p=>(p.y+cw*.5*Math.abs(Math.sin(p.angle*Math.PI/180)))*scale));
    handEl.style.setProperty('--fan-overhang',`${overhang(compact,.42)}px`);handEl.style.setProperty('--fan-open-overhang',`${overhang(opened,.667)}px`);
    handEl.style.setProperty('--fan-width',`${compact.width}px`);handEl.style.setProperty('--fan-open-width',`${opened.width}px`);
    handEl.style.setProperty("--h-step-open", `${openStep}px`);
    handEl.style.setProperty("--h-step-compact", `${compactStep}px`);
    handEl.style.setProperty("--h-w-open", `${n ? cw + (n - 1) * openStep : 0}px`);
    handEl.style.setProperty("--h-w-compact", `${n ? cw + (n - 1) * compactStep : 0}px`);
  }

  /** Drag onto the visible board to play; return to the hand to cancel. */
  private bindHandCard(card: HTMLElement, c: CardInst): void {
    bindInspectContext(card, () => zoomCard(c, undefined, [card.dataset.cardStateText, card.dataset.spaceRiteReason].filter(Boolean).join(' · '), undefined, undefined, this.inspectionOwner));
    card.style.touchAction = "none";
    card.draggable = false;
    card.addEventListener("dragstart", (e) => e.preventDefault());
    card.addEventListener("pointerdown", (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.cancelHandDrag?.();
      const sourceRect=card.getBoundingClientRect();
      const physical=typeof DOMMatrix!=='undefined' && !(import.meta.env?.DEV && document.documentElement.dataset.handPhysics==='off');
      const sourceMatrix=physical?new DOMMatrix(getComputedStyle(card).transform):null;
      const sourceAngle=sourceMatrix?Math.atan2(sourceMatrix.b,sourceMatrix.a)*180/Math.PI:0;
      let motion:ReturnType<typeof holdPhysicalCard>|null=null;
      const outline=physical?prepareHeldOutline(card):null;
      let clearOutline:(()=>void)|null=null;
      let releasing=false;
      this.playGuide?.destroy();
      const wasOpen = this.handOpen;
      if (!wasOpen) { this.setHandOpen(true); swallowNextClick(card); }
      e.preventDefault();
      // Capture before the expansion moves the original card away from the
      // pointer. Mouse, pen and touch then follow one uninterrupted gesture.
      try { card.setPointerCapture(e.pointerId); } catch { /* detached/legacy */ }
      const sx = e.clientX, sy = e.clientY;
      const sourceWidth=card.offsetWidth,sourceHeight=card.offsetHeight;
      let ghost: HTMLElement | null = null;
      let done = false;
      let guide: PlayDropGuide | null = null;
      const destination = c.t === "mon" ? this.root.querySelector<HTMLElement>("#meRow .zone-mon") : null;
      // Gesture-space cancellation is stable even when opening/re-rendering the
      // hand moves its DOM underneath the pointer. Both types use the whole board.
      const dropBounds = () => ({left:8,right:innerWidth-8,top:24,bottom:innerHeight-8});
      const liveSource=()=>this.root.querySelector<HTMLElement>(`#hand .card[data-uid="${CSS.escape(c.uid)}"]`)??card;
      const handReturnPose=(x:number,y:number)=>{
        const source=liveSource();
        if(!source.isConnected)return {proximity:0,scale:1};
        const r=source.getBoundingClientRect();
        const distance=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
        const t=Math.min(1,distance/Math.max(28,r.width*.65));
        const proximity=1-t*t*(3-2*t);
        const m=new DOMMatrix(getComputedStyle(source).transform);
        return {proximity,scale:source.offsetWidth*Math.hypot(m.a,m.b)/(ghost?.offsetWidth||sourceWidth)};
      };
      const canDropAt = (x:number,y:number) => {
        if(physical&&handReturnPose(x,y).proximity>.55)return false;
        const r=dropBounds(),hand=this.q('hand').getBoundingClientRect();
        const upward=sy-y>=28;
        const aboveHand=y<hand.top-8;
        return (upward||aboveHand)&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
      };
      const playableNow=()=>this.root.querySelector<HTMLElement>(`#hand .card[data-uid="${CSS.escape(c.uid)}"]`)?.classList.contains('is-playable')??false;
      const game = this.root.querySelector(".game") as HTMLElement | null;

      const cleanup = (): void => {
        if (done) return;
        done = true;
        motion?.dispose();
        clearOutline?.();
        ghost?.remove();
        guide?.destroy();
        destination?.classList.remove("drop-destination", "drop-ready");
        card.classList.remove("is-dragging","is-physical-dragging");
        liveSource().classList.remove("is-dragging","is-physical-dragging");
        this.physicalHandUid=null;
        game?.classList.remove("drag-play");
        this.cancelHandDrag = null;
        try { card.releasePointerCapture(e.pointerId); } catch { /* already released */ }

        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", cleanup);
        window.removeEventListener("blur", cleanup);
        window.removeEventListener("resize", cleanup);
        document.removeEventListener("visibilitychange", cleanup);
      };
      const onMove = (ev: PointerEvent): void => {
        if (done || releasing || ev.pointerId !== e.pointerId) return;
        const aff=playableNow();
        if (!ghost) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < (e.pointerType === 'touch' ? 10 : 6)) return;
          try { card.setPointerCapture(ev.pointerId); } catch { /* ok */ }
          ghost = cloneCardNode(card);
          ghost.className = card.className + " drag-ghost drag-ghost--hand";
          ghost.classList.remove('is-played', 'is-dragging', 'tilt-live');
          // A hand card has inline z-index 0..N. That must never override the
          // drag layer: low-index cards otherwise disappear behind the board.
          ghost.style.zIndex = '135';
          ghost.style.visibility = 'visible';
          ghost.style.opacity = '1';
          // Field-sized silhouette, with hand aspect ratio and proportional seals.
          const field = this.root.querySelector<HTMLElement>("#meRow .zone-mon .card, #meRow .zone-mon .slot");
          const fieldWidth = field?.getBoundingClientRect().width || 64;
          const heldWidth = Math.min(sourceWidth * .65 * .72, fieldWidth);
          // Preserve the hand raster during 3D tilt. Only scale its projected
          // size, so lifting a small card never rebuilds the print at 80px.
          const width = physical && this.root.dataset.board03 ? sourceWidth : heldWidth;
          const height = width * sourceHeight / sourceWidth;
          ghost.style.setProperty("--cw", `${width}px`);
          ghost.style.setProperty("--ch", `${height}px`);
          ghost.style.width = `${width}px`;
          ghost.style.height = `${height}px`;
          // Text fitting stores pixel sizes on the source. Scale those too,
          // otherwise the smaller drag card inherits an oversized clipped title.
          for (const label of ghost.querySelectorAll<HTMLElement>("[style]")) {
            if (label.style.fontSize.endsWith("px")) label.style.fontSize = `${parseFloat(label.style.fontSize) * width / sourceWidth}px`;
          }
          document.body.appendChild(ghost);
          if(physical)motion=holdPhysicalCard(ghost,sourceRect,{x:sx,y:sy},sourceAngle,{width:sourceWidth*Math.hypot(sourceMatrix!.a,sourceMatrix!.b),height:sourceHeight*Math.hypot(sourceMatrix!.c,sourceMatrix!.d)},heldWidth/width);
          if(outline)clearOutline=showHeldOutline(ghost,outline);
          card.classList.add("is-dragging");
          if(motion){this.physicalHandUid=c.uid;liveSource().classList.add('is-dragging','is-physical-dragging');}
          if (aff) game?.classList.add("drag-play");
          guide = new PlayDropGuide();
          this.playGuide = guide;
          if (aff) destination?.classList.add("drop-destination");
        }
        if(motion){const home=handReturnPose(ev.clientX,ev.clientY);motion.move(ev.clientX,ev.clientY,home.scale,home.proximity);}
        else {ghost.style.left = `${ev.clientX}px`;ghost.style.top = `${ev.clientY}px`;}
        const ready = canDropAt(ev.clientX, ev.clientY);
        destination?.classList.toggle("drop-ready", ready && aff);
        ghost.classList.toggle("drop-ready", ready && aff);
        if (guide) {
          const label = !aff ? t("play.drop.blocked") : ready ? t("play.drop.release") : t("play.drop.guide");
          guide.update({...dropBounds(),x:ev.clientX,y:ev.clientY,ghostHeight:ghost.offsetHeight,card:ghost,ready:ready&&aff,blocked:!aff,label});
        }
      };
      const onUp = async (ev: PointerEvent): Promise<void> => {
        if (done || ev.pointerId !== e.pointerId) return;
        if(releasing)return;
        releasing=true;
        const dragged = !!ghost;
        const inPlayArea = canDropAt(ev.clientX, ev.clientY);
        // Where the card actually IS when you let go — the play FX continues from
        // here (and leans with the drag) instead of restarting at the hand's left
        // edge. Derived from the pointer + the ghost's own anchor (CSS .drag-ghost
        // = translate(-50%,-58%)) rather than getBoundingClientRect(), which would
        // include the ghost's scale/rotate and land a few px off.
        const gw = ghost ? ghost.offsetWidth : 0, gh = ghost ? ghost.offsetHeight : 0;
        const rel = motion ? motion.rect() : ghost ? { left: ev.clientX - gw / 2, top: ev.clientY - gh * 0.58, width: gw, height: gh } : null;
        guide?.finish();
        guide = null;
        if(motion&&!inPlayArea&&liveSource().isConnected){
          await motion.returnTo(liveSource());
          if(done)return;
        }
        cleanup();
        if (!dragged) return; // a plain primary click only opens/holds the hand
        swallowNextClick(card);
        // The highlight and submission use the same board bounds.
        if (inPlayArea) {
          if (playableNow()) {
            setPlayOrigin(rel ? { left: rel.left, top: rel.top, width: rel.width, height: rel.height, dx: ev.clientX - sx, dy: ev.clientY - sy } : null);
            if (this.root.dataset.board03) this.setHandOpen(false);
            this.h.onPlay(c.uid); // uid, not index: the DOM can lag the logical state
          } else this.h.onBlockedPlay(c.uid); // explain WHY it can't be played (popup)
        } else setPlayOrigin(null); // dropped back on the hand — don't leak a stale origin
      };
      this.cancelHandDrag = cleanup;
      // Losing capture when renderHand replaces the source does not cancel a
      // gesture. Window capture listeners retain the release; pointercancel aborts.
      window.addEventListener("pointermove", onMove, true);
      window.addEventListener("pointerup", onUp, true);
      window.addEventListener("pointercancel", cleanup);
      window.addEventListener("blur", cleanup);
      window.addEventListener("resize", cleanup);
      document.addEventListener("visibilitychange", cleanup);
    });
    card.onclick = (e) => {
      e.stopPropagation();
    };
  }

  /** Semantic pile controls and GPU fallback; duelScene supplies the 3D skin. */
  private pileEl(id: string, count: number, frame: string | null, faceCard: CardInst | null, tag: string, onOpen?: () => void): HTMLElement {
    const pile = document.createElement("div");
    pile.className = "pile" + (id.endsWith("Disc") ? " pile--shelf" : " pile--deck") + (count ? "" : " is-empty");
    pile.tabIndex = 0;
    pile.setAttribute("role", "button");
    pile.setAttribute("aria-label", `${tag} ${count}`);
    pile.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(); } };
    pile.id = id;
    pile.dataset.count = String(count);
    pile.dataset.texture = frame || FRAME_BACK;
    pile.dataset.sleeve = backFor(id.startsWith('pile-my'));
    // Only the public discard top gets a face texture. Decks use sleeve only.
    if (id.endsWith('Disc') && faceCard && faceCard.id !== 'HIDDEN') pile.dataset.face = artUrl.full(faceCard.id);
    const body = document.createElement("div");
    body.className = "pile-body";
    const shelf = id.endsWith("Disc");
    const bucket = deckBucket(count);
    pile.dataset.bucket = String(bucket);
    body.style.backgroundImage = `url(${refinedArt(shelf ? "shelf-case" : `deck-${bucket || 1}`)})`;
    if (!shelf && !count) body.style.opacity = "0.18";
    const front = document.createElement("div");
    front.className = "pile-card";
    if (count) front.style.backgroundImage = `url(${shelf && faceCard ? artUrl.full(faceCard.id) : backFor(id.startsWith('pile-my'))})`;
    else front.hidden = true;
    body.append(front); pile.append(body);
    if (shelf && faceCard && faceCard.id !== 'HIDDEN') {
      // Public discard face rendered by the same component as every real card.
      // Native face shares the board plane; it has no independent input or focus.
      const print=document.createElement('div'); print.className='pile-print'; print.setAttribute('aria-hidden','true');
      print.append(cardEl(faceCard,{size:'hand'})); pile.append(print);
    }
    const tg = document.createElement("div"); tg.className = "pile-tag"; tg.textContent = tag; pile.appendChild(tg);
    const cnt = document.createElement("div"); cnt.className = "pile-count"; cnt.textContent = String(count); pile.appendChild(cnt);
    if (onOpen) {
      pile.style.cursor = "pointer";
      pile.title = t("help.d.piles");
      pile.addEventListener("click", onOpen);
      bindInspectContext(pile, onOpen);
    }
    return pile;
  }

  private slotEl(size?: "mkt", bought?: boolean): HTMLElement {
    const s = document.createElement("div");
    s.className = "slot" + (bought ? " is-bought" : "");
    if (bought) s.dataset.label = t("market.bought"); // CSS ::after reads attr(data-label) — 언어별 표기
    if (size === "mkt") { s.style.setProperty("--cw", "var(--card-w-mkt)"); s.style.setProperty("--ch", "var(--card-h-mkt)"); }
    return s;
  }
}
