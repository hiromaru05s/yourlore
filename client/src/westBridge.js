// Defined in the first HTML response, before ASUCRAFT and the application modules.
// The same connected element survives the startup-to-menu handoff.
if (window.customElements && !customElements.get('lore-west-bridge')) {
  customElements.define('lore-west-bridge', class extends HTMLElement {
    connectedCallback() {
      const hour = new Date().getHours();
      const scene = hour < 5 || hour >= 19 ? 'Night' : hour < 16 ? 'Morning' : 'Sunset';
      const base = '/art/ui/loading/west-v1/' + scene;
      this.dataset.scene = scene;
      const picture = document.createElement('div');
      const still = new Image();
      still.alt = '';
      still.fetchPriority = 'high';
      still.src = base + '.webp';
      picture.append(still);
      this.replaceChildren(picture);

      // Never make the destination wait on moving scenery. Keep the matching
      // still underneath until a decoded frame has reached the compositor.
      const reduce = matchMedia('(prefers-reduced-motion: reduce)');
      const connection = navigator.connection;
      let quality;
      try { quality = localStorage.getItem('lore-pref-video'); } catch {}
      if (quality === 'still' || reduce.matches || connection?.saveData || /2g/.test(connection?.effectiveType || '')) return;
      const video = document.createElement('video');
      video.muted = video.defaultMuted = video.loop = video.playsInline = true;
      video.disablePictureInPicture = true;
      video.preload = 'auto';
      const hd = base + '-1920.mp4';
      // A portrait crop can exceed 1080p even on a narrow Retina display.
      // Use the size of the painted frame, including its off-screen sides.
      const height = innerHeight * (innerHeight >= innerWidth ? .54 : 1);
      const pixels = Math.max(innerWidth, height * 16 / 9) * devicePixelRatio;
      const use4K = (quality === '3840' || (quality !== '1920' && pixels >= 1280)) && connection?.effectiveType !== '3g'
        && video.canPlayType('video/mp4; codecs="avc1.640034"') !== '';
      let source = use4K ? base + '-3840.mp4' : hd;
      let active = true;
      const reveal = () => { if (active && video.readyState >= 2) video.classList.add('playing'); };
      const stop = () => {
        if (!active) return;
        active = false;
        reduce.removeEventListener('change', stop);
        video.onerror = video.onplaying = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        picture.querySelectorAll('i').forEach(light => light.remove());
      };
      this.stop = stop;
      reduce.addEventListener('change', stop);
      const play = () => {
        video.src = source;
        video.play().catch(error => {
          if (active && error.name === 'NotAllowedError') stop();
        });
      };
      video.onerror = () => {
        if (source === hd) return stop();
        video.classList.remove('playing');
        source = hd;
        play();
      };
      video.onplaying = () => {
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
        else reveal();
      };
      picture.append(video);
      if (scene === 'Night' && video.requestVideoFrameCallback) {
        this.lightWindows(picture, video, () => active);
      }
      play();
    }

    disconnectedCallback() {
      this.stop?.();
      this.stop = undefined;
    }

    // The three lit windows and their timings are from the approved 4K loop.
    // The overlay shares exactly the same 16:9 crop as the movie, even on rotation.
    lightWindows(picture, video, active) {
      const windows = [[960.5,961,3.17,5.47],[1037.5,976.5,16.83,4.95],[1115,976,10.69,3.91]];
      const lights = windows.map(([x,y,start,length]) => {
        const box = document.createElement('i');
        box.style.maskImage = 'radial-gradient(ellipse 9.6% 34% at ' +
          100*(x-932)/210 + '% ' + 100*(y-936)/70 + '%,#000 53%,transparent 100%)';
        picture.append(box);
        return {box,start,length};
      });
      const ramp = (a,b,x) => {
        const u = Math.max(0,Math.min(1,(x-a)/(b-a)));
        return u*u*(3-2*u);
      };
      let last = Infinity;
      function frame(_, {mediaTime:t}) {
        if (!active()) return;
        for (const light of lights) {
          const {box,start,length} = light;
          if (t < last) {
            light.off = start + .12 + Math.random()*1.06;
            light.on = start + length - .2 - Math.random()*1.27;
          }
          const opacity = ramp(start-.32,start,t)*ramp(start+length+.25,start+length,t)*
            (1-ramp(light.off,light.off+.31,t)*ramp(light.on,light.on-.51,t));
          if (Number(box.style.opacity) !== opacity) box.style.opacity = opacity;
        }
        last = t;
        video.requestVideoFrameCallback(frame);
      }
      video.requestVideoFrameCallback(frame);
    }
  });
}
