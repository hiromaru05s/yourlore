import { clearLockedNotice, showLockedNotice } from './ui/nocturne/lockedNotice';
import {leaveDuelFullscreen} from './ui/duelFullscreen';
import {TUTORIAL_PARTS} from './shared/tutorialPartMeta';
import {showUsernameSetup} from './ui/usernameSetup';
import {prepareMenuCache} from './ui/menuCache';
import { getLang } from './i18n';
import { loungeText } from './ui/loungeText';
import {coverScreen,isMenuReady,imageUrls} from './ui/assetReadiness';
import {showGraphicsNotice} from './ui/graphicsNotice';
import { mountLounge, type LoungePage } from "./ui/lounge";
import { startHomeMusic } from "./ui/homeMusic";
// ============================================================
// LORE — tiny screen router + auth/session context.
// ============================================================
import type { Side } from "./shared/types";
import type { BotDifficulty } from "./shared/bot";
import { ARIES_OPPONENTS, ariesRoomStage, type AriesStage } from "./shared/ariesStory";
import type { User, FriendEntry } from "./net/api";
import { api } from "./net/api";
import { aIdentify, aReset, aCapture } from "./net/analytics";
import { setPresence, stopPresence } from "./net/presence";
import { saveActiveGame, loadActiveGame, clearActiveGame } from "./net/resume";
import { mountLogin } from "./screens/login";
import { mountSingle, type SingleLocation } from "./screens/single";
import { mountCardHub } from "./screens/cardHub";
import type { mountModeClient } from './ui/modeClient';
import { mountMatchPreparation } from './screens/matchPreparation';
import { mountHome } from "./screens/home";
import { mountLobby } from "./screens/lobby";
import { mountGame, mountGamePreparation } from "./screens/lazyGame";
import { mountTutorial, type TutorialOptions } from "./screens/tutorial";
import { mountCollection } from "./screens/collection";
import { mountCards } from "./screens/cards";
import { mountLeaderboard } from "./screens/leaderboard";
import { mountProfile, type ProfileTab } from "./screens/profile";
import { mountFriends } from "./screens/friends";
import {mountOnboarding,basicsPendingKey,onboardingJourneyKey} from './screens/onboarding';
import type {TutorialAction} from './shared/tutorialLesson';
import { mountMarket } from "./screens/market";
import { mountShop } from "./screens/shop";
import { mountDeck } from "./screens/deck";
import { LOCAL_GUEST_KEY, canUseLocalGuest, loadLocalDevDecks, loadLocalGuestProfile } from "./dev/localAccount";

export interface Screen { fullMenu?:boolean; destroy?(): void; beforeLeave?(): Promise<boolean>; }

const HOME_MUSIC_PAGES = new Set<LoungePage>(["home", "prepare", "single", "cardHub", "deck", "cards", "leaderboard", "friends", "shop", "tutorial"]);

export class App {
  root: HTMLElement;
  user: User | null = null;
  private current: Screen | null = null;
  private leaveLounge: (() => void) | null = null;
  private stopHomeMusic: (() => void) | null = null;
  private navigating = false;
  private loggingOut = false;
  private homeEntranceShown = false;
  private cancelCover:(()=>void)|undefined;
  private closeGraphicsNotice:(()=>void)|undefined;
  private graphicsChecked = false;
  private screenRevision = 0;
  private currentPage?: LoungePage;
  private modeClient?: ReturnType<typeof mountModeClient>;
  private openModeClient(){
    if(!this.user||this.user.needsUsername||this.currentPage!=='home')return;
    this.modeClient??=this.mountClient?.(this);
  }
  private closeUsernameSetup?: () => void;

  constructor(root: HTMLElement, private readonly mountClient?:typeof mountModeClient) { this.root = root; }

  enterLocalGuest(open: (slot: number) => void = () => this.home()): void {
    if (!canUseLocalGuest()) return;
    localStorage.setItem(LOCAL_GUEST_KEY, "1");
    const decks = loadLocalDevDecks();
    const profile = loadLocalGuestProfile();
    this.user = {
      id: "local-guest-user",
      email: "guest@local.test",
      display: "GUEST ARCHIVIST",
      wins: 47,
      losses: 19,
      credits: profile.credits,
      avatar: profile.avatar,
      background: profile.background,
      sleeve: profile.sleeve,
      decks,
      deck: decks.list[decks.sel].cards,
    };
    aIdentify(this.user.id, { verified: true, localGuest: true });
    open(decks.sel);
  }

