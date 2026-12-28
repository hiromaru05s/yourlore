import { seedFace } from './riftCuts';
import { glimpse } from './riftOre';
import { skyLights } from './skyLights';
import type { LiveFrame } from './bridge';
import { view as lensView } from './flash/camera';
import { indigoField } from './indigoField';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

export function homeSky(scene: HTMLElement, world: HTMLElement, client: NonNullable<LiveFrame['loreHome']>) {
  const far = document.createElement('canvas');
  const near = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'home-sky';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(far, near);
  scene.prepend(layer);
  const gl = far.getContext('webgl2', { alpha: false, antialias: true, depth: false });
  let field = gl && indigoField(gl);
  const surface = near.getContext('2d');
  if (!surface) {
    field?.dispose();
    far.hidden = true;
    return () => {};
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

  function paint() {
    far.hidden = !field;
    if (lensView.arrival === 1) field?.draw(t);
    ctx.clearRect(0, 0, w, h);
    lights(ctx, front, t, w, h, span, cx, cy, !reduced.matches);
  }

  function tick(now: number) {
    if (!active || !visible || document.hidden || reduced.matches) return;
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
  let reflection: HTMLCanvasElement | undefined;
  client.entry = (fraction, source) => {
    lensView.arrival = fraction;
    if (source) field?.takeSky(source);
    if (field && w) field.draw(t);
    if (fraction === 1) {
      reflection?.remove();
      reflection = undefined;
    }
    if (field) return;
    const plate = layer.querySelector<HTMLElement>('.sky-library');
    const image = plate?.querySelector('img');
    const letters = plate?.querySelector<HTMLElement>('.rift-type');
    if (!plate || !image || !letters) return;
    // Carry the same piece of the loading sky even without a GL context.
    if (source) {
      const side = (Math.min(source.width, source.height) * seedFace.r) / 0.39;
      reflection = document.createElement('canvas');
      reflection.width = reflection.height = Math.round(side);
      reflection
        .getContext('2d')
        ?.drawImage(
          source,
          source.width * seedFace.x - side / 2,
          source.height * seedFace.y - side / 2,
          side,
          side,
          0,
          0,
          reflection.width,
          reflection.height,
        );
      reflection.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2';
      reflection.style.clipPath = image.style.clipPath;
      plate.append(reflection);
    }
    const f = smooth((fraction - 0.11) / 0.66);
    const lift = Math.sin(f * Math.PI);
    const x = w * (seedFace.x - lensView.x) * (1 - f);
    const y = h * ((seedFace.y - lensView.y) * (1 - f) - 0.077 * lift);
    const side = (Math.min(w, h) * seedFace.r) / 0.39;
    const scale = (size: number) => 1 + (side / Math.max(size, 1) - 1) * (1 - f);
    plate.style.translate = f === 1 ? '' : `calc(-50% + ${x}px) calc(-50% + ${y}px)`;
    plate.style.scale = f === 1 ? '' : `${scale(plate.offsetWidth) * (1 - 0.23 * lift)} ${scale(plate.offsetHeight)}`;
    plate.style.rotate = f === 1 ? '' : -12 * lift + 'deg';
    letters.style.opacity = String(0.34 * smooth((fraction - 0.56) / 0.32));
    if (reflection) reflection.style.opacity = String(1 - smooth((fraction - 0.31) / 0.34));
  };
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
  far.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    field?.dispose();
    field = undefined;
    sync();
  });
  far.addEventListener('webglcontextrestored', () => {
    field = gl && indigoField(gl);
    w = 0;
    sync();
  });
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    client.entry = undefined;
    lensView.refresh = undefined;
    bounds.disconnect();
    view.disconnect();
    cancelAnimationFrame(request);
    reduced.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    field?.dispose();
  });
  return (home: boolean) => {
    if (home !== active) {
      active = home;
      if (home && !checkedOre) {
        checkedOre = true;
        const ore = client.claimOre?.();
        if (ore) glimpse(scene, ore);
      }
      sync();
    }
  };
}
