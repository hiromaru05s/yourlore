// Inlined by Vite before the loading screen. CSS owns the two fades, including the first black frame.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || location.hostname.startsWith('admin.') || location.pathname === '/admin') return;

  const cover = document.createElement('div');
  cover.dataset.asucraft = 'wink';
  cover.innerHTML = '__ASUCRAFT_SVG__';
  document.body.append(cover);

  // Keep the existing studio sound independent of the display timer. A blocked
  // autoplay must never delay the reveal of LORE or start playing on a later tap.
  const start = performance.now();
  let audio;
  async function chime() {
    let volume = .7;
    try {
      const saved = parseFloat(localStorage.getItem('lore_sfx'));
      if (Number.isFinite(saved)) volume = Math.max(0, Math.min(1, saved));
    } catch {}
    if (!volume || document.hidden) return;
    const context = audio = new AudioContext({latencyHint:'interactive'});
    const bytes = Uint8Array.from(atob('__ASUCRAFT_SUNNY_STEP_MP3__'), c => c.charCodeAt(0));
    const buffer = await context.decodeAudioData(bytes.buffer);
    if (!cover.isConnected || document.hidden || context.state !== 'running') return;
    const offset = (performance.now() - start) / 1000 + (context.outputLatency || 0) + (context.baseLatency || 0);
    if (offset >= buffer.duration) return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume * volume;
    source.connect(gain).connect(context.destination);
    source.start(0, offset);
  }

  window.asucraftIntro = new Promise(resolve => {
    // The logo finishes first. Only removing the full-screen cover releases startup.
    // Retain a bounded recovery path if animations are disabled or suspended.
    const timer = setTimeout(finish, 3900);
    cover.addEventListener('animationend', event => {
      if (event.target === cover && event.animationName === 'asucraft-reveal') finish();
    });
    function finish() {
      clearTimeout(timer);
      cover.remove();
      removeEventListener('keydown', key);
      removeEventListener('pagehide', finish);
      removeEventListener('lore:startup-error', finish);
      reduced.removeEventListener('change', finish);
      resolve();
      void audio?.close().catch(() => {});
    }
    function key(event) {
      if (['Escape', ' ', 'Enter', 'Tab'].includes(event.key)) finish();
    }
    cover.addEventListener('click', finish, {once:true});
    addEventListener('keydown', key);
    addEventListener('pagehide', finish);
    addEventListener('lore:startup-error', finish);
    reduced.addEventListener('change', finish);
    void chime().catch(() => {});
  });
})();
