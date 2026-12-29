import { manaCloud } from './skyParticles';
import { skyLights } from './skyLights';
import { fracture, clamp, smooth } from './riftFracture';
import { transmittedLight } from './riftLight';
import { exposure } from './riftSeams';
import { flight, flightDust } from './riftBurst';
import { manaDissolve } from './manaDissolve';
import type { RiftLaunch } from './bridge';

let backdrop: HTMLImageElement | undefined;
export function warmRift() {
  if (!backdrop) {
    backdrop = new Image();
    backdrop.src = '/art/home/rift/sky.webp';
    void backdrop.decode?.().catch(() => {});
  }
  return backdrop;
}

export function riftPane(canvas: HTMLCanvasElement) {
  const surface = canvas.getContext('2d');
  if (!surface) return;
  const ctx = surface;
  const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(2350000 / (innerWidth * innerHeight)));
  const w = (canvas.width = Math.max(1, Math.round(innerWidth * ratio)));
  const h = (canvas.height = Math.max(1, Math.round(innerHeight * ratio)));
  const mesh = fracture(w, h);
  const sheet = document.createElement('canvas');
  sheet.className = 'rift-current';
  sheet.width = w;
  sheet.height = h;
  const sky = sheet.getContext('2d')!;
  const image = warmRift(),
    lights = skyLights();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const started = performance.now();
  const dial = canvas.closest('.loading-ritual')?.querySelector<HTMLElement>('.loading-dial');
  // HOME also draws its lights in CSS pixels. Keep the paths and apparent
  // size identical across the handoff, even on high-density displays.
  const width = innerWidth, height = innerHeight;
  const grains = manaCloud(width, height);
  let dissolve = dial ? manaDissolve(dial, grains) : undefined;
  const skyFrame = new DOMMatrix();
  const seams = exposure(ctx, image, skyFrame, mesh, ratio);
  // Keep scattering live when progress stops. Only redraw the expensive
  // refractive surface when the fracture itself changes.
  const rays = document.createElement('canvas');
  rays.className = 'rift-rays';
  rays.width = Math.ceil(w * 0.72);
  rays.height = Math.ceil(h * 0.72);
  const glow = rays.getContext('2d')!;
  glow.scale(rays.width / w, rays.height / h);
  glow.globalCompositeOperation = 'lighter';
  const shafts = transmittedLight(mesh);
  function illuminate(now: number, tension = 0, release = 0) {
    glow.clearRect(0, 0, w, h);
    shafts(glow, progress, (now - started) / 1000, tension, release);
  }
  function cosmos(now: number) {
    const t = reduced.matches ? 0 : (now - started) / 1000;
    sky.save();
    sky.fillStyle = '#030517';
    sky.fillRect(0, 0, w, h);
    if (image.naturalWidth) {
      const sh = Math.max(h, (w * 9) / 16) * 1.14, sw = sh * 16 / 9;
      skyFrame.a = sw / image.naturalWidth;
      skyFrame.d = sh / image.naturalHeight;
      skyFrame.e = w * (0.5 + 0.009 * Math.sin(t * 0.17)) - sw / 2;
      skyFrame.f = h * (0.5 + 0.015 * Math.cos(t * 0.21)) - sh / 2;
      sky.globalAlpha = 0.76;
      sky.drawImage(image, skyFrame.e, skyFrame.f, sw, sh);
    }
    sky.restore();
    sky.save();
    sky.scale(w / width, h / height);
    lights(
      sky,
      null,
      t,
      width,
      height,
      Math.min(height, width * 1.23),
      width * (width < height ? 0.747 : 0.621),
      height * (width < height ? 0.53 : 0.456),
      !reduced.matches,
      reduced.matches ? undefined : grains,
    );
    sky.restore();
  }
  let last = -Infinity,
    progress = 0,
    painted = -1;
  function emit(now: number) {
    if (!dissolve || reduced.matches) return;
    try {
      if (dissolve(progress, (now - started) / 1000)) dissolve = undefined;
    } catch {
      dissolve = undefined;
      grains.length = 0;
      dial?.querySelector('canvas')?.remove();
    }
  }
  function drift(now: number) {
    if (!canvas.isConnected || canvas.closest('[data-startup-error]')) return;
    if (canvas.closest('.rift-breaking')) return;
    if (!document.hidden && (dissolve || now - last >= 1000 / 60 - 1)) {
      cosmos(now);
      if (painted > 0) illuminate(now);
      last = now;
    }
    if (!reduced.matches) requestAnimationFrame(drift);
  }
  canvas.before(sheet);
  canvas.after(rays);
  emit(started);
  cosmos(started);
  if (!reduced.matches) requestAnimationFrame(drift);
  else if (!image.naturalWidth) image.addEventListener('load', () => cosmos(started), { once: true });

  function draw(value: number) {
    progress = value;
    // Match the logo to this paint of the gauge, including the 65% crossing.
    if (dissolve) emit(performance.now());
    if (value < 0.1) return;
    const f = (value - 0.1) / 0.9;
    if (f === painted || (f < 1 && f - painted < 0.003)) return;
    painted = f;
    seams(f, 0);
  }
  function launch(begin?: RiftLaunch) {
    // Include the last emissions even when Start follows readiness immediately.
    const now = performance.now();
    cosmos(now);
    const advance = begin?.(mesh, sheet, grains, (now - started) / 1000);
    const dust = flightDust(ctx, w, h);
    const fallback = advance ? undefined : flight(ctx, sheet, mesh);
    return (t: number) => {
      const release = clamp((t - 0.057) / 0.943);
      advance?.(release);
      if (release < 0.11) illuminate(performance.now(), smooth(t / 0.057), release);
      else rays.style.display = 'none';
      if (!release) {
        seams(1, smooth(t / 0.057));
        return;
      }
      // The geometry underneath begins with the same surface UVs. Follow
      // its velocity instead of fading through a separate transition scene.
      sheet.style.opacity = String(1 - smooth(release / 0.043));
      ctx.clearRect(0, 0, w, h);
      fallback?.(release);
      if (release < 1) dust(release);
      if (release < 0.14) seams(1, 1, release);
    };
  }
  return { draw, launch };
}
