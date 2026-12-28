import {duelLook} from '../shared/deckLook';
import {useTopDownLens} from '../ui/boardLens';
import '../ui/glassBoard/board.css';
import {seekerLevel} from '../shared/progression';
import {setLocalCardFrame,clearCardFrameContext,disposeCardFrames} from '../ui/cardFrame';
import {setLocalCardEffect,clearCardEffectContext,disposeCardEffects} from '../ui/cardFinish';
import { api } from '../net/api';
import { mountDuelSpiritGuide } from '../ui/duelSpiritGuide';
import { botNpc } from "../shared/botNpcs";
import { getLang } from "../i18n";
import {deckStoreForUser} from '../shared/cards';
// ============================================================
// LORE — game screen. Hosts a Local (vs bot) or Online controller.
// ============================================================
import type { Side } from "../shared/types";
import type { BotDifficulty } from "../shared/bot";
import type { App, Screen } from "../router";
import { LocalController, type ControllerExits } from "../game/controller";
import { TutorialController } from "../game/tutorial";
import { TutorialPartController } from "../game/tutorialParts";
import { TUTORIAL_PARTS } from '../shared/tutorialParts';
import { OnlineController } from "../game/online";
import { setMarketWatch, setMyAvatar, setMySleeve, setLocalDeckLook, setOppAvatar } from "../ui/boardView";
import { startBoardLayout } from "../ui/layout";
import { setCoinProfiles } from "../game/controller";
import { HOME_MUSIC_GAIN, startBackgroundMusic } from "../ui/backgroundMusic";
import type { StoryOpponent } from "../shared/ariesStory";
import { ARIES_COMPLETED_KEY, ARIES_ROUTE } from "../shared/ariesStory";
import { loungeText } from "../ui/loungeText";

export type GameOpts =
  | { mode: "bot"; difficulty?: BotDifficulty; story?: StoryOpponent }
  | { mode: "tutorial"; lesson?: number; part?: number }
  | { mode: "online"; roomId: string; you: Side; oppName: string; oppAvatar?: string | null; ranked?: boolean; difficulty?:BotDifficulty; story?:StoryOpponent };

