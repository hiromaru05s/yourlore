import "./styles/fonts.css";
import "./styles/reading-board.css";
// ============================================================
// LORE — client entry point.
// ============================================================
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/card.css";
import "./styles/game-overlays.css";
import "./styles/game.css";
import "./styles/dice.css";
import "./styles/screens.css";
import "./styles/mobile.css";
import "./styles/duel-opening.css";
import "./styles/lounge.css";
import "./styles/loungeGame.css";
import "./styles/loungeStage.css";
import "./styles/presentation.css";
import "./styles/deckWorkspace.css";
import "./styles/cardsWorkspace.css";
import "./styles/menuApproved.css";
import "./styles/menuWorkspace.css";
import { mountModeClient } from "./ui/modeClient";
import { App } from "./router";
import type {User} from "./net/api";
import { initLang } from "./i18n";
import { initAnalytics } from "./net/analytics";
import { initSound, sfx } from "./ui/sound";
import { initCardTilt } from "./ui/tilt";
import "./styles/popupSilver.css";
import "./styles/defaultUI.css";
import "./styles/defaultButtons.css";
import "./styles/deckLayout.css";
import "./styles/deckActions.css";
import "./styles/deckLibrary.css";
import "./styles/porcelain.css";

/** Capture acquisition params (invite ref + UTM) before any navigation strips them. */
function captureAcquisition(): void {
  try {
    const p = new URLSearchParams(location.search);
    const ref = p.get("ref");
    if (ref) localStorage.setItem("lore_ref", ref.slice(0, 16));
    const utm = ["utm_source", "utm_medium", "utm_campaign"].map((k) => p.get(k)).filter(Boolean).join("/");
    if (utm) localStorage.setItem("lore_src", utm.slice(0, 120));
    else if (ref && !localStorage.getItem("lore_src")) localStorage.setItem("lore_src", `ref:${ref.slice(0, 16)}`);
  } catch { /* storage unavailable */ }
}

/** One delegated listener = click sounds for every button-ish element, home and in-game. */
function bindUiSounds(): void {
  document.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement | null)?.closest?.("button, .btn, .mode-card, .tut-card, a[id]");
    if (el && !(el as HTMLButtonElement).disabled) sfx("click");
  }, { capture: true });
}

// Fetch the optional HOME code under the studio intro. Only attach after the
// language, session and intro have handed control to the application.
const homeUI = location.hostname.startsWith('admin.') ? null :
  import('./ui/nocturne/live').catch(error => { console.error(error); return null; });

export async function start(language: "ja" | "ko" | "en", session?: User | null): Promise<void> {
  captureAcquisition();
  initSound();
  bindUiSounds();
  initCardTilt();
  initAnalytics(); // dormant unless POSTHOG_KEY is set
  initLang(language);
  const root = document.getElementById("app");
  if (!root) throw new Error("Missing application root");
  const app = new App(root,mountModeClient);
  // Keep ordinary login and navigation available even if the HUD chunk cannot load.
  try { (await homeUI)?.attachHome(app); } catch (error) { console.error(error); }
  await app.start(session);
}