  async start(session?: User | null): Promise<void> {
    // Bind the current release without downloading the catalogue. Normal visible
    // requests populate the verified content cache and survive screen/reload changes.
    void prepareMenuCache(()=>{},new AbortController().signal,[]).catch(()=>{});
    // Isolated admin origin (admin.yourlore.xyz) → dashboard only, nothing else.
    if (location.hostname.startsWith("admin.")) { const {mountAdmin}=await import("./screens/admin"); this.swap(() => mountAdmin(this)); return; }
    // On the game origin, /admin just bounces to the isolated admin host.
    if (location.pathname === "/admin") { location.href = `${location.protocol}//admin.${location.host.replace(/^www\./, "")}/`; return; }
    this.user = session !== undefined ? session : await api.me({ signal: AbortSignal.timeout(10000), strict: true });
    if (!this.user && canUseLocalGuest()) {
      const params = new URLSearchParams(location.search);
      const devLogin = params.get("devLogin");
      if (devLogin === "1") this.enterLocalGuest();
      if (devLogin === "0") localStorage.removeItem(LOCAL_GUEST_KEY);
      if (!this.user && localStorage.getItem(LOCAL_GUEST_KEY) === "1") this.enterLocalGuest();
    }
    if (this.user) {
      aIdentify(this.user.id, { verified: true });
      // crashed / closed mid-game? reconnect to the in-progress room instead of the home screen.
      this.afterLogin();
    } else this.login();
  }

  // Clear the root BEFORE mounting the next screen. (Passing a thunk matters:
  // the mount fn appends to root, so it must run after innerHTML is cleared.)
  private swap(make: () => Screen, page?: LoungePage, skipLeave = false): void {
    // Unconfirmed accounts enter the real HOME, then choose their public name.
    // Keep that HOME mounted while its entrance or naming dialog is active.
    if (this.user?.needsUsername) {
      if (this.currentPage === 'home') return;
      make = () => mountHome(this); page = 'home';
    }
    const mount = () => {
      const revision = ++this.screenRevision;
      this.closeUsernameSetup?.(); this.closeUsernameSetup = undefined;
      this.closeGraphicsNotice?.(); this.closeGraphicsNotice = undefined;
      const returningHome = page === 'home' && this.homeEntranceShown && this.currentPage !== 'home' && this.currentPage !== 'login';
      if (page && page !== 'lobby') leaveDuelFullscreen();
      clearLockedNotice();
      this.currentPage = page;
      if(page==='login'){this.modeClient?.destroy();this.modeClient=undefined;}
      else this.modeClient?.show(page);
      this.cancelCover?.();
      this.current?.destroy?.();
      this.leaveLounge?.(); this.leaveLounge = null;
      const keepHomeMusic = page !== undefined && HOME_MUSIC_PAGES.has(page);
      if (!keepHomeMusic) { this.stopHomeMusic?.(); this.stopHomeMusic = null; }
      this.root.innerHTML = "";
      this.current = make();
      const entrance = page === 'home' && !this.homeEntranceShown;
      if (keepHomeMusic && !this.stopHomeMusic) this.stopHomeMusic = startHomeMusic(entrance);
      // The market owns its content and tabs. Keep the shared HUD's settings
      // and shard dialogs available without mounting the legacy lounge.
      if (this.current.fullMenu) return;
      if (page) {
        const onReady = () => {
          if (revision !== this.screenRevision) return;
          if (page === 'home' && this.user?.needsUsername) {
            this.closeUsernameSetup = showUsernameSetup(this, () => {
              this.closeUsernameSetup?.(); this.closeUsernameSetup = undefined;
              this.afterLogin(true);this.openModeClient();
            });
          } else {
            if(page==='home')this.openModeClient();
            this.checkGraphics(page, revision);
          }
        };
        this.leaveLounge = mountLounge(this, page==='prepare'?'home':page, returningHome);
        // Admission belongs to startup. Later pages keep navigation usable while
        // their visible art loads; card galleries already own a local reveal gate.
        if(page==='login'||!isMenuReady()||entrance){
          const assets=imageUrls(this.root);
          if(entrance)this.openModeClient();
          const home=entrance?this.modeClient?.beginEntrance():undefined;
          const cover=coverScreen(this.root,page!=='login'&&!isMenuReady(),entrance,assets,home);this.cancelCover=cover.cancel;
          void cover.ready().then(ready=>{if(revision!==this.screenRevision)return;if(ready&&entrance)this.homeEntranceShown=true;if(ready)onReady();});
        } else onReady();
      }
    };
    if (this.navigating || this.loggingOut) return;
    if (!skipLeave && this.current?.beforeLeave) {
      const revision = this.screenRevision;
      this.navigating = true;
      void this.current.beforeLeave().then(ok => {
        if (ok && !this.loggingOut && revision === this.screenRevision) mount();
      }).catch(error => console.error('Navigation confirmation failed', error)).finally(() => { this.navigating = false; });
    } else mount();
  }

