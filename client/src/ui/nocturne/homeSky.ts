import { flightDistance, smooth } from './riftFracture';
import { glimpse } from './riftOre';
import { skyLights } from './skyLights';
import type { LiveFrame } from './bridge';
import { view as lensView } from './flash/camera';
import { indigoField } from './indigoField';

export function homeSky(scene: HTMLElement, world: HTMLElement, client: NonNullable<LiveFrame['loreHome']>) {
  const far = document.createElement('canvas');
  const near = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'home-sky';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(far, near);
  scene.prepend(layer);
  const gl = far.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  let field: Awaited<ReturnType<typeof indigoField>>;
  let preparing = !!gl, generation = 0;
  const surface = near.getContext('2d');
  if (!surface) {
    far.hidden = true;
    return { select: () => {}, ready: Promise.resolve() };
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
  let arrival = 1;
  const dust = Array.from({ length: 470 }, () => {
    const angle = Math.random() * 2 * Math.PI, radius = 0.15 + Math.random() * 1.5;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius, z: 0.7 + Math.random() * 10 };
  });
  // Project both ends of a short exposure. The trails shorten naturally
  // as the camera brakes, and remain faint behind the larger facets.
  function fly() {
    const distance = flightDistance(arrival);
    const shutter = distance - flightDistance(Math.max(0, arrival - 0.006));
    ctx.save();
    ctx.translate(w / 2, h * 0.415);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#c5e5ff';
    const exposure = smooth(arrival / 0.12) * smooth((1 - arrival) / 0.29);
    for (const { x, y, z } of dust) {
      const depth = z - distance;
      if (depth < 0.12 || depth > 4) continue;
      const head = span / depth, tail = span / (depth + shutter);
      ctx.globalAlpha = exposure * Math.min(0.7, 0.36 / depth) * smooth((4 - depth) * 0.5);
      ctx.lineWidth = Math.max(0.5, head * 0.00115);
      ctx.beginPath();
      ctx.moveTo(x * tail, y * tail);
      ctx.lineTo(x * head, y * head);
      ctx.stroke();
    }
    ctx.restore();
  }
  client.launchRift = (mesh, sky) => {
    cover = null;
    if (!field || !active || !w || reduced.matches || gl?.isContextLost()) return;
    const advance = field.launch(mesh, sky);
    if (!advance) return;
    return (progress) => {
      arrival = progress;
      advance(progress);
      // Repaint before removing the cover, including on Escape/visibilitychange.
      if ((progress === 0 || progress === 1) && active) paint();
    };
  };
  function paint() {
    const fallback = !field && !preparing;
    if (far.hidden !== fallback) far.hidden = fallback;
    field?.draw(t);
    ctx.clearRect(0, 0, w, h);
    lights(ctx, front, t, w, h, span, cx, cy, !reduced.matches);
    if (arrival < 1) fly();
  }

  function tick(now: number) {
    if (!active || !visible || document.hidden || reduced.matches) return;
    if (cover?.isConnected) {
      request = requestAnimationFrame(tick);
      return;
    }
    cover = null;
    if (!last || now - last >= 1000 / 60 - 1) {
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
      const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)));
      const density = Math.min(ratio, Math.sqrt(1900000 / (w * h)));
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
    if (!reduced.matches) request = requestAnimationFrame(tick);
  }
  lensView.refresh = () => {
    if (reduced.matches && active && visible && w) paint();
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
    const next = gl ? await indigoField(gl).catch(() => undefined) : undefined;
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
  far.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    generation++;
    preparing = false;
    field?.dispose();
    field = undefined;
    sync();
  });
  far.addEventListener('webglcontextrestored', prepare);
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    generation++;
    lensView.refresh = undefined;
    bounds.disconnect();
    view.disconnect();
    cancelAnimationFrame(request);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    field?.dispose();
  });
  function select(home: boolean) {
    if (home !== active) {
      active = home;
      if (home && !checkedOre) {
        checkedOre = true;
        const ore = client.claimOre?.();
        if (ore) glimpse(scene, ore);
      }
      sync();
    }
  }
  return { select, ready };
}