export function mountGame(app: App, opts: GameOpts): Screen {
  const root = document.createElement("div");
  root.dataset.duelMode = opts.mode;
  root.dataset.board03 = 'true';
  // Both clients and reconnects derive the same venue without touching game RNG.
  const fire = opts.mode === 'online'
    ? Array.from(opts.roomId).reduce((v,ch) => v ^ ch.charCodeAt(0), 0) & 1
    : Math.random() < .5;
  root.dataset.venue = fire ? 'fire' : 'arena';
  const restoreLens = useTopDownLens();
  app.root.appendChild(root);
  const npc = opts.mode === "bot" ? botNpc(opts.difficulty ?? "hard") : null;
  const story = opts.mode === 'tutorial' ? undefined : opts.story;
  const singleNormalReturn=opts.mode==='online'&&!opts.ranked&&!story&&!opts.difficulty&&app.singleNormalReturn;
  const decks=deckStoreForUser(app.user),activeDeck=decks.list[decks.sel];
  setMyAvatar(activeDeck.avatar ?? app.user?.avatar, activeDeck.background ?? app.user?.background);  // my profile icon on the center-bottom portrait
  setOppAvatar(opts.mode === "online" ? opts.oppAvatar ?? null : story?.avatar ?? npc?.avatar ?? null);
  clearCardEffectContext();setLocalCardEffect(opts.mode==='bot'?activeDeck.effect:undefined);
  clearCardFrameContext();setLocalCardFrame(opts.mode==='bot'?activeDeck.frame:undefined);
  setMySleeve(activeDeck.sleeve); setLocalDeckLook(opts.mode==='online'?undefined:duelLook(activeDeck));  // apply my equipped card sleeve to my deck/set-trap backs
  // 마켓 알림이: 활성 덱 프리셋의 워치리스트를 인게임 마켓 하이라이트에 연결
  setMarketWatch(activeDeck.watch);
  // coin-toss faces = the two players' profile avatars (opponent falls back to initial)
  const ownSeeker = activeDeck.avatar ?? app.user?.avatar ?? "SEEKER_BLUE";
  setCoinProfiles(
    { avatar: ownSeeker, name: app.user?.display ?? "YOU", medal:app.user?.badge, level:seekerLevel(app.user?.exp).level },
    opts.mode === "online"
      ? { avatar: opts.oppAvatar ?? "SEEKER_RED", name: opts.oppName }
      : { avatar: story?.avatar ?? npc?.avatar ?? "SEEKER_RED", name: story?.name[getLang()] ?? npc?.name[getLang()] ?? "TUTOR" },
  );

  let stopMusic: (() => void) | undefined;
  const startMusic = () => {
    if (stopMusic || opts.mode === "tutorial") return;
    stopMusic = startBackgroundMusic({
      url: "/music/poised-opening.mp3",
      gain: HOME_MUSIC_GAIN * .6,
      gapMs: 3000,
    });
  };
  const experienceUserId=app.user?.id;
  let storyWon: boolean | null = null;
  const exits: ControllerExits = {
    onExperience: () => {if(experienceUserId && experienceUserId!=="local-guest-user")void api.me().then(fresh=>{if(fresh?.id===experienceUserId && app.user?.id===experienceUserId){app.user=fresh;document.dispatchEvent(new Event("lore:user"));}});},
    // The opening owns its seven synchronized cues; battle music begins after it.
    onBattleReady: () => startMusic(),
    onHome: () => opts.mode === "tutorial" ? app.tutorial() : story ? app.single({tab:'story'}) : opts.mode==='bot'||(opts.mode==='online'&&(opts.difficulty??ctrl.botDifficulty)) ? app.single() : singleNormalReturn ? app.single({chapter:3}) : app.home(),
    onHomeLabel: () => opts.mode === 'tutorial'
      ? loungeText('修練へ','Training','수련으로')
      : singleNormalReturn || story || opts.mode==='bot' || (opts.mode==='online'&&(opts.difficulty??ctrl.botDifficulty))
        ? loungeText('シングルへ','Single Player','싱글로') : loungeText('ホームへ','Home','홈으로'),
    // 랭크전 "다시하기"는 랭크 큐로 돌아가야 한다 (노말 큐로 새던 버그 수정)
    onBattleResult: won => {
      storyWon = won;
      if (!won || opts.mode !== 'bot' || app.user?.id !== 'local-guest-user') return;
      if (!story) localStorage.setItem('lore.guest.dojo.' + opts.difficulty, '1');
      else if (story.stage === 2) localStorage.setItem(ARIES_COMPLETED_KEY + '.guest', '1');
    },
    onStoryAgainLabel: won => !story ? undefined : won ? story.stage < 2 ? loungeText('次の試練へ →','Continue →','다음 시련으로 →') : loungeText('ストーリーを閉じる','Finish story','스토리 마치기') : loungeText('再挑戦する →','Try again →','다시 도전 →'),
    onRematch: () => {
      if (story) {
        if (storyWon && story.stage < 2) app.storyGame(ARIES_ROUTE[1].stage, opts.mode === 'online' ? opts.roomId : undefined);
        else if (storyWon && story.stage === 2) app.single({tab:'story'});
        else app.storyGame(2);
      } else if (opts.mode === "bot") app.botGame(opts.difficulty);
      else if (opts.mode === "tutorial") opts.part===undefined?app.tutorialGame(opts.lesson):app.tutorialPart(opts.part);
      else (opts.difficulty??ctrl.botDifficulty) ? app.botGame(opts.difficulty??ctrl.botDifficulty) : opts.ranked ? app.rankedLobby() : app.onlineLobby();
    },
  };

  const tutorialUserId = app.user?.id;
  const ctrl =
    opts.mode === "bot"
      ? new LocalController(root, exits, app.user?.display ?? "PLAYER 1", activeDeck.cards, opts.difficulty ?? "hard", story ? {name:story.name[getLang()],deck:story.deck,tune:story.tune} : undefined, app.user?.animated)
      : opts.mode === "tutorial" && opts.part!==undefined
        ? new TutorialPartController(root,exits,opts.part,(next,actions)=>next<TUTORIAL_PARTS.length?app.tutorialPart(next):app.completeSingleTutorial(actions),app.user?.id)
      : opts.mode === "tutorial"
        ? new TutorialController(root, exits, app.user?.display ?? "PLAYER", {
            lesson: opts.lesson,
            guest: !app.user || app.user.id === 'local-guest-user',
            onNext: lesson => app.tutorialGame(lesson),
            accountId: app.user?.id,
            onCredits: (c) => { if (app.user?.id === tutorialUserId && app.user) { app.user.credits = c; document.dispatchEvent(new Event('lore:user')); } },
          })
        : new OnlineController(root, opts.you, opts.roomId, exits, opts.ranked);

  // fit-to-viewport board sizing — started AFTER the controller built the board
  // skeleton, because the solver measures the real rows (see ui/layout.ts).
  const stopLayout = startBoardLayout();
  const stopGuide = opts.mode === "tutorial" ? undefined : mountDuelSpiritGuide(root, () => ctrl.guideContext());

  return { destroy: () => { stopMusic?.(); stopGuide?.(); stopLayout(); ctrl.destroy(); restoreLens(); disposeCardEffects(); clearCardEffectContext(); disposeCardFrames(); clearCardFrameContext(); } };
}
