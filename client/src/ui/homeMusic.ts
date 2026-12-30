import { isMenuReady } from "./assetReadiness";
import { HOME_MUSIC_GAIN, startBackgroundMusic } from "./backgroundMusic";
import { getMusicVolume, musicContext } from "./sound";

const homeUrl = "/music/yohaku-to-zankyo-loop.mp3";
const loadingUrl = "/music/mana-no-kiseki.mp3";
const overlap = 1.2;
const fadeIn = Float32Array.from({length: 129}, (_, i) => Math.sin(i / 128 * Math.PI / 2));
const fadeOut = fadeIn.slice().reverse();

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  origin: number;
}

export function startHomeMusic(entrance: boolean): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let delay: number | undefined;
  let ready = false;
  let preparing = false;
  let ctx: AudioContext | null = null;
  let bus: GainNode | undefined;
  let loader: Voice | undefined, home: Voice | undefined;
  let loadingTrack: AudioBuffer | undefined, homeTrack: AudioBuffer | undefined;
  let loadingOffset = 0, homeOffset = 0;
  let stopLoading: ((ms?: number) => void) | undefined;
  let stopHome: (() => void) | undefined;
  let homeFailed = false, transitioned = false;

  async function decode(url: string, context: AudioContext) {
    const response = await fetch(url, {signal});
    if (!response.ok) throw new Error("Music unavailable");
    const bytes = await response.arrayBuffer();
    signal.throwIfAborted();
    return context.decodeAudioData(bytes);
  }

  function prepare() {
    preparing = true;
    const context = ctx = musicContext();
    if (!context || context.state === 'closed') {
      homeFailed = true;
      if (entrance) stopLoading = startBackgroundMusic({url: loadingUrl, gain: HOME_MUSIC_GAIN, preload: true});
      return;
    }
    bus = context.createGain();
    bus.connect(context.destination);
    if (entrance) {
      void decode(loadingUrl, context).then(track => {
        if (signal.aborted || transitioned) return;
        loadingTrack = track;
        sync();
      }).catch(() => {
        if (signal.aborted || transitioned) return;
        stopLoading = startBackgroundMusic({url: loadingUrl, gain: HOME_MUSIC_GAIN, preload: true});
      });
    }
    void decode(homeUrl, context).then(track => {
      if (signal.aborted) return;
      homeTrack = track;
      sync();
    }, () => {
      if (signal.aborted) return;
      homeFailed = true;
      sync();
    });
  }

  function play(track: AudioBuffer, offset: number, at: number, fade = false): Voice {
    const source = ctx!.createBufferSource();
    const gain = ctx!.createGain();
    if (fade) {
      gain.gain.value = 0;
      gain.gain.setValueCurveAtTime(fadeIn, at, overlap);
    }
    source.buffer = track;
    source.loop = true;
    source.connect(gain).connect(bus!);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (loader?.source === source) loader = undefined;
    };
    source.start(at, offset);
    return {source, gain, origin: at - offset};
  }

  function stop(voice: Voice) {
    const offset = Math.max(0, voice.source.context.currentTime - voice.origin) % voice.source.buffer!.duration;
    voice.source.stop();
    voice.gain.disconnect();
    return offset;
  }

  function pause() {
    if (loader) { loadingOffset = stop(loader); loader = undefined; }
    if (home) { homeOffset = stop(home); home = undefined; }
    if (transitioned) stopLoading?.();
  }

  function retireLoading(at: number) {
    transitioned = true;
    loadingTrack = undefined;
    if (loader) {
      loader.gain.gain.setValueCurveAtTime(fadeOut, at, overlap);
      loader.source.stop(at + overlap);
    }
    stopLoading?.(overlap * 1000);
  }

  function sync() {
    if (signal.aborted) return;
    const volume = getMusicVolume();
    if (document.hidden || !volume) { pause(); return; }
    if (!preparing) prepare();
    if (bus) bus.gain.value = HOME_MUSIC_GAIN * volume ** 2;
    if (home) return;
    // The loading loop owns the sound until HOME can actually play.
    if (ready && homeTrack && ctx && !stopHome) {
      const crossfade = !transitioned && !!(loader || stopLoading);
      const at = ctx.currentTime + (crossfade ? .02 : 0);
      home = play(homeTrack, homeOffset, at, crossfade);
      if (!transitioned) retireLoading(at);
      return;
    }
    if (!transitioned && loadingTrack && !loader && ctx) {
      loader = play(loadingTrack, loadingOffset, ctx.currentTime);
    }
    if (ready && homeFailed && !stopHome) {
      stopHome = startBackgroundMusic({
        url: homeUrl, gain: HOME_MUSIC_GAIN, preload: true,
        onPlaying: () => {
          if (!signal.aborted && !transitioned) retireLoading(ctx?.currentTime ?? 0);
        },
      });
    }
  }

  function reveal() {
    // Crossfade at the HOME reveal. Preserve the pause on returns without a loader.
    const begin = () => { ready = true; sync(); };
    if (entrance) begin();
    else delay = window.setTimeout(begin, 600);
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
    bus?.disconnect();
    stopHome?.();
    stopLoading?.();
  };
}
