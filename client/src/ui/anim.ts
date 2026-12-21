import {hasSpecialSummon} from './summon/selection';
import {createFrameTransfer} from './summon/manaTransfer';
import {warmTransferSounds} from './summon/manaTransferSound';
import {activeEnchantmentTile,type EnchantmentContext} from './enchantmentView';
import {cancelManaRuptures} from './manaRupture/runtime';
import {cancelTribePactDefeat} from './tribePactDefeat/runtime';
import {STANDARD_FX,SPECIAL_FX} from './animationTempo';
import {prepareSummonAppearance,refreshSummonAppearance,mountSummonAppearance} from './summon/appearance';
import {defaultSummonFace,type SummonFaceFactory} from './summon/face';
import {cloneCardNode} from './cardClone';
import {isCastle} from './castleSummon/catalog';
import {cancelCastleSummons} from './castleSummon/runtime';
import {isPoisonSummon} from './poisonSummon/selection';
import {playPoisonSummon,cancelPoisonSummons} from './poisonSummon/runtime';
import {playErosion} from './erosion/runtime';
import {playGrowth} from './growth/runtime';
import type {GrowthPulse} from './growth/plan';
import {findOriginTrap} from './originRite/anchors';
import {playOriginRite,cancelOriginRites} from './originRite/runtime';
import type {OriginRiteReaction} from '../shared/types';
import {playSoulHarvest,cancelSoulHarvest,warmSoulHarvest} from './soulHarvest/runtime';
import {createDungeonFloor,warmDungeonFloor} from './dungeonFloor/runtime';
export {warmDungeonFloor};
import {playCurse,cancelCurse,warmCurse} from './curse/runtime';
export {warmCurse};
import {playReverse,warmReverse} from './reverse/runtime';
export {warmReverse};
import {playVoidShot,warmVoidShot,cancelVoidShots} from './voidShot/runtime';
export {warmVoidShot};
import {playMassacre,cancelMassacres} from './massacre/runtime';
import {playNova,warmNova} from './nova/runtime';
export {warmNova};
import {playBloodRite} from './bloodRite/runtime';
import {isWeaponmaster} from './weaponmasterSummon/selection';
import {playWeaponmasterSummon} from './weaponmasterSummon/runtime';
import {isShieldTitan} from './shieldTitanSummon/selection';
import {playShieldTitanSummon} from './shieldTitanSummon/runtime';
import {isSilenceSummon} from './silenceSummon/selection';
import {playSilenceSummon} from './silenceSummon/runtime';
import {playCounter} from './counter/runtime';
import {warmCardSurface} from './cardSurface';
import {damageNumber,portraitImpact,clearDamageFeedback} from './damageFeedback';
import {healingNumber,clearHealingFeedback} from './healingFeedback';
import {hitMonster,monsterHealth,combatVisualRect} from './monster/runtime';
import {isVoidSummon} from './voidSummon/selection';
import {playVoidSummon} from './voidSummon/runtime';
import {playHatch} from './hatchSummon/runtime';
import {isCasino} from './casinoSummon/selection';
import {playCasinoSummon,cancelCasinoSummons} from './casinoSummon/runtime';
import {isDungeon} from './dungeonSummon/selection';
import {playDungeonSummon} from './dungeonSummon/runtime';
import {prepareTaunt,cancelTaunts} from './taunt/runtime';
export {warmTaunt} from './taunt/runtime';
import {usesAssassinStrike} from './assassinAttack/model';
import {prepareEvade,cancelEvades} from './evade/runtime';
import {isVampire} from './vampireSummon/selection';
import {playVampireSummon} from './vampireSummon/runtime';
import {cancelStatusExtinctions} from './statusExtinction/runtime';
import {isDarkMerchant} from './merchant/selection';
import {playDarkMerchant,warmDarkMerchant,cancelDarkMerchants} from './merchant/runtime';
import {isAssassin} from './assassinSummon/selection';
import {playAssassinSummon} from './assassinSummon/runtime';
import {isMage} from './mageSummon/selection';
import {isMercenary} from './mercenarySummon/selection';
import {playMercenarySummon} from './mercenarySummon/runtime';
import {isGambler} from './gamblerSummon/selection';
import {isHexer} from './hexerSummon/selection';
import {isGolem} from './golem/selection';
import {playGolem} from './golem/runtime';
import {isChosenHero} from './chosenSummon/selection';
import {cancelChosenVictory} from './chosenVictory/runtime';
import {combatCard,combatPortrait} from './combatAnchor';
import {cancelDewGrants} from './dew/runtime';
import {cancelStatusGrants} from './statusGrant/runtime';
import {selectedTribeSummon} from './tribePresentation/selection';
import {playTribeSummon,cancelTribeSummons} from './tribePresentation/runtime';
import {holdRiftTarget} from './riftActivity';
import {cancelTribeSynergy} from './tribeSynergy/runtime';
import type {ElementalEvent,Playback} from './elemental/runtime';
import {flyPersistentIntoSlot} from './persistentFlight';
import {playCreation,warmCreation} from './creation/runtime';
import type {VoidCrystalCast} from './voidCrystal/runtime';
import {playSpellFrame,cancelSpellFrames,warmSpellFrame,SPELL_FRAME_RATE} from './spellFrame/runtime';
import {mountTurnBanner,cancelTurnBanner} from './turnBanner';
import {isMimic,focusScale,type MimicId} from './mimic/selection';
import {playMonster,setMonsterSkip,playGutsEndurance} from './monster/runtime';
import {summonPlacement} from './summon/runtime';
import {borrowCardPrint} from './cardContinuity';
import {isVerdant} from './verdant/selection';
import {foldQuestIntoSlot,nativeQuestGhost,warmQuestPact} from './questFold';
import {getManaFormation} from './manaFormationPreview';
import {MANA_GAIN_MS,MANA_GAIN_IMPACT_MS,manaGainPose} from './manaGainTiming';
import {playNpcReaction, skipNpcReactions} from './npcReaction';
import {playSeekerLight, setSeekerSkip} from './seekerAnimation';
import {holdDrawHand,type HandLayout} from './handGeometry';
import {mountDuelOutcome,cancelDuelOutcome} from './duelOutcome';
import {reserveMonster} from './fieldLayout';
import {waitForDuel} from './duelReadiness';
// ============================================================
// LORE — animation helpers. Triggered by engine events; never
// touch game state, only the DOM.
// ============================================================
import type { CardInst, GutsSurvival } from "../shared/types";
import {silverCard} from './silverCard';
import { FRAME_BACK, DB } from "../shared/cards";
import { cardEl, questTile } from "./cardView";
import { t, getLang, cardName, onLangChange } from "../i18n";

import { sfx } from "./sound";
import { moveOnBoard } from "./boardMotion";
import { projectedPlacement } from "./boardProjection";
import {playBiblionFx,clearBiblionFx} from './biblionFx';
import {prepareManaPurchase} from './manaPurchase';
import {spend,setReadout} from './manaSpend';

export type ViewSide = "me" | "opp";

const EASE = "cubic-bezier(.4,0,.2,1)";

// ---- skippable FX time ----------------------------------------------------
// Animations must NEVER block input. When the player acts mid-playback the
// controller flips fast-forward on: every pending wait flushes instantly and
// all subsequent waits resolve immediately, so the stale batch jump-cuts to
// its end state and the player's new action plays fresh.
let fxSkip = false;
export const isFxSkipped=()=>fxSkip;
export function prepareEvasion(uid:string,side:ViewSide,success:boolean){
 return prepareEvade(fxSkip?null:combatCard(uid),{side,success});
}
export function prepareTauntActivation(uid:string){return prepareTaunt(fxSkip?null:combatCard(uid));}
const fxWaiters = new Set<() => void>();
/** Turn fast-forward on/off. Turning it on flushes every pending FX wait. */
export function setFxSkip(on: boolean): void {
  fxSkip = on; setMonsterSkip(on); setSeekerSkip(on); skipNpcReactions(on);
  if(on){clearDamageFeedback();clearHealingFeedback();cancelManaRuptures();cancelTribePactDefeat();cancelCastleSummons();cancelPoisonSummons();cancelOriginRites();cancelSoulHarvest();cancelCurse();cancelVoidShots();cancelMassacres();cancelCasinoSummons();cancelTaunts();cancelEvades();cancelStatusExtinctions();cancelDarkMerchants();cancelChosenVictory();cancelDewGrants();cancelStatusGrants();cancelTribeSummons();cancelTribeSynergy();cancelSpellFrames();clearBiblionFx();cancelDuelOutcome();cancelTurnBanner();}
  if (on) for (const r of [...fxWaiters]) r();
}
/** Timeout that resolves instantly while fast-forwarding. */
export function fxWait(ms: number): Promise<void> {
  if (fxSkip) return Promise.resolve();
  return new Promise((res) => {
    const done = (): void => { fxWaiters.delete(done); clearTimeout(t); res(); };
    const t = setTimeout(done, ms);
    fxWaiters.add(done);
  });
}
const wait = fxWait;
// raf is also flushable: a hidden tab never fires rAF, so a pending frame
// wait must still resolve the moment the player acts (fast-forward).
const raf = (): Promise<void> => {
  if (fxSkip) return Promise.resolve();
  return new Promise((r) => {
    const done = (): void => { fxWaiters.delete(done); r(); };
    fxWaiters.add(done);
    requestAnimationFrame(() => requestAnimationFrame(done));
  });
};
// ---- drag-play origin -----------------------------------------------------
// When YOU play a card by dragging it, the play FX used to start at the LEFT
// EDGE of the whole #hand element — so dragging the right-most card made the
// card "appear" from the far left and fly back. The hand card's own release
// rect (plus the drag vector) is stashed here on pointerup and consumed by the
// next play animation, so the FX continues exactly where your finger let go
// and keeps travelling in the direction you dragged.
export interface PlayOrigin {
  left: number; top: number; width: number; height: number;
  dx: number; dy: number; // drag vector (press → release)
}
let playOrigin: (PlayOrigin & { at: number }) | null = null;
export function setPlayOrigin(o: PlayOrigin | null): void {
  playOrigin = o ? { ...o, at: Date.now() } : null;
}
/** Consume the stashed drag origin (own side only, one-shot, 5s TTL). */
function takeOrigin(side: ViewSide): (PlayOrigin & { at: number }) | null {
  if (side !== "me") return null;
  const o = playOrigin;
  playOrigin = null;
  return o && Date.now() - o.at < 12000 ? o : null;
}
/** Origin rect for a hand-played card: the dragged card if we have it, else the hand. */
function fromRect(side: ViewSide, org: PlayOrigin | null): DOMRect | null {
  if (org) return new DOMRect(org.left, org.top, org.width, org.height);
  return handRect(side);
}
const presentedHandOrigins = new Map<ViewSide, DOMRect>();
/** Capture before re-seating, so even the last played card retains its origin. */
export function capturePlayHand(side:ViewSide):void {
  const rect=rectOf(side==='me'?'#hand':'#oppHand');
  if(rect)presentedHandOrigins.set(side,rect);
}
export function clearPlayHands():void {presentedHandOrigins.clear();}
const handRect = (side: ViewSide): DOMRect | null => presentedHandOrigins.get(side)??rectOf(side === "me" ? "#hand" : "#oppHand");
const rowRect = (side: ViewSide): DOMRect | null => rectOf(side === "me" ? "#meRow .zone-mon" : "#oppRow .zone-mon");
const discId = (side: ViewSide): string => (side === "me" ? "pile-myDisc" : "pile-oppDisc");
function trapZoneRect(side: ViewSide): DOMRect | null {
  const row = document.getElementById(side === "me" ? "meRow" : "oppRow");
  return (row?.querySelector(".zone-st .slot") ?? row?.querySelector(".zone-st .buff-icon"))?.getBoundingClientRect() ?? rowRect(side);
}
/** Place a node as a fixed-position floating overlay at a rect (top-left). */
function floatAt(node: HTMLElement, rect: { left: number; top: number }): HTMLElement {
  node.classList.add("fx-card-flight");
  node.style.position = "fixed";
  node.style.left = rect.left + "px";
  node.style.top = rect.top + "px";
  node.style.margin = "0";
  node.style.opacity = "1";
  node.style.zIndex = "125";
  node.style.pointerEvents = "none";
  node.style.transition = "none";
  document.body.appendChild(node);
  return node;
}
function backEl(side: ViewSide = "me"): HTMLElement {
  const d = document.createElement("div");
  d.className = "card card--back";
  const pile = document.querySelector(side === "me" ? "#pile-myDeck .pile-card" : "#pile-oppDeck .pile-card");
  d.style.backgroundImage = pile ? getComputedStyle(pile).backgroundImage : `url(${FRAME_BACK})`;
  d.style.width = "var(--card-w-hand)";
  d.style.height = "var(--card-h-hand)";
  return d;
}

