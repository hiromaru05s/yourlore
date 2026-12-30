import { skySettings } from '../devicePreferences';
import { glimpse } from './riftOre';
import type { ManaCloud } from './skyParticles';
import { skyLights } from './skyLights';
import type { LiveFrame } from './bridge';
import { view as lensView } from './flash/camera';
import { indigoField } from './indigoField';

export function homeSky(scene: HTMLElement, world: HTMLElement, client?: NonNullable<LiveFrame['loreHome']>) {
  // Login renders in the top document. HOME has its own camera inside home-hud.
  const login = !client;
  if (login) Object.assign(lensView, { x: 0.708, anchorX: 0.708, zoom: 1.06, typeEnter: 0 });
  const far = document.createElement('canvas');
  const near = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'home-sky';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(far, near);
  scene.prepend(layer);
  far.hidden = login;
  const gl = far.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  let field: Awaited<ReturnType<typeof indigoField>>;
  let preparing = !!gl, generation = 0;
  const surface = near.getContext('2d');
  if (!surface) {
    far.hidden = true;
    return { select: () => {}, ready: Promise.resolve(), dispose: () => layer.remove() };
  }

  const overlay = document.createElement('canvas');
  overlay.className = 'sky-front';
  overlay.setAttribute('aria-hidden', 'true');
  world.append(overlay);
  const front = overlay.getContext('2d');
  const lights = skyLights();
  let checkedOre = false;
  const ctx = surface;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let options = skySettings();
  const paused = () => reduced.matches || !options.stars;
  const updateSettings = (event: StorageEvent) => {
    if (event.key && !['lore-pref-sky', 'lore-pref-fps', 'lore-pref-stars'].includes(event.key)) return;
    options = skySettings();
    w = 0;
    sync();
  };
  window.addEventListener('storage', updateSettings);
  let disposed = false;
  let active = false,
    visible = true,
    request = 0,
    last = 0,
    t = 0;
  let w = 0,
    h = 0,
    span = 0,
    cx = 0,
    cy = 0;

  // A full-screen loader already draws the stars. Keep the prepared GPU
  // scene resident, but do not contend with erosion for frames behind it.
  let cover = window.frameElement?.ownerDocument.querySelector('#startup .rift-pane, .is-home-loader .rift-pane');
  let grains: Readonly<ManaCloud> | undefined;
  let skyOffset = 0;
  if (client) client.launchRift = (mesh, sky, released, skyTime) => {
    cover = null;
    grains = released;
    skyOffset = skyTime - t;
    last = 0;
    if (!field || !active || !w || paused() || gl?.isContextLost()) return;
    const advance = field.launch(mesh, sky);
    if (!advance) return;
    return (progress) => {
      advance(progress);
      // Repaint before removing the cover, including on Escape/visibilitychange.
      if ((progress === 0 || progress === 1) && active) paint();
    };
  };
  function paint() {
    const fallback = !field && (login || !preparing);
    if (far.hidden !== fallback) far.hidden = fallback;
    field?.draw(t);
    ctx.clearRect(0, 0, w, h);
    lights(ctx, front, t + skyOffset, w, h, span, cx, cy, !paused(), grains);
  }

  function tick(now: number) {
    if (!active || !visible || document.hidden || paused()) return;
    if (cover?.isConnected) {
      request = requestAnimationFrame(tick);
      return;
    }
    cover = null;
    if (!last || now - last >= 1000 / options.fps - 1) {
      if (last) t += Math.min(0.1, (now - last) / 1000);
      last = now;
      paint();
    }
    request = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(request);
    last = 0;
    if (!visible || !active || document.hidden) return;
    const width = layer.clientWidth,
      height = layer.clientHeight;
    if (!width || !height) return;
    if (width !== w || height !== h) {
      w = width;
      h = height;
      const portrait = w < h;
      span = Math.min(h, w * 1.23);
      cx = w * (portrait ? 0.747 : 0.621);
      cy = h * (portrait ? 0.53 : 0.456);
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(options.foreground / (w * h)));
      const density = Math.min(ratio, Math.sqrt(options.background / (w * h)));
      near.width = Math.round(w * ratio);
      near.height = Math.round(h * ratio);
      far.width = Math.round(w * density);
      far.height = Math.round(h * density);
      ctx.setTransform(near.width / w, 0, 0, near.height / h, 0, 0);
      overlay.width = near.width;
      overlay.height = near.height;
      front?.setTransform(near.width / w, 0, 0, near.height / h, 0, 0);
      field?.resize(cx / w, cy / h, span / w);
    }
    paint();
    if (!paused()) request = requestAnimationFrame(tick);
  }
  lensView.refresh = () => {
    if (paused() && active && visible && w) paint();
  };
  const bounds = new ResizeObserver(sync);
  bounds.observe(layer);
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  view.observe(layer);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  async function prepare() {
    const id = ++generation;
    preparing = !!gl;
    const next = gl ? await indigoField(gl, login).catch(() => undefined) : undefined;
    if (id !== generation) {
      next?.dispose();
      return;
    }
    field = next;
    preparing = false;
    w = 0;
    sync();
  }
  const ready = prepare();
  function contextLost(e: Event) {
    e.preventDefault();
    generation++;
    preparing = false;
    field?.dispose();
    field = undefined;
    sync();
  }
  far.addEventListener('webglcontextlost', contextLost);
  far.addEventListener('webglcontextrestored', prepare);
  function leave(e: PageTransitionEvent) {
    if (!e.persisted) dispose();
  }
  window.addEventListener('pagehide', leave);
  function dispose() {
    if (disposed) return;
    disposed = true;
    active = false;
    generation++;
    window.removeEventListener('pagehide', leave);
    far.removeEventListener('webglcontextlost', contextLost);
    far.removeEventListener('webglcontextrestored', prepare);
    lensView.refresh = undefined;
    window.removeEventListener('storage', updateSettings);
    bounds.disconnect();
    view.disconnect();
    cancelAnimationFrame(request);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    field?.dispose();
    field = undefined;
    layer.remove();
    overlay.remove();
    if (login) gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  function select(home: boolean) {
    if (!disposed && home !== active) {
      active = home;
      if (home && !checkedOre) {
        checkedOre = true;
        const ore = client?.claimOre?.();
        if (ore) glimpse(scene, ore);
      }
      sync();
    }
  }
  return { select, ready, dispose };
}
