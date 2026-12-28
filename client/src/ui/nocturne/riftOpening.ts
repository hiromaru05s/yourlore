import { skyLights } from './skyLights';
import { fracture, clamp, smooth } from './riftFracture';
import { exposure } from './riftSeams';
import { flight } from './riftBurst';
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
  let dissolve = dial ? manaDissolve(dial) : undefined;
  const seams = exposure(ctx, sheet, mesh, ratio);
  function cosmos(now: number) {
    const t = reduced.matches ? 0 : (now - started) / 1000;
    sky.save();
    sky.fillStyle = '#030517';
    sky.fillRect(0, 0, w, h);
    if (image.naturalWidth) {
      const height = Math.max(h, (w * 9) / 16) * 1.14;
      sky.translate(w * (0.5 + 0.009 * Math.sin(t * 0.17)), h * (0.5 + 0.015 * Math.cos(t * 0.21)));
      sky.globalAlpha = 0.76;
      sky.drawImage(image, (-height * 8) / 9, -height / 2, (height * 16) / 9, height);
    }
    sky.restore();
    sky.save();
    lights(
      sky,
      null,
      t,
      w,
      h,
      Math.min(h, w * 1.23),
      w * (w < h ? 0.747 : 0.621),
      h * (w < h ? 0.53 : 0.456),
      !reduced.matches,
    );
    sky.restore();
  }
  let last = -Infinity,
    progress = 0,
    painted = -1;
  function emit(now: number) {
    if (!dissolve || progress < 0.12 || reduced.matches) return;
    try {
      if (dissolve(progress, now)) dissolve = undefined;
    } catch {
      dissolve = undefined;
      dial?.querySelector('canvas')?.remove();
    }
  }
  function drift(now: number) {
    if (!canvas.isConnected || canvas.closest('[data-startup-error]')) return;
    emit(now);
    if (canvas.closest('.rift-breaking')) {
      if (dissolve) requestAnimationFrame(drift);
      return;
    }
    if (!document.hidden && now - last >= 1000 / 45 - 1) {
      cosmos(now);
      last = now;
    }
    if (!reduced.matches) requestAnimationFrame(drift);
  }
  canvas.before(sheet);
  cosmos(started);
  if (!reduced.matches) requestAnimationFrame(drift);
  else if (!image.naturalWidth) image.addEventListener('load', () => cosmos(started), { once: true });

  function draw(f: number) {
    progress = 0.1 + 0.9 * f;
    if (f === 1) emit(performance.now());
    if (f === painted || (f < 1 && f - painted < 0.003)) return;
    painted = f;
    seams(f, 0);
  }
  function launch(begin?: RiftLaunch) {
    const advance = begin?.(mesh, sheet);
    const fallback = advance ? undefined : flight(ctx, sheet, mesh);
    return (t: number) => {
      const release = clamp((t - 0.057) / 0.943);
      advance?.(release);
      if (!release) {
        seams(1, smooth(t / 0.057));
        return;
      }
      // The geometry underneath begins with the same surface UVs. Follow
      // its velocity instead of fading through a separate transition scene.
      sheet.style.opacity = String(1 - smooth(release / 0.043));
      ctx.clearRect(0, 0, w, h);
      fallback?.(release);
      if (release < 0.14) seams(1, 1, release);
    };
  }
  return { draw, launch };
}
