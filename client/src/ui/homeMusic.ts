import { isMenuReady } from "./assetReadiness";
import { HOME_MUSIC_GAIN, startBackgroundMusic } from "./backgroundMusic";
import { getSfxVolume, musicContext } from "./sound";

const homeUrl = "/music/yohaku-to-zankyo-loop.mp3";

/** One decoded performance across the menu. Loop in the audio clock, without a seek. */
export function startHomeMusic(entrance: boolean): () => void {
  const stopLoading = entrance ? startBackgroundMusic({
    url: "/music/mana-echo.mp3",
    gain: HOME_MUSIC_GAIN,
    preload: true,
  }) : undefined;
  const controller = new AbortController();
  const { signal } = controller;
  let ready = false;
  let delay: number | undefined;
  let loading = false;
  let failed = false;
  let fallback: (() => void) | undefined;
  let ctx: AudioContext | null = null;
  let track: AudioBuffer | undefined;
  let output: GainNode | undefined;
  let source: AudioBufferSourceNode | undefined;
  let startedAt = 0;
  let offset = 0;

  function pause() {
    if (!source || !ctx || !track) return;
    offset = (ctx.currentTime - startedAt) % track.duration;
    source.stop();
    source.disconnect();
    source = undefined;
  }

  async function prepare() {
    loading = true;
    try {
      const response = await fetch(homeUrl, { signal });
      if (!response.ok) throw new Error("HOME music unavailable");
      const bytes = await response.arrayBuffer();
      if (signal.aborted) return;
      ctx = musicContext();
      if (!ctx || ctx.state === "closed") throw new Error("Web Audio unavailable");
      track = await ctx.decodeAudioData(bytes);
    } catch {
      failed = true;
    }
    loading = false;
    sync();
  }

  function sync() {
    if (signal.aborted || fallback) return;
    const volume = getSfxVolume();
    if (document.hidden || !volume) { pause(); return; }
    if (loading) return;
    if (!track && !failed) { void prepare(); return; }
    if (!ready) return;
    if (!ctx || !track || ctx.state === "closed") {
      fallback = startBackgroundMusic({ url: homeUrl, gain: HOME_MUSIC_GAIN, preload: true });
      return;
    }
    if (!output) {
      output = ctx.createGain();
      output.connect(ctx.destination);
    }
    output.gain.value = HOME_MUSIC_GAIN * volume ** 2;
    if (source) return;
    source = ctx.createBufferSource();
    source.buffer = track;
    source.loop = true;
    source.connect(output);
    startedAt = ctx.currentTime - offset;
    source.start(0, offset);
  }

  function reveal() {
    stopLoading?.(340);
    delay = window.setTimeout(() => { ready = true; sync(); }, 600);
  }
  if (!entrance && isMenuReady()) reveal();
  else document.addEventListener("lore:screen-ready", reveal, { once: true, signal });
  document.addEventListener("lore:volume-change", sync, { signal });
  document.addEventListener("visibilitychange", sync, { signal });
  sync();

  return () => {
    controller.abort();
    window.clearTimeout(delay);
    pause();
    output?.disconnect();
    fallback?.();
    stopLoading?.();
  };
}