  login(): void { this.swap(() => mountLogin(this), "login"); }
  singleNormalReturn=false;
  home(): void { this.singleNormalReturn=false;setPresence("menu"); this.swap(() => mountHome(this), "home"); }
  single(location: SingleLocation = {}): void {
    // The Story tab also appears in Training and Battle. Automatic returns
    // from a tutorial or a completed game still need a working destination.
    if (!location.tab || location.tab === 'story') {
      if (this.currentPage === 'single' || this.currentPage === 'home') return showLockedNotice('story');
      location = { tab: 'training' };
    }
    this.singleNormalReturn=false;
    setPresence("menu");
    this.swap(() => mountSingle(this, location), "single");
  }
  private checkGraphics(page: LoungePage | undefined, revision: number): void {
    if (revision !== this.screenRevision || this.graphicsChecked || (page !== 'login' && page !== 'home')) return;
    this.graphicsChecked = true;
    this.closeGraphicsNotice = showGraphicsNotice();
  }
  afterLogin(homeReady = false): void {
    if(this.user?.needsUsername){this.home();return;}
    const active=loadActiveGame(this.user?.id);
    if(active){this.onlineGame(active.roomId,active.you,"?",null,!!active.ranked);return;}
    if(!homeReady)this.home();
    if(!this.user || this.user.id==='local-guest-user')return;
    const id=this.user.id,revision=this.screenRevision;
    void Promise.all([api.tutorialStatus(),api.onboarding()]).then(([status,journey])=>{
      if(this.user?.id!==id || this.screenRevision!==revision)return;
      let pending=false;try{pending=!!localStorage.getItem(basicsPendingKey(id));}catch{}
      if(pending){this.completeSingleTutorial();return;}
      let optionalJourney=false;try{optionalJourney=localStorage.getItem(onboardingJourneyKey(id))==='1';}catch{}
      if(optionalJourney&&journey.stage!=='basics'&&journey.stage!=='complete'){this.onboarding();return;}
      if(!status.offered&&journey.stage==='basics')this.single({tab:'training'});
      else if(homeReady)this.checkGraphics('home',revision);
    }).catch(()=>{
      if(this.user?.id!==id || this.screenRevision!==revision)return;
      const retry=document.createElement('button');retry.className='onboarding-retry';
      retry.textContent=loungeText('チュートリアル案内を読み込めませんでした。再試行','Could not load your tutorial invitation. Retry','튜토리얼 안내를 불러오지 못했어요. 다시 시도');
      retry.onclick=()=>this.afterLogin();this.root.append(retry);
    });
  }
  tutorial(options:TutorialOptions = {}): void { if(!options.onboarding){this.single({tab:"training",book:options.tab==="book"});return;}setPresence("menu"); this.swap(() => mountTutorial(this,options), "tutorial"); }
  tutorialGame(lesson = 0): void { setPresence("bot"); aCapture("game_start", { mode: "tutorial" }); this.swap(() => mountGame(this, { mode: "tutorial", lesson })); }
  tutorialPart(part = 0): void {
    const index=Number.isFinite(part)?Math.max(0,Math.min(TUTORIAL_PARTS.length-1,Math.floor(part))):0;
    setPresence('bot');aCapture('game_start',{mode:'tutorial_part',part:index+1});this.swap(()=>mountGame(this,{mode:'tutorial',part:index}));
  }
  cardHub(): void { if(this.currentPage==='cardHub')return; setPresence("menu"); this.swap(() => mountCardHub(this), "cardHub"); }
  collection(view: "items" | "bag" | "goals" = "items"): void { setPresence("menu"); this.swap(() => mountCollection(this, view), "cards"); }
  starterOffer(id:string): void { setPresence("menu"); this.swap(() => mountMarket(this,false,id), "shop"); }
  cards(): void { setPresence("menu"); this.swap(() => mountCards(this), "cards"); }
  private startingBot: symbol | undefined;
  botGame(difficulty: BotDifficulty = "hard"): void {
    const live=loadActiveGame(this.user?.id);if(live)return this.onlineGame(live.roomId,live.you,'?',null,!!live.ranked);
    if(!this.user || this.user.id==='local-guest-user'){setPresence('bot');this.swap(()=>mountGame(this,{mode:'bot',difficulty}));return;}
    if(this.startingBot)return;
    const account=this.user.id;
    this.swap(()=>{
      const token = this.startingBot = Symbol('bot-start');
      const release = () => { if (this.startingBot === token) this.startingBot = undefined; };
      return mountGamePreparation(this,async()=>{
        try {
          const revision=this.screenRevision;
          const r=await api.startBot(difficulty,getLang());
          if(this.user?.id===account&&this.screenRevision===revision)this.onlineGame(r.roomId,r.you,r.oppName,r.oppAvatar,false,difficulty);
        } finally {release();}
      },release);
    });
  }
  storyGame(stage: AriesStage, previous?: string): void {
    if (this.user && this.user.id !== 'local-guest-user') {
      const live = loadActiveGame(this.user.id);
      if (live) return this.onlineGame(live.roomId,live.you,'?',null,!!live.ranked);
      if (this.startingBot) return;
      const owner = this.user.id;
      this.swap(() => {
        const token = this.startingBot = Symbol('story-start');
        const release = () => { if (this.startingBot === token) this.startingBot = undefined; };
        return mountGamePreparation(this, async () => {
          try {
            const revision = this.screenRevision;
            const room = await api.startStory(getLang(),previous);
            if (this.user?.id === owner && this.screenRevision === revision) this.onlineGame(room.roomId,0,room.oppName,room.oppAvatar);
          } finally { release(); }
        }, release);
      });
      return;
    }
    const opponent = ARIES_OPPONENTS[stage];
    setPresence('bot'); aCapture('game_start', { mode:'story', chapter:'aries', stage });
    this.swap(() => mountGame(this, { mode:'bot', difficulty:opponent.difficulty, story:opponent }));
  }
  prepareMatch(ranked:boolean,opponent?:FriendEntry):void {
    setPresence('menu');
    this.swap(()=>mountMatchPreparation(this,ranked,opponent),'prepare');
  }
  // entering a lobby with a live game still stored → rejoin it instead of re-queuing
  onlineLobby(): void { const g = loadActiveGame(this.user?.id); if (g) return this.onlineGame(g.roomId, g.you, "?", null, !!g.ranked); setPresence("queue"); this.swap(() => mountLobby(this), "lobby"); }
  rankedLobby(): void { const g = loadActiveGame(this.user?.id); if (g) return this.onlineGame(g.roomId, g.you, "?", null, !!g.ranked); setPresence("queue"); this.swap(() => mountLobby(this, true), "lobby"); }
  leaderboard(): void { setPresence("menu"); this.swap(() => mountLeaderboard(this), "leaderboard"); }
  profile(userId?: string, tab?: ProfileTab): void { setPresence("menu"); this.swap(() => mountProfile(this, userId, tab), "profile"); }
  friends(): void { setPresence("menu"); this.swap(() => mountFriends(this), "friends"); }
  settings(): void { this.profile(undefined, "settings"); } // settings now lives as a profile tab
  completeSingleTutorial(actions?:TutorialAction[]):void {setPresence("menu");this.swap(()=>mountOnboarding(this,actions,true),"tutorial");}
  onboarding(actions?:TutorialAction[]):void {setPresence("menu");this.swap(()=>mountOnboarding(this,actions),"tutorial");}
  seasonPass(): void { setPresence("menu"); this.swap(() => mountMarket(this,true), "shop"); }
  shop(options:Parameters<typeof mountShop>[1]={}): void { setPresence("menu"); this.swap(() => options.tutorial || options.category || options.gachaVariant ? mountShop(this,options) : mountMarket(this), "shop"); }
  deck(options:Parameters<typeof mountDeck>[1]={}): void { setPresence("menu"); this.swap(() => mountDeck(this,options), "deck"); }
  onlineGame(roomId: string, you: Side, oppName: string, oppAvatar: string | null = null, ranked = false, difficulty?: BotDifficulty): void {
    const stage = ariesRoomStage(roomId);
    const story = stage === undefined ? undefined : ARIES_OPPONENTS[stage];
    this.swap(() => {
      setPresence("online");
      aCapture("game_start", { mode: "online" });
      saveActiveGame(roomId, you, ranked, this.user?.id);
      return mountGame(this, { mode: "online", roomId, you, oppName:story?.name[getLang()] ?? oppName, oppAvatar:story?.avatar ?? oppAvatar, ranked, difficulty, story });
    });
  }

  async logout(): Promise<void> {
    if (this.loggingOut || this.navigating) return;
    this.loggingOut = true;
    try {
      if (this.current?.beforeLeave && !await this.current.beforeLeave()) return;
      if (this.user?.id === "local-guest-user") localStorage.removeItem(LOCAL_GUEST_KEY);
      else await api.logout();
    } finally { this.loggingOut = false; }
    // Only announce logout once the server has invalidated its HttpOnly session.
    // A failed request must retain the account and allow a visible retry.
    clearActiveGame();
    aReset();
    stopPresence();
    this.user = null;
    this.swap(() => mountLogin(this), "login", true);
  }
}