/** The card takes focus across the screen, then returns to its destination.
 * All waits use the existing fast-forward mechanism; the overlay never takes input. */
async function focusCard(node: HTMLElement, side: ViewSide, mimicId?:MimicId,playbackRate=1, originPose?: DOMMatrix, shade=true): Promise<void> {
  if (fxSkip) return;
  const veil = document.createElement("div"); veil.className = "cast-veil";
  if(shade)document.body.appendChild(veil);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const w = node.offsetWidth || 100;
  const h = node.offsetHeight || 156;
  const quest=node.dataset.cardType==='quest';
  const scale = mimicId ? 180*focusScale(mimicId)/w : Math.min(innerHeight * (quest?.44:.62) / h, innerWidth * .58 / w, quest?240/w:3.4);
  // Rasterize at the reveal's final CSS size before animating. Upscaling a
  // hand-sized compositing layer makes the entire frame and its text blurry.
  const revealW=w*scale,revealH=mimicId?280*focusScale(mimicId):h*scale;
  node.style.width=`${revealW}px`;node.style.height=`${revealH}px`;
  node.style.setProperty('--cw',`${revealW}px`);node.style.setProperty('--ch',`${revealH}px`);
  node.querySelectorAll<HTMLElement>('[style]').forEach(el=>{if(el.style.fontSize.endsWith('px'))el.style.fontSize=`${parseFloat(el.style.fontSize)*scale}px`;});
  node.style.transformOrigin = "top left";
  node.classList.add("cast-reveal");
  if (originPose) {
    // Rebase the projected market/drag pose onto the larger reveal print.
    const corner = originPose.transformPoint(new DOMPoint());
    const left = corner.x / corner.w, top = corner.y / corner.w;
    node.style.left = left + 'px';
    node.style.top = top + 'px';
    node.style.transform = new DOMMatrix().translate(-left, -top).multiply(originPose)
      .scale(w / revealW, h / revealH).toString();
  } else {
    node.style.transform = reduced ? "none" : `perspective(1400px) rotateX(12deg) rotateY(-18deg) scale(${.9/scale})`;
  }
  node.classList.toggle("fx-opp-cast", side === "opp");
  try {
    await raf();
    node.style.transition = reduced ? "none" : `left ${.42/playbackRate}s cubic-bezier(.16,1,.3,1), top ${.42/playbackRate}s cubic-bezier(.16,1,.3,1), transform ${.5/playbackRate}s cubic-bezier(.16,1,.3,1)`;
    node.style.left = `${(innerWidth - w * scale) / 2}px`;
    node.style.top = `${(innerHeight - revealH) / 2 + (mimicId?(mimicId==='MIMIC_KING'||mimicId==='MIMIC_KING2'?25:-10):0)}px`;
    node.style.transform = "perspective(1400px) rotateX(0deg) rotateY(0deg) scale(1)";
    await wait((reduced ? 120 : side === "opp" ? 640 : 480)/playbackRate);
  } finally { veil.remove(); node.classList.remove("cast-reveal"); }
}
function summonDust(rect: DOMRect): void {
  if (fxSkip || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.dispatchEvent(new CustomEvent("lore:summon-dust", { detail: rect }));
}
async function landCard(node: HTMLElement, to: DOMRect, fade = false, durationScale = STANDARD_FX.durationScale): Promise<void> {
  const scale = to.width / (node.offsetWidth || 100);
  node.style.transition = `left ${.3*durationScale}s ${EASE}, top ${.3*durationScale}s ${EASE}, transform ${.3*durationScale}s ${EASE}, opacity ${.3*durationScale}s`;
  node.style.left = `${to.left}px`; node.style.top = `${to.top}px`;
  node.style.transform = `perspective(1400px) rotateX(8deg) rotateY(0deg) scale(${scale})`;
  if (fade) node.style.opacity = "0";
  await wait(310*durationScale);
}
/** Exact transformed slot in screen coordinates, including the row's perspective
 * and frame aspect correction. No bounding-box-only approximation at landing. */
export const fieldPlacement = projectedPlacement;
/** Morph the reveal into its actual field face during one continuous flight.
 * The landing face stays until the controller replaces it with the same DOM. */
async function flyIntoSlot(reveal:HTMLElement,target:HTMLElement,face:HTMLElement,heavy=false,landingSound:'summon'|'mimic'='summon'):Promise<HTMLElement> {
  if(!target.isConnected || !reveal.isConnected)return face;
  const from=reveal.getBoundingClientRect();
  const w=target.offsetWidth*2,h=target.offsetHeight*2;
  prepareSummonAppearance(face);
  floatAt(face,{left:0,top:0});face.classList.add('fx-field-ghost');
  for(const el of face.querySelectorAll<HTMLElement>('[style]'))if(el.style.fontSize.endsWith('px')&&el.parentElement){const base=parseFloat(getComputedStyle(el.parentElement).fontSize);if(base)el.style.fontSize=`${parseFloat(el.style.fontSize)/base}em`;}
  refreshSummonAppearance(face,2);
  face.style.visibility='visible';
  face.style.width=`${w}px`;face.style.height=`${h}px`;face.style.setProperty('--cw',`${w}px`);face.style.setProperty('--ch',`${h}px`);
  face.style.transformOrigin='0 0';
  const start=new DOMMatrix().translate(from.left,from.top).scale(from.width/w,from.height/h);
  const end=fieldPlacement(target,w,h);
  face.style.transform=end.toString();face.style.opacity='1';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(heavy&&isPoisonSummon(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playPoisonSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),7000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isShieldTitan(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playShieldTitanSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isSilenceSummon(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playSilenceSummon(face,{anchor:target,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isVoidSummon(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playVoidSummon(face,{anchor:target,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isCasino(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playCasinoSummon(face,{anchor:target,signal,onImpact:()=>sfx(landingSound)}),6000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isDungeon(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playDungeonSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isVampire(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playVampireSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),7000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isAssassin(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playAssassinSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isWeaponmaster(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playWeaponmasterSummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isMercenary(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.remove();
    if(!fxSkip)await boardMotionScope(signal=>playMercenarySummon(face,{anchor:target,from,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&(isMage(face.dataset.cardId)||isHexer(face.dataset.cardId)||isGambler(face.dataset.cardId))){
    face.style.visibility='hidden';reveal.remove();
    await boardMotionScope(signal=>playMonster(face,'summon',{anchor:target,signal,onImpact:()=>sfx(landingSound)}),10000);
    face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&isGolem(face.dataset.cardId)){
    face.style.visibility='hidden';reveal.style.visibility='hidden';
    if(!fxSkip)await boardMotionScope(signal=>playGolem(face,{anchor:target,from,reveal,signal,onImpact:()=>sfx(landingSound)}),10000);
    reveal.remove();face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy&&selectedTribeSummon(face.dataset.cardId)){
    face.style.visibility='hidden';
    await boardMotionScope(signal=>playTribeSummon(face,{anchor:target,from,reveal,signal,onImpact:()=>sfx(landingSound)}));
    reveal.remove();face.style.visibility='visible';if(!target.isConnected){face.remove();return face;}face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  if(heavy){
    const initial=summonPlacement(target,w,h,0,reduced,face.dataset.cardId),tempo=summonTempo(face.dataset.cardId);
    // The field print takes over at the exact bounds of the focused card.
    // Only that print travels; the enlarged hand face has finished its reveal.
    face.style.zIndex='135';
    face.style.transform=initial.toString();
    reveal.remove();
    const duration=tempo.milliseconds(reduced?80:300);
    const transfer=face.animate([{transform:start.toString()},{transform:initial.toString()}],{duration,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
    await wait(duration);transfer.cancel();
    await boardMotionScope(signal=>playMonster(face,'summon',{anchor:target,signal,onImpact:()=>sfx(landingSound)}),(isVerdant(face.dataset.cardId)||isChosenHero(face.dataset.cardId))?10000:5000);
    face.style.transform=fieldPlacement(target,w,h).toString();return face;
  }
  const rw=reveal.offsetWidth,rh=reveal.offsetHeight;
  reveal.getAnimations().forEach(a=>a.cancel());reveal.style.transition='none';reveal.style.left='0';reveal.style.top='0';reveal.style.transformOrigin='0 0';
  const oldStart=new DOMMatrix().translate(from.left,from.top).scale(from.width/rw,from.height/rh);
  const oldEnd=fieldPlacement(target,rw,rh);
  const duration=STANDARD_FX.milliseconds(reduced?120:620);
  const options:KeyframeAnimationOptions={duration,easing:'linear',fill:'both'};
  const moving=face.animate([{transform:start.toString(),opacity:0},{transform:end.toString(),opacity:1}],options);
  const old=reveal.animate([{transform:oldStart.toString(),opacity:1},{transform:oldEnd.toString(),opacity:0}],options);
  await wait(duration);
  moving.cancel();old.cancel();reveal.remove();face.style.transform=fieldPlacement(target,w,h).toString();
  if(!fxSkip)summonDust(face.getBoundingClientRect());
  return face;
}
export async function revealSpell(card: CardInst, side: ViewSide, dest: "discard" | "field" | "vanish",slotIndex?:number,deferVanish=false,crystal?:VoidCrystalCast,effect?:(node:HTMLElement)=>Promise<void>,enchantment?:EnchantmentContext): Promise<HTMLElement|null> {
  const drag = takeOrigin(side);
  const from = fromRect(side, drag); if (!from) return null;
  const node = floatAt(cardEl(card, {size:"hand"}), from);
  let held=false;
  try {
    if(card.t==='quest'&&!fxSkip)void warmQuestPact().catch(()=>{});
    const persistent=dest==='field'&&!!card.ench;
    const dark=isDarkMerchant(card.id)&&card.t==='spell';
    const crystalModule=crystal&&!fxSkip?import('./voidCrystal/runtime').catch(()=>null):null;
    if(effect&&!fxSkip)warmSoulHarvest();
    else if(dark&&!fxSkip)warmDarkMerchant();
    else if(card.id==='FLAME'&&!fxSkip)warmEmberDebt();
    else if(card.t==='spell'&&card.id!=='MARKET_CRISIS'&&!persistent&&!crystal&&!fxSkip)warmSpellFrame();
    const special=dark&&!fxSkip&&await boardMotionScope(signal=>playDarkMerchant(node,signal),10500);
    if(!special){
      const dragPose = persistent && drag ? new DOMMatrix().translate(drag.left,drag.top)
        .scale(drag.width/node.offsetWidth,drag.height/node.offsetHeight) : undefined;
      await focusCard(node,side,undefined,persistent || card.t!=='spell' ? STANDARD_FX.rate : SPELL_FRAME_RATE,dragPose,!persistent);
      if(effect){await parkQuickSpell(node,side);await effect(node);}
      else if(crystal&&crystalModule&&!fxSkip)await boardMotionScope(async signal=>{const module=await crystalModule;if(!module||signal.aborted)return false;return module.playVoidCrystal(node,card,side,crystal,signal);},10500);
      else if(card.t==='spell'&&card.id!=='MARKET_CRISIS'&&!persistent&&card.id!=='FORBIDDEN'&&card.id!=='FLAME'&&!fxSkip)await boardMotionScope(signal=>playSpellFrame(node,signal),6500);
    }
    const to = dest === "discard" ? rectOf("#" + discId(side)) : trapZoneRect(side);
    if (to && dest === "field" && (card.ench || card.t === "quest")) {
      const zone=document.querySelector(side==='me'?'#meRow .zone-st':'#oppRow .zone-st');
      const target=(slotIndex==null?zone?.querySelector('.slot'):zone?.children[Math.min(slotIndex,zone.children.length-1)]) as HTMLElement|null;
      if(target){
        if(card.t==='quest'){
          const face=questTile(card);
          if(!fxSkip&&await boardMotionScope(signal=>foldQuestIntoSlot(node,target,face,signal),8500))return face.parentElement;
          // Interrupted or unavailable renderer: preserve the native placed card.
          if(!target.isConnected)return null;
          return nativeQuestGhost(target,face);
        }
        const face=activeEnchantmentTile(enchantment??{enchant:{card,turns:card.val??1,bornTurn:0},game:{turn:0},owner:{tribesFired:[]}});
        if(!fxSkip&&await boardMotionScope(signal=>flyPersistentIntoSlot(node,target,face,signal),6500))return face.parentElement;
        if(!target.isConnected)return null;
        return nativeQuestGhost(target,face);
      }
    } else if (dest === "discard") {if(deferVanish&&!fxSkip){if(card.id==='FORBIDDEN')await parkForbiddenSpell(node);else await parkQuickSpell(node,side);held=true;return node;}await landOnShelf(node,side);}
    else if(dest === "vanish") {
      if(deferVanish&&!fxSkip){await parkQuickSpell(node,side);held=true;return node;}
      await absorbIntoRift(node,side);
    }
    else if (to) await landCard(node, to, true);
    if (dest === "discard") pileFlash(discId(side));
  } finally { if(!held)node.remove(); }
  return null;
}
function summonTempo(id:string|undefined){
 return hasSpecialSummon(id)?SPECIAL_FX:STANDARD_FX;
}
/** Carry the lane's own decoded print at reveal resolution until the flight
 * meets the lifted card. The whole descent, impact and rest happen in the lane. */
export type SummonTransferPresentation={
 transfer:(flight:HTMLElement,face:HTMLElement,signal:AbortSignal)=>Promise<boolean>;
 landing?:(face:HTMLElement)=>void;
 impact:(face:HTMLElement)=>void;
 dispose:()=>void;
};
async function carrySlatePrint(face:HTMLElement,from:DOMRect,side:ViewSide,onReveal?:(node:HTMLElement)=>void,presentation:SummonTransferPresentation|null=createFrameTransfer()){
  void warmTransferSounds();
  try{await carrySlatePrintWithPresentation(face,from,side,onReveal,presentation??undefined);}finally{presentation?.dispose();}
}
async function carrySlatePrintWithPresentation(face:HTMLElement,from:DOMRect,side:ViewSide,onReveal?:(node:HTMLElement)=>void,presentation?:SummonTransferPresentation){
  const previousVisibility=face.style.visibility;
  let transferred=true;
  const flight=cloneCardNode(face);
  flight.removeAttribute('style');
  prepareSummonAppearance(flight);
  flight.classList.remove('field-resting-face');
  flight.classList.add('card--hand');
  floatAt(flight,from);
  flight.style.zIndex='135';
  const restorePrint=borrowCardPrint(face,flight);
  face.style.visibility='hidden';
  try{
    onReveal?.(flight);
    await focusCard(flight,side,undefined,STANDARD_FX.rate);
    if(!fxSkip && face.isConnected && !document.hidden){
      const w=flight.offsetWidth,h=flight.offsetHeight;
      const r=flight.getBoundingClientRect();
      const start=new DOMMatrix().translate(r.left,r.top).scale(r.width/w,r.height/h);
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      const end=summonPlacement(face,w,h,0,reduced);
      flight.style.transition='none';
      flight.style.left=flight.style.top='0';
      flight.style.transformOrigin='0 0';
      flight.style.transform=end.toString();
      const duration=STANDARD_FX.milliseconds(reduced?80:300);
      // Fade in the field lighting while the print is travelling. Compensate
      // for the reveal's larger raster so the rim meets the native shadow.
      const frame=flight.querySelector<HTMLElement>('.card-frame');
      const before=frame && getComputedStyle(frame).filter;
      refreshSummonAppearance(flight);
      if(flight.dataset.summonRest==='plain'&&!flight.dataset.monsterAura){
        flight.style.setProperty('--summon-frame-unit',2*w/face.offsetWidth+'px');
      }
      const lighting=frame && before ? frame.animate([{filter:before},{filter:getComputedStyle(frame).filter}],{duration,fill:'both'}):null;
      const transfer=presentation&&!reduced?null:flight.animate([{transform:start.toString()},{transform:end.toString()}],
        {duration,easing:'cubic-bezier(.2,.7,.3,1)',fill:'both'});
      try{
        if(presentation&&!reduced){flight.style.transform=start.toString();transferred=await boardMotionScope(signal=>presentation.transfer(flight,face,signal));}
        else await wait(duration);
      }finally{transfer?.cancel();lighting?.cancel();}
    }
  }finally{
    restorePrint();
    flight.remove();
    face.style.visibility=previousVisibility;
  }
  if(transferred && !fxSkip && face.isConnected && !document.hidden){
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)presentation?.landing?.(face);
    await boardMotionScope(signal=>playMonster(face,'summon',{signal,onImpact:()=>{sfx('summon');presentation?.impact(face);}}));
  }
}

/** Both hand plays and engine-generated summon events share this selected reveal. */
async function focusSummon(node:HTMLElement,card:CardInst,side:ViewSide):Promise<void>{
 const id=card.id;
 if(isPoisonSummon(id)){node.style.visibility='hidden';return;}
 if(isShieldTitan(id)){node.style.visibility='hidden';return;}
 if(isSilenceSummon(id)){node.style.visibility='hidden';return;}
 if(isVoidSummon(id)){node.style.visibility='hidden';return;}
 if(isCasino(id)){node.style.visibility='hidden';return;}
 if(isDungeon(id)){node.style.visibility='hidden';return;}
 if(isVampire(id)){node.style.visibility='hidden';return;}
 if(isAssassin(id)){node.style.visibility='hidden';return;}
 if(isWeaponmaster(id)){node.style.visibility='hidden';return;}
 if(isMage(id)){node.style.visibility='hidden';return;}
 // Selected hexers begin in their renderer, without a raw DOM reveal or transfer.
 if(isMercenary(id)||isHexer(id)||isGambler(id)){node.style.visibility='hidden';return;}
 if(isGolem(id)){node.style.visibility='hidden';return;}
 // Fetch the optional renderer while the unchanged hand reveal is moving.
 const module=isMimic(id)&&!fxSkip?import('./mimic/runtime').catch(()=>null):null;
 await focusCard(node,side,isMimic(id)?id:undefined,summonTempo(id).rate);
 if(!module||!isMimic(id)||fxSkip||document.hidden)return;
 await boardMotionScope(async signal=>{
  const renderer=await module;
  if(!renderer||signal.aborted)return false;
  return renderer.playMimic(node,cardEl(card,{size:'hand',fullArt:true}),id,signal);
 },16000);
}
export async function summonFromHand(card: CardInst, uid: string, side: ViewSide): Promise<void> {
  const from = fromRect(side, takeOrigin(side)); const target = byUid(uid); const to = rectOf(target);
  if (!from || !to || !target) { summonIn(uid); return; }
  if(!hasSpecialSummon(card.id)){
    await carrySlatePrint(target,from,side);
    return;
  }
  const ghost = floatAt(cardEl(card, {size:"hand",fullArt:isMimic(card.id)}), from); target.style.visibility = "hidden";
  let face:HTMLElement|undefined;
  try { await focusSummon(ghost, card, side); face=await flyIntoSlot(ghost,target,cloneCardNode(target),true,card.id==='MIMIC'?'mimic':'summon'); }
  finally { ghost.remove(); face?.remove(); target.style.visibility = ""; }
}
/** Public hand-to-shelf movement, including the end-turn overflow picker. */
export async function discardFromHand(card:CardInst,side:ViewSide):Promise<void>{
  if(fxSkip)return;
  const source=document.querySelector<HTMLElement>(`${side==='me'?'#hand .card':'#oppHand .card--back'}[data-uid="${card.uid}"]`);
  const from=source?.getBoundingClientRect()||handRect(side);if(!from)return;
  const node=floatAt(cardEl(card,{size:'hand'}),from);node.dataset.discardFlight=card.uid;
  node.style.width=`${from.width}px`;node.style.height=`${from.height}px`;node.style.setProperty('--cw',`${from.width}px`);node.style.setProperty('--ch',`${from.height}px`);
  if(source)source.style.visibility='hidden';
  try{await landOnShelf(node,side);}finally{node.remove();}
}

/** Face-down plays reveal only the sleeve, never a trap's identity. */
export async function trapSetAnim(side: ViewSide): Promise<void> {
  const from = fromRect(side, takeOrigin(side));
  const zone = document.querySelector(side === "me" ? "#meRow .zone-st" : "#oppRow .zone-st");
  const to = zone?.querySelector(".slot")?.getBoundingClientRect() ?? trapZoneRect(side);
  if (!from || !to) return;
  const node = floatAt(backEl(side), from);
  try {
    await focusCard(node, side,undefined,STANDARD_FX.rate);
    const size = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--field-card-size")) || 60;
    await landCard(node, new DOMRect(to.left, to.top, size, size * .7), true);
  } finally { node.remove(); }
}

/** A trap fired: flip it face-up at the trap zone, hold, then send to discard. */
export async function trapRevealAnim(card: CardInst, side: ViewSide, hold = 2000): Promise<void> {
  const at = trapZoneRect(side); if (!at) return;
  const node = floatAt(cardEl(card, { size: "hand" }), { left: at.left + at.width / 2 - 50, top: at.top - 10 });
  node.classList.add("trap-flip");
  await wait(hold);
  const to = rectOf("#" + discId(side));
  if (to) { node.style.transition = `left .45s ${EASE}, top .45s ${EASE}, transform .45s ${EASE}, opacity .45s`; node.style.left = to.left + "px"; node.style.top = to.top + "px"; node.style.transform = "scale(.45)"; node.style.opacity = "0"; }
  await wait(460); pileFlash(discId(side)); node.remove();
}

/** Purchases fly to the shelf; quick spells return a revealed face for effect-first playback. */
export async function buyReveal(card: CardInst, side: ViewSide, src: DOMRect | null, source?:HTMLElement|null, remaining=0,paidMana=card.cost,effect?:string,frame?:string): Promise<HTMLElement|null> {
  if(fxSkip)return null;
  const destination = card.quick ? (side === "me" ? "rift-me" : "rift-opp") : discId(side);
  const to = rectOf("#" + destination);
  if(paidMana>0){await animateManaSpend(side,paidMana,source??src);if(fxSkip)return null;}
  if (!src || !to) { sfx('buy');if(card.quick)return revealSpell(card,side,"vanish",undefined,true);pileFlash(destination); return null; }
  // The purchase is authoritative here. Free cards confirm too; payment is separate.
  sfx('buy');
  if(source){
    // Remove the last-stock face before any texture work or lift. Keep its slot
    // geometry stable until the authoritative board render replaces the market.
    source.classList.remove('is-armed');source.dataset.purchaseSource='true';
    if(remaining<=0){source.style.visibility='hidden';source.style.pointerEvents='none';source.setAttribute('aria-hidden','true');}
    else {const stock=source.querySelector('.mkt-stock');if(stock){stock.textContent=`×${remaining}`;stock.classList.toggle('mkt-stock--last',remaining<=1);}}
    if(!card.quick){
      const target=document.getElementById(destination),print=cardEl(card,{effect,frame,size:'mkt'});
      try {if(target&&await boardMotionScope(signal=>moveOnBoard({kind:'purchase',source,target,card:print,signal}),3500))return null;}
      catch { /* The projected fallback keeps the purchase pipeline alive. */ }
      if(fxSkip)return null;
    }
  }
  const node = floatAt(cardEl(card, {effect,frame, size: "mkt" }), src);
  const pose=source?fieldPlacement(source,node.offsetWidth,node.offsetHeight):new DOMMatrix().translate(src.left,src.top)
    .scale(src.width/node.offsetWidth,src.height/node.offsetHeight);
  node.style.left='0';node.style.top='0';node.style.transformOrigin='0 0';node.style.transform=pose.toString();
  let held=false;
  try {
    if(card.quick){
      // The controller owns this face until effect playback (including choices) completes.
      node.dataset.quickPhase='reveal';
      if(!fxSkip)warmSpellFrame();
      await focusCard(node,side,undefined,STANDARD_FX.rate,pose);
      if(fxSkip)return null;
      await boardMotionScope(signal=>playSpellFrame(node,signal),6500);
      if(fxSkip)return null;
      await parkQuickSpell(node,side);held=true;return node;
    }
    await raf();
    node.style.transition = `transform .26s ${EASE}`; node.style.transform = new DOMMatrix().translate(0,-22).multiply(pose).scale(1.08).toString();
    await wait(320);await landOnShelf(node,side);
  } finally {if(!held)node.remove();}
  return null;
}

/** Playback uses the old board until the controller renders the authoritative result. */
export async function animateManaSpend(side:ViewSide,amount:number,destination:HTMLElement|DOMRect|null=null,before?:number):Promise<void>{
  if(fxSkip||document.hidden||amount<=0)return;
  const tray=document.querySelector<HTMLElement>(`#portrait${side==='me'?'Me':'Opp'} .pt-mana`);
  if(!tray)return;
  const initial=before??Number(tray.dataset.mana);
  if(!Number.isFinite(initial))return;
  if(before!==undefined)setReadout(tray,initial);
  const paid=Math.min(amount,initial);
  if(paid<=0)return;
  await boardMotionScope(async signal=>{
    if(destination&&!matchMedia('(prefers-reduced-motion: reduce)').matches)await Promise.race([prepareManaPurchase(),wait(800)]);
    if(signal.aborted)return false;
    await spend(tray,side==='me'?0:1,paid,destination,1,signal);
    return !signal.aborted;
  });
}

export async function finishElementalSpell(node:HTMLElement,side:ViewSide):Promise<void>{
 try{if(node.isConnected)await landOnShelf(node,side);}finally{node.remove();}
}
export async function beginElemental(event:ElementalEvent,you:0|1,source?:HTMLElement):Promise<Playback>{
 const idle:Playback={impact:()=>Promise.resolve(),finished:Promise.resolve(),cancel(){}};
 if(fxSkip)return idle;
 const {startElemental}=await import('./elemental/runtime');if(fxSkip)return idle;
 const playback=startElemental(event,you,source);
 void boardMotionScope(async signal=>{signal.addEventListener('abort',playback.cancel,{once:true});await playback.finished;return !signal.aborted;},6500*Math.max(1,event.targets.length));
 return playback;
}
export async function berserkStrike(uid:string,targetUid:string|null,player:0|1,you:0|1,targetPlayer:0|1,onImpact:()=>void,exhaust:boolean,amount=0):Promise<void>{
 if(fxSkip)return;sfx('attack');
 const playback=await beginElemental({type:'elementalStart',group:uid,player,id:'NGA4',uid,targets:[{player:targetPlayer,uid:targetUid,amount}]},you);
 await playback.impact(0);if(!fxSkip){if(amount>0)sfx(targetUid?'impact':'facehit');onImpact();}await playback.finished;
 const source=byUid(uid);if(source&&exhaust){source.dataset.monsterBlocked='true';source.classList.remove('is-attacker');source.style.filter='grayscale(1) brightness(.57)';}
}

/** Keep the revealed source readable at the board edge while its effect resolves. */
async function parkForbiddenSpell(node:HTMLElement):Promise<void>{
 const sample=document.querySelector<HTMLElement>('.zone-mon > .card')?.getBoundingClientRect();
 const w=Math.max(32,Math.min(110,(sample?.width||innerWidth*.14)*1.15)),h=node.offsetHeight*w/node.offsetWidth;
 node.style.transition=matchMedia('(prefers-reduced-motion:reduce)').matches?'none':`left ${STANDARD_FX.milliseconds(.3)}s ${EASE},top ${STANDARD_FX.milliseconds(.3)}s ${EASE},transform ${STANDARD_FX.milliseconds(.3)}s ${EASE}`;
 node.style.left=`${(innerWidth-w)/2}px`;node.style.top=`${innerHeight*.49-h/2}px`;node.style.transform=`scale(${w/node.offsetWidth})`;
 await wait(STANDARD_FX.milliseconds(310));
}
async function parkQuickSpell(node:HTMLElement,side:ViewSide):Promise<void>{
  const row=rowRect(side),w=Math.min(92,innerWidth*.18),scale=w/node.offsetWidth;
  const h=node.offsetHeight*scale;
  node.dataset.quickPhase='resolving';
  node.style.transition=matchMedia('(prefers-reduced-motion:reduce)').matches?'none':`left ${STANDARD_FX.milliseconds(.3)}s ${EASE},top ${STANDARD_FX.milliseconds(.3)}s ${EASE},transform ${STANDARD_FX.milliseconds(.3)}s ${EASE}`;
  const left=node.dataset.cardId==='QUICK_ATTUNE' && row ? row.left+row.width*.70-w/2 : innerWidth-w-12;
  node.style.left=`${Math.max(8,Math.min(innerWidth-w-8,left))}px`;node.style.top=`${Math.max(12,Math.min(innerHeight-h-12,(row?.top??innerHeight*.5)+12))}px`;
  node.style.transform=`scale(${scale})`;
  await wait(STANDARD_FX.milliseconds(310));
}
export async function finishQuickSpell(node:HTMLElement,side:ViewSide):Promise<void>{
  try{
    node.dataset.quickPhase='exile';
    if(!node.isConnected||fxSkip)return;
    if(node.dataset.cardId==='QUICK_ATTUNE'){
      // Recovery belongs to the caster. Quietly file the used card in that player's Rift.
      const r=rectOf(side==='me'?'#rift-me':'#rift-opp');
      if(r)await landCard(node,new DOMRect(r.left+r.width/2-2,r.top+r.height/2-3,4,6),true);
    }else await absorbIntoRift(node,side);
  }finally{node.remove();}
}

function byUid(uid: string): HTMLElement | null {
  return document.querySelector(`.card[data-uid="${uid}"]`);
}
function rectOf(t: Element | string | null): DOMRect | null {
  const e = typeof t === "string" ? document.querySelector(t) : t;
  return e ? (e as Element).getBoundingClientRect() : null;
}

export function floatNum(anchor: Element | null, text: string, kind: "dmg" | "heal"): void {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "floater " + kind;
  f.textContent = text;
  f.style.left = r.left + r.width / 2 - 12 + "px";
  f.style.top = r.top + r.height / 2 - 16 + "px";
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

/** Apply the authoritative damage exactly once, including interrupted/unavailable VFX. */
export async function soulHarvest(source:HTMLElement|null,side:ViewSide,damage:number,onImpact:()=>void):Promise<void>{
 let hit=false;const impact=()=>{if(hit)return;hit=true;onImpact();if(!fxSkip&&!document.hidden)sfx('damage');};
 const target=document.querySelector<HTMLElement>(side==='me'?'#portraitMe .pt-ring':'#portraitOpp .pt-ring');
 if(target&&!fxSkip)await boardMotionScope(signal=>playSoulHarvest({source,target,damage,onImpact:impact,signal}),6500);
 if(!hit){impact();if(!fxSkip&&!document.hidden)hpFeedback(side,'dmg',damage);}
}

export function hpFeedback(side: ViewSide, kind: "dmg" | "heal", amount: number): void {
  const bar = document.getElementById("hpbar-" + side);
  const num = document.getElementById("hp-" + side);
  if (bar && kind==='dmg') { bar.classList.add("shake"); setTimeout(() => bar.classList.remove("shake"), 400); }
  if (num) { num.classList.add(kind === "dmg" ? "hp-hit" : "hp-heal"); setTimeout(() => num.classList.remove("hp-hit", "hp-heal"), 450); }
  if(kind==='heal'&&!fxSkip)healingNumber(document.querySelector<HTMLElement>(`#portrait${side==='me'?'Me':'Opp'} .pt-ring`)??combatPortrait(side),amount);
  if(kind==='dmg'&&!fxSkip){portraitImpact(side);damageNumber(document.querySelector<HTMLElement>(`#portrait${side==='me'?'Me':'Opp'} .pt-ring`)??combatPortrait(side),amount);}
}

export function pileFlash(id: string): void {
  const el = document.getElementById(id);
  if (el) { el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 500); }
}

export function summonIn(uid: string): void {
  const n = byUid(uid);
  if(n&&!fxSkip&&!hasSpecialSummon(n.dataset.cardId)){
    const side=n.closest('#oppRow')?'opp':'me';
    void carrySlatePrint(n,n.getBoundingClientRect(),side);return;
  }
  if(n&&!fxSkip)void boardMotionScope(signal=>playMonster(n,'summon',{signal}),(isShieldTitan(n.dataset.cardId)||isSilenceSummon(n.dataset.cardId)||isVoidSummon(n.dataset.cardId)||isWeaponmaster(n.dataset.cardId)||isMage(n.dataset.cardId)||isMercenary(n.dataset.cardId)||isVerdant(n.dataset.cardId)||isHexer(n.dataset.cardId)||isGolem(n.dataset.cardId))?10000:5000);
}

export function lunge(uid: string, dir: "up" | "down"): void {
  const n = byUid(uid);
  if (n) { const c = "lunge-" + dir; n.classList.add(c); setTimeout(() => n.classList.remove(c), 460); }
}

/** Physical card attack: anticipation, accelerating contact, hit stop, recoil and a settled return. */
export async function attackStrike(uid:string,targetUid:string|null,defender:ViewSide,onImpact?:()=>void,exhaust=true,contactDamage=1):Promise<void>{
  const source=combatCard(uid),target=targetUid?combatCard(targetUid):combatPortrait(defender);
  if(!source||!target||fxSkip)return;
  sfx('attack');
  let impacted=false;
  const impact=()=>{if(impacted)return;impacted=true;if(exhaust){source.dataset.monsterBlocked='true';source.classList.remove('is-attacker');}if(contactDamage>0)sfx(targetUid?'impact':'facehit');onImpact?.();};
  await boardMotionScope(async signal=>{
    if(usesAssassinStrike(source.dataset.cardId)){
      try{
        const {playAssassinStrike}=await import('./assassinAttack/runtime');
        if(signal.aborted||fxSkip)return false;
        return await playAssassinStrike(source,target,{signal,side:defender==='opp'?0:1,onImpact:impact});
      }catch(error){if(import.meta.env.DEV)console.warn('Assassin attack presentation failed',error);if(signal.aborted||fxSkip||impacted)return false;}
    }
    return playMonster(source,'attack',{target,signal,exhaust,tempo:true,side:defender==='opp'?1:-1,onImpact:impact});
  });
  if(exhaust){source.dataset.monsterBlocked='true';source.classList.remove('is-attacker');source.style.filter='grayscale(1) brightness(.57)';}
}
export function warmCombat(uid:string){
 const source=combatCard(uid);if(source)warmCardSurface(source);
}
/** A counter is presentation metadata, never another ordinary attack action. */
export async function counterStrike(uid:string,targetUid:string,onImpact?:()=>void,contactDamage=1):Promise<void>{
 const source=combatCard(uid),target=combatCard(targetUid);
 if(!source||!target||fxSkip||document.hidden)return;
 await boardMotionScope(async signal=>{
  if(signal.aborted||fxSkip)return false;
  // Let the defender receive the first hit before it starts winding up.
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches)await fxWait(160);
  if(signal.aborted||fxSkip||!source.isConnected||!target.isConnected)return false;
  return playCounter(source,target,{signal,compact:true,onLaunch:()=>sfx('attack'),onImpact:()=>{if(contactDamage>0)sfx('impact');onImpact?.();}});
 });
}
/** Starts on the attack contact callback, or on an explicit non-strike survival event. */
export async function gutsSurvive(result:GutsSurvival,side?:ViewSide):Promise<void>{
 const card=combatCard(result.uid);if(card&&!fxSkip)await boardMotionScope(signal=>playGutsEndurance(card,result,signal,side==='opp'?-1:side==='me'?1:undefined));
}
export async function monsterActivation(uid:string):Promise<void>{
 const n=combatCard(uid)??byUid(uid);if(n&&!fxSkip)await boardMotionScope(signal=>playMonster(n,'trigger',{signal,side:n.closest('#oppRow')?-1:1}));
}

export function monHeal(uid:string,amount:number,hp:number):void{
 const node=combatCard(uid);if(!node)return;
 monsterHealth(node,hp);
 if(!fxSkip)healingNumber(node,amount,()=>combatVisualRect(node));
}

export function monHit(uid:string,amount?:number,hp?:number,recoil=true):void{
 const node=combatCard(uid);if(!node)return;
 if(hp!==undefined)monsterHealth(node,hp);
 if(!fxSkip){if(recoil)hitMonster(node);if(amount!==undefined)damageNumber(node,amount,()=>combatVisualRect(node));}
}

export function monDie(uid: string, discardId: string): void {
  const n = byUid(uid);
  const from = rectOf(n);
  if (n) n.classList.add("mdie");
  setTimeout(() => { flyCardFrame(silverCard.face, from, rectOf("#" + discardId)); pileFlash(discardId); }, 200);
}

export function flyCardFrame(frame: string, from: DOMRect | null, to: DOMRect | null, dur = 420): void {
  if (!from || !to) return;
  const fly = document.createElement("div");
  fly.className = "flycard";
  fly.style.backgroundImage = `url(${frame})`;
  fly.style.width = "70px";
  fly.style.height = 70 * 1.6 + "px";
  fly.style.left = from.left + "px";
  fly.style.top = from.top + "px";
  document.body.appendChild(fly);
  requestAnimationFrame(() => {
    fly.style.transition = `left ${dur}ms cubic-bezier(.4,0,.2,1), top ${dur}ms cubic-bezier(.4,0,.2,1), opacity ${dur}ms`;
    fly.style.left = to.left + "px";
    fly.style.top = to.top + "px";
    fly.style.opacity = ".3";
  });
  setTimeout(() => fly.remove(), dur + 40);
}

/** Public reshuffle event drives the rack-to-deck flight, before draw playback. */
export async function animateReshuffle(side:ViewSide,count:number):Promise<void> {
  const prefix=side==='me'?'pile-my':'pile-opp';
  const shelf=document.getElementById(prefix+'Disc'),deck=document.getElementById(prefix+'Deck');
  if(!shelf||!deck||count<=0||fxSkip||document.hidden||typeof WebGL2RenderingContext==='undefined'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const abort=new AbortController(),cancel=()=>abort.abort();
  const cancelled=new Promise<void>(resolve=>abort.signal.addEventListener('abort',()=>resolve(),{once:true}));
  fxWaiters.add(cancel);window.addEventListener('resize',cancel,{once:true});document.addEventListener('visibilitychange',cancel,{once:true});
  const deadline=setTimeout(cancel,4300);
  try {
    sfx('shuffle');
    await Promise.race([cancelled,moveOnBoard({kind:'shuffle',source:shelf,target:deck,count,signal:abort.signal})]);
  } catch { /* Keep the state pipeline alive on an unavailable GPU/module. */ }
  finally {
    clearTimeout(deadline);cancel();fxWaiters.delete(cancel);
    window.removeEventListener('resize',cancel);document.removeEventListener('visibilitychange',cancel);
    // Presentation only. The authoritative post-action snapshot follows next.
    deck.dataset.count=String(count);shelf.dataset.count='0';
    const dc=deck.querySelector('.pile-count'),sc=shelf.querySelector('.pile-count');
    if(dc)dc.textContent=String(count);if(sc)sc.textContent='0';
  }
}

/** Native card face throughout travel and landing, with a dimensional flip. */
export async function animateDraw(handEl: HTMLElement | null, count: number, side: ViewSide = "me", options:{uids?:string[];previousHand?:HandLayout;durationScale?:number;signal?:AbortSignal}={}): Promise<void> {
  const signal=options.signal;
  const deck = document.getElementById(side === "me" ? "pile-myDeck" : "pile-oppDeck");
  if (!handEl || !deck || count <= 0 || fxSkip || document.hidden || signal?.aborted ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cards = Array.from(handEl.querySelectorAll<HTMLElement>(side === "me" ? ".card" : ".card--back"));
  const incoming = (options.uids?cards.filter(n=>options.uids!.includes(n.dataset.uid??'')):cards.slice(-Math.min(count, 6))).slice(-6).filter(n => n.getBoundingClientRect().width > 0);
  if (!incoming.length) return;
  const abort = new AbortController();
  const cancel = (): void => abort.abort();
  signal?.addEventListener('abort',cancel,{once:true});
  const cancelled = new Promise<void>(resolve => abort.signal.addEventListener('abort', () => resolve(), { once: true }));
  const visibility = new Map(incoming.map(node => [node, node.style.visibility]));
  const restore = (node: HTMLElement): void => { node.style.visibility = visibility.get(node) ?? ''; };
  fxWaiters.add(cancel);
  window.addEventListener('resize', cancel, { once: true });
  document.addEventListener('visibilitychange', cancel, { once: true });
  incoming.forEach(node => { node.style.visibility = 'hidden'; });
  const releaseHand=holdDrawHand(cards,incoming,options.previousHand);
  pileFlash(deck.id);
  const deadline = setTimeout(cancel, 800+2400*(options.durationScale??1));
  try {
    // Board render creates the projected pile anchor before the 3D scene paints
    // its bounds. Hide arrivals now, then give that projection one frame to settle.
    await Promise.race([cancelled,new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))]);
    const origin=[deck.querySelector('.pile-draw-anchor'),deck.querySelector('.pile-card'),deck]
      .map(node=>node?.getBoundingClientRect()).find(rect=>rect&&rect.width>0&&rect.height>0);
    if(!origin||abort.signal.aborted)return;
    window.dispatchEvent(new window.CustomEvent('lore:draw-start',{detail:{pile:deck.id}}));
    await Promise.race([cancelled, import('./paperDraw').then(async ({ drawPaperCards }) => {
      if (abort.signal.aborted || fxSkip || !handEl.isConnected) return;
      await drawPaperCards({ cards: incoming, origin, sleeve: deck.dataset.sleeve || FRAME_BACK,
        reveal: side === 'me', signal: abort.signal, previousHand:options.previousHand,releaseHand,durationScale:options.durationScale, onLand: node=>{restore(node);if(deck.dataset.openingCount!=null){deck.dataset.count=String(Math.max(Number(deck.dataset.openingCount),Number(deck.dataset.count)-1));const c=deck.querySelector('.pile-count');if(c)c.textContent=deck.dataset.count;}} });
    })]);
  } catch (error) { if(import.meta.env.DEV)console.warn("Draw presentation failed",error); /* Reveal the resting cards. */ }
  finally {
    clearTimeout(deadline); cancel(); fxWaiters.delete(cancel);
    signal?.removeEventListener('abort',cancel);
    window.removeEventListener('resize', cancel);
    document.removeEventListener('visibilitychange', cancel);
    releaseHand();incoming.forEach(restore);
    if(deck.dataset.openingCount!=null){deck.dataset.count=deck.dataset.openingCount;delete deck.dataset.openingCount;const c=deck.querySelector('.pile-count');if(c)c.textContent=deck.dataset.count;}
  }
}

export {zoomCard,closeZoom,bindZoom} from './cardInspection';

// ============================================================
// FX layer — sequential event playback helpers.
// Center banners, summon ghosts, random-result popups, mana/HP
// surges and the death sequence. All awaitable, DOM-only.
// ============================================================
import { t as tt } from "../i18n";

/** Selected arcane turn announcement; keeps the controller event contract. */
export function turnBanner(mine: boolean, turn?: number): void {
  if (!fxSkip) mountTurnBanner(mine, turn);
}

/** One-shot pill above a field monster ("💢 기합 발동!") — state changes the board can't show. */
export function flashBadge(uid: string, text: string, kind: "good" | "bad" = "good"): void {
  const n = byUid(uid);
  if (!n) return;
  const r = n.getBoundingClientRect();
  const b = document.createElement("div");
  b.className = "fx-psv-flash " + kind;
  b.textContent = text;
  b.style.left = r.left + r.width / 2 + "px";
  b.style.top = r.top + 4 + "px";
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1150);
}

export async function eventBanner(main: string, sub?: string, kind: "trap" | "info" | "danger" = "info", ms = 1400): Promise<void> {
  const b = document.createElement("div");
  b.className = "fx-banner " + kind;
  b.innerHTML = `<div class="fx-banner-main">${main}</div>` + (sub ? `<div class="fx-banner-sub">${sub}</div>` : "");
  document.body.appendChild(b);
  await wait(ms);
  b.classList.add("out");
  await wait(260);
  b.remove();
}

function monZoneEl(side: ViewSide): HTMLElement | null {
  const row = document.getElementById(side === "me" ? "meRow" : "oppRow");
  const zones = row ? row.querySelectorAll(".zone") : null;
  if (!zones || !zones.length) return null;
  // my monster zone renders first; the opponent's renders last (mirrored board)
  return (side === "me" ? zones[0] : zones[zones.length - 1]) as HTMLElement;
}

/**
 * Summon shown as a floating ghost card: flies from the hand into the target
 * field slot and STAYS there (the real board re-renders later). Returns the
 * ghost node so a same-batch destroy can kill it visibly.
 */
export async function hatchSummon(sourceUid:string,card:CardInst,makeFace:SummonFaceFactory=defaultSummonFace):Promise<HTMLElement|null>{
 const source=byUid(sourceUid);if(!source)return null;
 const face=makeFace(card);
 if(!fxSkip)await boardMotionScope(signal=>playHatch(source,face,signal),6000);
 if(!source.isConnected)return null;
 source.replaceWith(face);return face;
}

/** Selected fusion owns source removal and result appearance without a graveyard flight. */
export async function dragonFusionSummon(card:CardInst,side:ViewSide,from:{dragon:{uid:string};mate:{uid:string}},makeFace:SummonFaceFactory=defaultSummonFace):Promise<HTMLElement|null>{
 const zone=monZoneEl(side);if(!zone)return null;
 const face=makeFace(card);
 const source=(uid:string)=>zone.querySelector<HTMLElement>(`.card[data-uid="${CSS.escape(uid)}"]`)??undefined;
 const dragon=source(from.dragon.uid),mate=source(from.mate.uid);
 const {playDragonFusion}=await import('./dragonFusion/runtime');
 await boardMotionScope(signal=>playDragonFusion(dragon,mate,face,zone,[from.dragon.uid,from.mate.uid],signal,fxSkip,()=>sfx('summon')),10000);
 return face.isConnected?face:null;
}

let forbiddenRuntime:Promise<typeof import('./forbiddenRitual/runtime')>|undefined;
const loadForbiddenRitual=()=>forbiddenRuntime??=(import('./forbiddenRitual/runtime').catch(error=>{forbiddenRuntime=undefined;throw error;}));
export function warmForbiddenRitual():void{void loadForbiddenRitual().catch(()=>{});}
/** The selected ritual owns all native destination faces; no individual summon fires again. */
export async function forbiddenSummon(source:HTMLElement,cards:CardInst[],side:ViewSide,makeFace:SummonFaceFactory=defaultSummonFace):Promise<HTMLElement[]>{
 const zone=monZoneEl(side);if(!zone)return [];
 const faces:HTMLElement[]=[];
 for(const card of cards){
  const target=reserveMonster(zone,card.uid);if(!target)break;
  const face=makeFace(card);face.style.visibility='hidden';target.replaceWith(face);faces.push(face);
 }
 try{
  if(!fxSkip&&faces.length){
   const completed=await boardMotionScope(async signal=>{
    const {playForbiddenRitual}=await loadForbiddenRitual();
    return playForbiddenRitual(source,faces,side,signal);
   },12000);
   if(completed){source.remove();sfx('summon');}
  }
 }finally{faces.forEach(face=>face.style.removeProperty('visibility'));}
 return faces;
}

let rebirthRuntime:Promise<typeof import('./rebirth/runtime')>|undefined;
const loadRebirth=()=>rebirthRuntime??=(import('./rebirth/runtime').catch(error=>{rebirthRuntime=undefined;throw error;}));
export function warmRebirth():void{void loadRebirth().catch(()=>{});}
/** One owner from the selected grave face through landing and the shared Void coat. */
export async function rebirthSummon(original:CardInst,card:CardInst,side:ViewSide,onReveal?:(node:HTMLElement)=>void,makeFace:SummonFaceFactory=defaultSummonFace):Promise<HTMLElement|null>{
 const zone=monZoneEl(side);if(!zone)return null;
 const slot=reserveMonster(zone,card.uid);if(!slot)return null;
 const face=makeFace(card);face.style.visibility='hidden';slot.replaceWith(face);
 try{
  if(!fxSkip)await boardMotionScope(async signal=>{
   const {playRebirth}=await loadRebirth();if(signal.aborted)return false;
   return playRebirth(original,face,side,signal,()=>{sfx('summon');onReveal?.(face);});
  },6500);
 }finally{face.style.removeProperty('visibility');}
 return face.isConnected?face:null;
}

/** Dice and all of its arrivals share one renderer and cancellation owner. */
export function startDungeonFloor(cards:CardInst[],side:ViewSide,makeFace:SummonFaceFactory=defaultSummonFace){
 const abort=new AbortController(),cancel=()=>abort.abort();fxWaiters.add(cancel);
 if(fxSkip)abort.abort();
 const session=createDungeonFloor(cards,side==='me',abort.signal,makeFace);
 void session.done.then(()=>fxWaiters.delete(cancel));
 return session;
}

export async function ghostSummon(card: CardInst, side: ViewSide, _slotIndex: number,onReveal?:(node:HTMLElement)=>void,makeFace:SummonFaceFactory=defaultSummonFace,presentation?:SummonTransferPresentation|null): Promise<HTMLElement | null> {
  const from = fromRect(side, takeOrigin(side)); const zone=monZoneEl(side);
  if(!from||!zone)return null;
  const target=reserveMonster(zone,card.uid);
  if (!target) return null;
  if(!hasSpecialSummon(card.id)){
    const countLabel={ja:'カウント',en:'Count',ko:'카운트'}[getLang()];
    const face=makeFace(card,isCastle(card.id)?{badge:`${countLabel} ${(card as typeof card & {gcount?:number}).gcount||0}`}:undefined);
    target.replaceWith(face);
    mountSummonAppearance(face);
    if(face.dataset.summonRest==='plain'&&!face.dataset.monsterAura)face.style.setProperty('--summon-frame-unit','2px');
    await carrySlatePrint(face,from,side,onReveal,presentation);
    return face.isConnected?face:null;
  }
  const node = floatAt(cardEl(card, { size: "hand", fullArt:true }), from);
  node.style.zIndex="135";
  onReveal?.(node);
  try {
    await focusSummon(node, card, side);
    const face=await flyIntoSlot(node,target,makeFace(card),true,card.id==='MIMIC'?'mimic':'summon');
    // Hand the exact landing face to the lane before another summon opens space.
    face.removeAttribute('style');face.classList.remove('fx-field-ghost','fx-card-flight');
    target.replaceWith(face);mountSummonAppearance(face);return face;
  } finally { node.remove(); }
}

/** Complete a public-card death: decay dissolves in place; other causes retain their exit. */
export async function ghostDie(node:HTMLElement,side:ViewSide,voided=false,mana=true,decay=false):Promise<void>{
 const target=document.getElementById(voided?(side==='me'?'rift-me':'rift-opp'):discId(side));
 if(decay&&!fxSkip)await boardMotionScope(signal=>import('./decay/runtime').then(({playDecayDissolve})=>playDecayDissolve(node,{signal})),6500);
 else if(target&&!fxSkip){await boardMotionScope(signal=>playMonster(node,'destroy',{variant:voided?'B':'A',mana,destination:target.querySelector<HTMLElement>('.pile-print .card')??target,side:side==='me'?1:-1,signal}),6500);if(!voided)pileFlash(discId(side));}
 node.style.visibility='hidden';
}
export async function destroyAnim(uid:string,side:ViewSide,voided=false,mana=true,decay=false):Promise<void>{
 const n=byUid(uid);if(n)await ghostDie(n,side,voided,mana,decay);
}

/** Random-card outcome popup. Big center card for your plays, compact upper popup for the opponent's. */
export async function resultPopup(title: string, lines: string[], mine: boolean, ms = 1100, content?: () => {title: string; lines: string[]}): Promise<void> {
  const p = document.createElement("div");
  p.className = "fx-result" + (mine ? "" : " opp");
  const paint = (): void => {
    const value = content?.() ?? {title, lines};
    const heading = document.createElement('div');heading.className='fx-result-title';heading.textContent=`🎲 ${value.title}`;
    p.replaceChildren(heading, ...value.lines.map(text => {const line=document.createElement('div');line.className='fx-result-line';line.textContent=text;return line;}));
  };
  paint();
  const unsubscribe = content ? onLangChange(paint) : () => {};
  document.body.appendChild(p);
  try {
    await Promise.race([wait(ms), new Promise<void>((r) => (p.onclick = () => r()))]);
    p.classList.add("out");
    await wait(280);
  } finally { unsubscribe(); p.remove(); }
}

/** Live HP readout update during sequential playback (board re-renders later). */
export function hpBarSet(side: ViewSide, hp: number): void {
  const num=document.getElementById('hp-'+side);if(num)num.textContent=String(Math.max(0,hp));
}

function gainLabel(anchor: DOMRect, text: string, cls: string): HTMLElement {
  const lb = document.createElement("div");
  lb.className = "fx-gain-label " + cls;
  lb.textContent = text;
  lb.style.left = anchor.left + anchor.width / 2 + "px";
  lb.style.top = anchor.top - 8 + "px";
  document.body.appendChild(lb);
  return lb;
}

/** One shared impact: readout, added crystals, refraction and sound land together. */
export async function manaSurge(side: ViewSide, amount: number): Promise<void> {
  if(amount<=0||fxSkip||document.hidden)return;
  const el=document.querySelector<HTMLElement>(`#portrait${side==='me'?'Me':'Opp'} .pt-mana`);if(!el)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){sfx('mana');return;}
  const start=performance.now(),fromMax=Number(el.dataset.previousMaximum??el.dataset.maximum),fromMana=Number(el.dataset.previousMana??el.dataset.mana);
  const maximum=Number(el.dataset.maximum),current=Number(el.dataset.mana);
  const formation=!el.closest('.duel-hud')&&el.closest('[data-widgets-ready="true"]')&&!el.closest('[data-table-state="fallback"]')?getManaFormation():undefined,duration=formation?.duration??MANA_GAIN_MS,impactAt=formation?.impact??MANA_GAIN_IMPACT_MS;
  el.dataset.gainStart=String(start);el.dataset.gainFromMax=String(fromMax);el.dataset.gainFromMana=String(fromMana);
  const stop=formation?()=>{}:playBiblionFx('mana',()=>el.isConnected?el.getBoundingClientRect():null,undefined,start);
  const readout=el.querySelector<HTMLElement>('.mana-readout b'),max=el.querySelector<HTMLElement>('.pt-mana-max');
  const crystals=[...el.querySelectorAll<HTMLElement>('.mana-crystal')];let sounded=false,frame=0;
  const label=document.createElement('span');label.className='mana-gain-label';label.textContent=`+${amount}`;label.setAttribute('aria-hidden','true');el.append(label);
  await new Promise<void>(resolve=>{
    let done=false;
    const finish=()=>{if(done)return;done=true;cancelAnimationFrame(frame);stop();fxWaiters.delete(finish);document.removeEventListener('visibilitychange',finish);
      if(readout)readout.textContent=String(current);if(max)max.textContent='/'+maximum;
      crystals.forEach(c=>{c.style.removeProperty('opacity');c.style.removeProperty('transform');});
      label.remove();delete el.dataset.gainStart;delete el.dataset.gainPhase;el.style.removeProperty('--mana-bloom');resolve();};
    fxWaiters.add(finish);document.addEventListener('visibilitychange',finish,{once:true});
    const tick=()=>{
      const age=performance.now()-start;if(fxSkip||document.hidden||!el.isConnected){finish();return;}
      const impact=age>=impactAt;el.dataset.gainPhase=impact?'bloom':'gather';
      if(readout)readout.textContent=String(impact?current:fromMana);if(max)max.textContent='/'+(impact?maximum:fromMax);
      if(impact&&!sounded){
        sounded=true;sfx('mana');
        if(maximum>fromMax){playSeekerLight(side,'mana');playNpcReaction(side,'mana');}
      }
      if(age>=duration){finish();return;}
      const pose=manaGainPose(age);el.style.setProperty('--mana-bloom',String(formation?0:pose.glow));
      label.style.opacity=String(impact?Math.min(1,(age-impactAt)/90)*(1-Math.max(0,(age-duration+450)/450)):0);
      label.style.transform=`translate(-50%,${-Math.max(0,age-impactAt)/90}px)`;
      crystals.forEach((c,i)=>{if(i<fromMax)return;const p=manaGainPose(age,i-fromMax,maximum-fromMax);c.style.opacity=p.visible?'1':'0';c.style.transform=`scale(${p.scale})`;});
      frame=requestAnimationFrame(tick);
    };tick();
  });
}

/** Rich "HP increased" celebration around the HP bar (~2s). */
export async function maxHpSurge(side: ViewSide, amount: number): Promise<void> {
  const bar = document.getElementById("hpbar-" + side);
  if (!bar) return;
  const r = bar.getBoundingClientRect();
  bar.classList.add("fx-hp-bloom");
  for (let i = 0; i < 12; i++) {
    const d = document.createElement("div");
    d.className = "fx-hp-p";
    d.textContent = "✚";
    d.style.left = r.left + Math.random() * r.width + "px";
    d.style.top = r.top + r.height / 2 + "px";
    d.style.animationDelay = i * 90 + "ms";
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1600 + i * 90);
  }
  const lb = gainLabel(r, `✚ ${tt("fx.maxhp")} +${amount}`, "hp");
  await wait(2000);
  lb.classList.add("out");
  await wait(300);
  lb.remove();
  bar.classList.remove("fx-hp-bloom");
}

/** Selected 01 changes the native card surface, then commits its counter plaque. */
export async function decayCounterGrant(node:HTMLElement,before:number,after:number):Promise<void>{
  if(fxSkip)return;
  await boardMotionScope(async signal=>{
    const {playDecayCounter}=await import('./decayCounter/runtime');
    return playDecayCounter(node,before,after,{signal});
  },6000);
}

/** Small "-N" feedback on the mana pips when mana crystals DROPS. */
export function manaDrop(side: ViewSide, amount: number): void {
  const bar = document.getElementById("hpbar-" + side)?.closest(".pcluster") as HTMLElement | null;
  const anchor = (bar?.querySelector(".pips") as HTMLElement | null) ?? bar;
  floatNum(anchor, `-${amount} ◆`, "dmg");
}

/**
 * Approved crown fracture (5.4s): the entire portrait and counters share one surface.
 * Cancellation also settles asynchronous preparation; reduced motion stays static.
 */
export async function deathShatter(loserSide: ViewSide, won: boolean, cause: string | null): Promise<void> {
  if(fxSkip)return;
  const portrait=document.querySelector<HTMLElement>(loserSide==='me'?'#portraitMe .pt-ring':'#portraitOpp .pt-ring');
  const dispose=mountDuelOutcome(portrait,won,cause);
  try{await dispose.finished;}finally{dispose();}
}

/** Floating "결과 보기" button while reviewing the log after the game ends. */
export function reviewFab(onClick: () => void): void {
  removeReviewFab();
  const b = document.createElement("button");
  b.id = "reviewFab";
  b.className = "btn btn-gold fx-review-fab";
  b.textContent = tt("modal.result");
  b.onclick = onClick;
  document.body.appendChild(b);
}
export function removeReviewFab(): void {
  document.getElementById("reviewFab")?.remove();
}

/** Every temporary renderer has one cancellation path, including tab/viewport changes. */
export async function boardMotionScope(run:(signal:AbortSignal)=>Promise<boolean>,deadline=5000):Promise<boolean>{
  const abort=new AbortController(),cancel=()=>abort.abort();fxWaiters.add(cancel);
  window.addEventListener('resize',cancel);document.addEventListener('visibilitychange',cancel);
  const timer=setTimeout(cancel,deadline);
  try{return await Promise.race([run(abort.signal),new Promise<boolean>(r=>abort.signal.addEventListener('abort',()=>r(false),{once:true}))]);}
  finally{clearTimeout(timer);cancel();fxWaiters.delete(cancel);window.removeEventListener('resize',cancel);document.removeEventListener('visibilitychange',cancel);}
}
async function landOnShelf(node:HTMLElement,side:ViewSide):Promise<void>{
  const target=document.getElementById(discId(side));if(!target||fxSkip)return;
  const moved=await boardMotionScope(signal=>moveOnBoard({kind:'arrival',target,card:node,signal,durationScale:STANDARD_FX.durationScale}));
  if(!moved&&!fxSkip){
    const r=(target.querySelector('.pile-card')||target).getBoundingClientRect();await landCard(node,r);
    // Fallback stays visible until the authoritative board replaces it.
    const copy=cloneCardNode(node);copy.classList.add('pile-arrival-fallback');document.body.append(copy);
    const observer=new MutationObserver(()=>{if(!target.isConnected){copy.remove();observer.disconnect();}});
    observer.observe(document.body,{subtree:true,childList:true});setTimeout(()=>{copy.remove();observer.disconnect();},5000);
  }
}
export async function absorbIntoRift(node:HTMLElement,side:ViewSide,identicalCopies:HTMLElement[] = []):Promise<void>{
  const target=document.getElementById(side==='me'?'rift-me':'rift-opp');if(!target||fxSkip)return;
  const a=node.getBoundingClientRect();
  const releaseTarget=holdRiftTarget(target);
  const w=node.offsetWidth||a.width,h=node.offsetHeight||a.height;
  const start=node.style.transform.startsWith('matrix')?new DOMMatrix(node.style.transform):new DOMMatrix().translate(a.left,a.top).scale(a.width/w,a.height/h);
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let started=false;
  try{
    if(!reduced){
      try{
        const completed=await boardMotionScope(async signal=>{
          const {swallowRiftCard}=await import('./riftScene');
          if(signal.aborted)return false;
          await swallowRiftCard(node,target,start,signal,()=>{started=true;sfx('void');},identicalCopies);
          return !signal.aborted;
        },7000);
        if(!completed)return;
      }catch(error){ console.warn('[Rift animation]',error); }
      if(started||fxSkip)return;
    }
    const duration=SPECIAL_FX.milliseconds(reduced?100:350);
    const motions = [node, ...identicalCopies].map(card => {
      const rect = card.getBoundingClientRect();
      const from = card === node ? start : new DOMMatrix().translate(rect.left, rect.top);
      const to = new DOMMatrix().translate(rect.left + rect.width/2, rect.top + rect.height/2).scale(0);
      Object.assign(card.style, {left:'0',top:'0',transformOrigin:'0 0',transition:'none'});
      return card.animate([{transform:from.toString()},{transform:to.toString()}], {duration,easing:'cubic-bezier(.55,.02,.6,1)',fill:'forwards'});
    });
    try{await wait(duration);}finally{motions.forEach(motion => motion.cancel());}
  }finally{releaseTarget();}
}
export async function exileCard(card:CardInst,side:ViewSide,source?:HTMLElement|null):Promise<void>{
  const r=source?.getBoundingClientRect()||rectOf('#'+discId(side));if(!r)return;
  const node=floatAt(source?cloneCardNode(source):cardEl(card,{size:'hand'}),r);node.classList.remove('is-played');node.style.visibility='visible';if(source){node.style.width=`${source.offsetWidth}px`;node.style.height=`${source.offsetHeight}px`;node.style.left='0';node.style.top='0';node.style.transformOrigin='0 0';node.style.transform=fieldPlacement(source,source.offsetWidth,source.offsetHeight).toString();source.style.visibility='hidden';}
  try{await absorbIntoRift(node,side);}finally{node.remove();} // The old source stays hidden until the authoritative board render.
}
/** Explicit public Culls resolve beside their cause, from the actual zone.
 * A staggered group shares the Rift clock instead of queuing six full exits. */
export async function exileCulls(cards:{card:CardInst;from:'discard'|'deck'|'hand'}[],side:ViewSide):Promise<void>{
 for(let offset=0;offset<cards.length&&!fxSkip;offset+=3){
  await Promise.all(cards.slice(offset,offset+3).map(async({card,from},i)=>{
   await wait(i*110);if(fxSkip)return;
   const hand=from==='hand'?document.querySelector<HTMLElement>(`.card[data-uid="${CSS.escape(card.uid)}"]`):null;
   const pile=document.getElementById(from==='deck'?(side==='me'?'pile-myDeck':'pile-oppDeck'):discId(side));
   const origin=hand??(from==='hand'?document.getElementById(side==='me'?'hand':'oppHand'):pile);
   const rect=origin?.getBoundingClientRect();if(!rect)return;
   if(hand){await exileCard(card,side,hand);return;}
   const w=Math.min(76,innerWidth*.15),h=w/.64;
   const node=floatAt(cardEl(card,{size:'hand',fullArt:true}),{left:rect.left+rect.width/2-w/2+i*8,top:rect.top+rect.height/2-h/2-i*6});
   node.dataset.cullExile=card.uid;node.dataset.fromZone=from;
   node.style.width=`${w}px`;node.style.height=`${h}px`;node.style.setProperty('--cw',`${w}px`);node.style.setProperty('--ch',`${h}px`);
   try{await absorbIntoRift(node,side);}finally{node.remove();}
  }));
 }
}
/** One cast generates identical public Mimics. Share the card print, sound and Rift clock. */
export async function exileGreedPriceMimics(uids:string[], side:ViewSide):Promise<void> {
  const row = rectOf(`${side === 'me' ? '#meRow' : '#oppRow'} .zone-mon`) ?? rowRect(side);
  if (!row || !uids.length || fxSkip) return;
  const width = Math.min(76, innerWidth * .15);
  const height = width / .64;
  const spacing = Math.min(width * 1.04, (innerWidth - 16 - width) / Math.max(1, uids.length - 1));
  const span = width + spacing * (uids.length - 1);
  const left = Math.max(8, Math.min(innerWidth - 8 - span, row.left + row.width * .7 - span / 2));
  const top = Math.max(8, Math.min(innerHeight - height - 8, row.top + (row.height - height) / 2));
  const cards = uids.map((uid,index) => {
    const card = floatAt(cardEl({...DB.MIMIC,uid},{size:'hand'}), {left:left + index * spacing, top});
    card.dataset.generatedExile = uid;
    card.style.width = `${width}px`;
    card.style.height = `${height}px`;
    card.style.setProperty('--cw', `${width}px`);
    card.style.setProperty('--ch', `${height}px`);
    return card;
  });
  try {
    await absorbIntoRift(cards[0], side, cards.slice(1));
  } finally {
    cards.forEach(card => card.remove());
  }
}

/** Conjured removals have no library/hand origin. Show up to three staggered apparitions. */
export async function exileGeneratedCards(cards:CardInst[],side:ViewSide,origin?:DOMRect):Promise<void>{
  const row=rectOf(`${side==='me'?'#meRow':'#oppRow'} .zone-mon`)??rowRect(side);if(!row||fxSkip)return;
  const w=Math.min(76,innerWidth*.15),h=w/.64;
  const cx=origin?origin.left+origin.width/2:row.left+row.width*.7;
  const cy=origin?origin.top+origin.height/2:row.top+row.height*.5;
  for(let offset=0;offset<cards.length&&!fxSkip;offset+=3){
    const batch=cards.slice(offset,offset+3);
    await Promise.all(batch.map(async(card,i)=>{
      await wait(i*150);if(fxSkip)return;
      const x=Math.max(8,Math.min(innerWidth-w-8,cx+(i-(batch.length-1)/2)*w*.82-w/2));
      const y=Math.max(h*.45,Math.min(innerHeight-h-8,cy-h/2+(i%2)*8));
      const node=floatAt(cardEl(card,{size:'hand'}),{left:x,top:y});
      node.dataset.generatedExile=card.uid;node.style.width=`${w}px`;node.style.height=`${h}px`;node.style.setProperty('--cw',`${w}px`);node.style.setProperty('--ch',`${h}px`);
      const appear=node.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:200,fill:'both'});
      try{await wait(220);appear.cancel();await absorbIntoRift(node,side);}finally{appear.cancel();node.remove();}
    }));
  }
}
export async function openingBoard():Promise<void>{
  const root=document.querySelector<HTMLElement>('.game')?.parentElement;
  if(root)await waitForDuel(root);
  if(fxSkip||typeof WebGL2RenderingContext==='undefined'||!root?.isConnected)return;
  await boardMotionScope(signal=>moveOnBoard({kind:'opening',signal}),7500);
}

/** One owner for the summon-to-rite signal, selected golden cut and brand contact. */
export async function originRite(uid:string,reaction:OriginRiteReaction,side:ViewSide,summon?:HTMLElement):Promise<void>{
 const find=(id:string)=>document.querySelector<HTMLElement>(`.buff-icon[data-uid="${CSS.escape(id)}"]`)??findOriginTrap(id)??combatCard(id)??byUid(id);
 const source=find(uid),from=summon??find(reaction.summonUid),portrait=document.getElementById(side==='me'?'portraitMe':'portraitOpp');
 let badge=portrait?.querySelector<HTMLElement>('.pt-brand')??null;
 if(reaction.outcome==='brand'&&!badge&&portrait){
  let resources=portrait.querySelector<HTMLElement>('.pt-resources');
  if(!resources){resources=document.createElement('span');resources.className='pt-resources';portrait.append(resources);const ring=portrait.querySelector<HTMLElement>('.pt-ring');if(ring&&portrait.closest('.reading-board'))for(const key of ['left','top','width','height'] as const)resources.style[key]=ring.style[key];}
  badge=document.createElement('span');badge.className='pt-brand';badge.setAttribute('role','img');const number=document.createElement('b');number.id=`brand-${side}`;number.setAttribute('aria-hidden','true');badge.append(number);resources.append(badge);
  // Reserve native counter geometry without showing the new mark before contact.
  if(!reaction.brandBefore)badge.style.opacity='0';
 }
 const target=reaction.outcome==='brand'?badge:reaction.target?find(reaction.target.uid):null;
 const grave=document.getElementById(reaction.target?.destination==='rift'?(side==='me'?'rift-me':'rift-opp'):discId(side));
 let contacted=false;
 const impact=()=>{if(contacted)return;contacted=true;
  if(reaction.outcome==='brand'&&badge){const n=reaction.brandAfter??0;badge.style.opacity='';const b=badge.querySelector('b');if(b)b.textContent=String(n);badge.style.setProperty('--resource-number-scale',String(Math.min(.14,.32/String(n).length)));badge.setAttribute('aria-label',`${t('game.brand')} ${n}`);badge.title=t('game.brandTip').replace('{n}',String(n));}
  if(reaction.outcome==='destroy'&&!fxSkip&&!document.hidden)sfx('death');
 };
 if(source&&from&&target&&grave&&!fxSkip)await boardMotionScope(signal=>playOriginRite({source,summon:from,target,grave,reaction,name:cardName({...DB.ORIGIN_RITE,uid}),onImpact:impact,signal}),6800);
 impact();
 if(reaction.outcome==='destroy'&&target)target.style.visibility='hidden';
}

/** Pulse the exact public source, not every remaining spell on the board. */
export async function enchantActivation(uid:string):Promise<void>{if(fxSkip)return;const source=document.querySelector<HTMLElement>(`.buff-icon[data-uid="${CSS.escape(uid)}"]`);if(source)await boardMotionScope(signal=>playMonster(source,'trigger',{signal}));}

/** One clock owns the selected blood pulse, source cards and HP conversion. */
export async function bloodRiteRecovery(side:ViewSide,sources:string[],onHeal:()=>void):Promise<void>{
 let applied=false;
 const apply=()=>{if(!applied){applied=true;onHeal();}};
 try{if(!fxSkip&&!document.hidden)await boardMotionScope(signal=>playBloodRite(side,sources,apply,signal),2200);}
 finally{apply();}
}

/** The selected Massacre owns its reveal and destruction, so neither runs twice. */
export async function massacreSpell(card:CardInst,side:ViewSide,targets:HTMLElement[],paidMana:number,maxLoss:number,exiled:Set<string>):Promise<boolean>{
 const origin=fromRect(side,takeOrigin(side));if(!origin||fxSkip||document.hidden)return false;
 const source=cardEl(card,{size:'hand'});
 return boardMotionScope(signal=>playMassacre({source,targets,side,exiled,from:origin,signal,onCost:()=>{
  const mana=document.querySelector<HTMLElement>(`#portrait${side==='me'?'Me':'Opp'} .pt-mana`);
  if(mana){const max=Math.max(3,Number(mana.dataset.maximum)-maxLoss);mana.dataset.maximum=String(max);mana.dataset.mana=String(paidMana);
   const value=mana.querySelector('.mana-readout b'),label=mana.querySelector('.pt-mana-max');if(value)value.textContent=String(paidMana);if(label)label.textContent=`/${max}`;
   mana.setAttribute('aria-label',`${t('game.mana')} ${paidMana}/${max}`);
   [...mana.querySelectorAll<HTMLElement>('.mana-crystal')].forEach((n,i)=>{n.classList.toggle('is-lit',i<paidMana);if(i>=max)n.style.visibility='hidden';});}
  if(maxLoss>0)manaDrop(side,maxLoss);if(!fxSkip&&!document.hidden)sfx('mana-pay');
 },onImpact:()=>{if(!fxSkip&&!document.hidden)sfx('impact');}}),22000);
}

/** Adopted 05: the enchantment turns pages into Cull at the turn-end checkpoint. */
export async function infinityCull(sourceUid:string,side:ViewSide,amount:number):Promise<void>{
  if(fxSkip||amount<=0)return;
  await boardMotionScope(async signal=>{
    const {playInfinityCull}=await import('./infinityCull/runtime');
    if(signal.aborted)return false;
    await playInfinityCull(sourceUid,side,amount,signal);
    return !signal.aborted;
  },6500);
}

/** Selected Nova consumes the played card in its central orb, with no second frame/exit VFX. */
export async function novaTimeTheft(card:CardInst,side:ViewSide,fromHp:number,onHp:(hp:number)=>void):Promise<void>{
 let node:HTMLElement|null=null;
 try{
  if(fxSkip||document.hidden)return;
  const from=fromRect(side,takeOrigin(side));if(!from)return;
  node=floatAt(cardEl(card,{size:'hand'}),from);
  await boardMotionScope(signal=>playNova(node!,side,fromHp,onHp,signal),10500);
 }finally{node?.remove();onHp(1);}
}

/** Creation 01 owns its face and final Rift exit; no shared spell-frame or second exile. */
export async function revealCreation(card:CardInst,side:ViewSide):Promise<HTMLElement|null>{
 if(fxSkip)return null;warmCreation();
 const from=fromRect(side,takeOrigin(side));if(!from)return null;
 const node=floatAt(cardEl(card,{size:'hand'}),from);let held=false;
 try{await focusCard(node,side,undefined,SPELL_FRAME_RATE);
  const slot=document.querySelector(side==='me'?'#meRow .zone-mon :is(.card,.slot)':'#oppRow .zone-mon :is(.card,.slot)')?.getBoundingClientRect();
  const w=Math.max(26,Math.min(78,(slot?.width??86)*.9)),h=w*1.55;
  node.style.transition=matchMedia('(prefers-reduced-motion:reduce)').matches?'none':`left ${SPECIAL_FX.milliseconds(.3)}s ${EASE},top ${SPECIAL_FX.milliseconds(.3)}s ${EASE},transform ${SPECIAL_FX.milliseconds(.3)}s ${EASE}`;
  node.style.left=`${Math.max(8,(slot?.left??innerWidth*.4)-w*2.7)}px`;node.style.top=`${Math.max(8,Math.min(innerHeight-h-8,(slot?slot.top+slot.height/2:innerHeight*.5)-h/2))}px`;node.style.transform=`scale(${w/node.offsetWidth})`;
  await wait(SPECIAL_FX.milliseconds(310));if(fxSkip)return null;held=true;return node;}
 finally{if(!held)node.remove();}
}
export async function creationBirth(card:CardInst,side:ViewSide,source:HTMLElement|null,copy:boolean):Promise<void>{
 try{if(!fxSkip)await boardMotionScope(signal=>playCreation(card,side,source,copy,signal),7000);}
 finally{source?.remove();}
}

/** Keep generated identities in the owner's hand; the opposing viewer passes card backs. */
export async function creationHand(arrivals:{card:CardInst;target:HTMLElement}[],side:ViewSide,source:HTMLElement|null):Promise<void>{
 try{if(!fxSkip)await boardMotionScope(signal=>Promise.all(arrivals.map(({card,target})=>playCreation(card,side,source,false,signal,target))).then(()=>true),7000);}
 finally{source?.remove();}
}

/** Selected pale whole-card Rift coat; the engine supplies newly changed UIDs. */
let voidGrantRuntime:Promise<typeof import('./dimensionVoid/runtime')>|undefined;
const loadVoidGrant=()=>voidGrantRuntime??=(import('./dimensionVoid/runtime').catch(error=>{voidGrantRuntime=undefined;throw error;}));
export function warmVoidGrant():void{void loadVoidGrant().catch(()=>{});}
export async function grantVoid(uids:string[]):Promise<void>{
 if(fxSkip||!uids.length)return;
 await boardMotionScope(async signal=>{
  const {playVoidGrant}=await loadVoidGrant();
  if(signal.aborted||fxSkip)return false;
  return playVoidGrant(uids,signal);
 },2000);
}

/** Crystal 03 owns the central reveal; no shared spell frame or deck thumbnail. */
export async function voidShotSpell(card:CardInst,side:ViewSide,count:number,onImpact:()=>void,targetSide?:ViewSide,held?:HTMLElement):Promise<void>{
 let node:HTMLElement|null=held??null,contacted=false;
 const contact=()=>{if(!contacted){contacted=true;onImpact();}};
 try{
  if(fxSkip||document.hidden)return;
  if(!node){const from=fromRect(side,takeOrigin(side));if(!from)return;node=floatAt(cardEl(card,{size:'hand'}),from);}
  warmVoidShot();
  if(!held)await focusCard(node,side,undefined,SPELL_FRAME_RATE);
  if(!fxSkip)await boardMotionScope(signal=>playVoidShot(node!,side,count,contact,signal,targetSide),6000);
 }finally{node?.remove();contact();}
}

/** Load the selected replay while the original public spell is being revealed. */
export function warmRuneReplay():void {void import('./runeReplay/runtime').catch(()=>{});}
export async function runeReplay(card:CardInst,side:ViewSide,uids:string[],held?:HTMLElement):Promise<HTMLElement|null>{
 if(fxSkip||document.hidden)return held??null;
 let node=held;
 if(!node){
  // Some dedicated spells own and consume their original face. Re-present the
  // already-public identity at the normal resolved-spell anchor, never in the hand.
  const row=rowRect(side),w=Math.min(92,innerWidth*.18),height=w*1.56;
  node=floatAt(cardEl(card,{size:'hand'}),{left:innerWidth-w-12,top:Math.max(12,Math.min(innerHeight-height-12,(row?.top??innerHeight*.5)+12))});
  node.style.width=`${w}px`;node.style.height=`${height}px`;node.style.setProperty('--cw',`${w}px`);node.style.setProperty('--ch',`${height}px`);
 }
 const source=node;
 try{
  await boardMotionScope(async signal=>{
   const {playRuneReplay}=await import('./runeReplay/runtime');
   if(signal.aborted||fxSkip)return false;
   return playRuneReplay(source,uids,side,signal,()=>fxSkip||signal.aborted?Promise.resolve(false):playSpellFrame(source,signal));
  },5000);
  return source;
 }catch(error){if(!held)source.remove();throw error;}
}

// Selected TREASON 03. The native destroy runtime still owns every card's exit.
let treasonModule:Promise<typeof import('./treason/runtime')>|undefined;
const loadTreason=()=>treasonModule??=import('./treason/runtime');
export function warmTreason(){void loadTreason().catch(()=>{treasonModule=undefined;});}
export async function treasonChains(targets:{node:HTMLElement;voided:boolean}[],side:ViewSide):Promise<void>{
 if(!targets.length||fxSkip||document.hidden)return;
 await boardMotionScope(async signal=>{
  const module=await loadTreason();if(signal.aborted)return false;
  return module.playTreason(targets,signal,async()=>{
   if(signal.aborted||fxSkip)return;
   sfx('death');
   await Promise.all(targets.map(async({node,voided})=>{
    const pile=document.getElementById(voided?(side==='me'?'rift-me':'rift-opp'):discId(side));
    if(pile)await playMonster(node,'destroy',{variant:voided?'B':'A',mana:!voided,destination:pile.querySelector<HTMLElement>('.pile-print .card')??pile,side:side==='me'?1:-1,signal});
    if(!signal.aborted){node.style.visibility='hidden';if(!voided)pileFlash(discId(side));}
   }));
  });
 },30000);
}

/** Selected reverse 02; the controller resumes result events at physical contact. */
export async function reverseDamage(from:ViewSide,to:ViewSide,sources:string[],onContact:()=>void):Promise<void>{
 let applied=false;const contact=()=>{if(!applied){applied=true;onContact();}};
 try{if(!fxSkip&&!document.hidden)await boardMotionScope(signal=>playReverse(from,to,sources,contact,signal),5000);}
 finally{contact();}
}

/** The selected Curse owns the native hand face, Curse arrivals and source exit. */
export async function curseSpell(card:CardInst,side:ViewSide,targetBefore:number,count:number):Promise<void>{
 if(fxSkip||document.hidden)return;
 const from=fromRect(side,takeOrigin(side));if(!from)return;
 const node=floatAt(cardEl(card,{size:'hand',fullArt:true}),from);
 try{await boardMotionScope(signal=>playCurse(node,side,signal,from,targetBefore,count),13000);}
 finally{node.remove();}
}

/** Selected erosion owns the HP contact; generic feedback must not double-fire. */
export async function erosionDamage(side:ViewSide,source:string,amount:number,onDamage:()=>void):Promise<void>{
 let applied=false;const apply=()=>{if(!applied){applied=true;onDamage();}};
 try{if(!fxSkip&&!document.hidden)await boardMotionScope(signal=>playErosion(side,source,amount,apply,signal),1800);}
 finally{apply();}
}

/** Growth owns its heal cue and contact; cancellation still commits every result once. */
export async function growthRecovery(side:ViewSide,pulses:readonly GrowthPulse[],onHeal:(index:number)=>void):Promise<void>{
 const applied=new Set<number>();const apply=(i:number)=>{if(applied.has(i))return;applied.add(i);onHeal(i);if(pulses[i].amount>0&&!fxSkip&&!document.hidden){sfx('heal');hpFeedback(side,'heal',pulses[i].amount);}};
 try{if(!fxSkip&&!document.hidden)await boardMotionScope(signal=>playGrowth(side,pulses,apply,signal),Math.max(0,...pulses.map(p=>p.delay))+2000);}
 finally{pulses.forEach((_,i)=>apply(i));}
}
/** Selected Ember Debt 02: prepare only its single atlas during the native reveal. */
export function warmEmberDebt():void {void import('./emberDebt/runtime').then(m=>m.prepareEmberDebt()).catch(()=>{});}
