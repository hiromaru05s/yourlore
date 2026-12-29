import { isMenuReady } from "./assetReadiness";
import { HOME_MUSIC_GAIN, startBackgroundMusic } from "./backgroundMusic";

/** L2 belongs only to the first HOME cover. H2 stays mounted across menu navigation. */
export function startHomeMusic(entrance: boolean): () => void {
  const stopLoading = entrance ? startBackgroundMusic({
    url: "/music/mana-echo.mp3",
    gain: HOME_MUSIC_GAIN,
    preload: true,
  }) : undefined;
  const onReveal = () => stopLoading?.(340);
  if (stopLoading) document.addEventListener("lore:screen-ready", onReveal, { once: true });
  const stopHome = startBackgroundMusic({
    url: "/music/starfall-library.mp3",
    gain: HOME_MUSIC_GAIN,
    ready: !entrance && isMenuReady(),
    preload: true,
    startDelayMs: 600,
  });
  return () => {
    document.removeEventListener("lore:screen-ready", onReveal);
    stopLoading?.();
    stopHome();
  };
}
