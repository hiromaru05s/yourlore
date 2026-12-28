// The two scrolling rows are the cut type itself. Distances are expressed in
// glyph units and the clock in 60 Hz frames. No second marquee at the landing.
import './split.css';
const ms = 1000 / 60;
export const replayRate = () => (document.body.dataset.slow === 'true' ? 0.25 : 1);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};
const f0 = 12,
  end = 44;
const curve = (fn: (f: number) => Keyframe) => Array.from({ length: end - f0 + 1 }, (_, i) => fn(f0 + i));
const n = (name: string, parent: HTMLElement) => {
  const d = document.createElement('div');
  d.className = name;
  parent.appendChild(d);
  return d;
};
export function split(host: HTMLElement, burst: HTMLElement, mark: string, signal: AbortSignal) {
  // Retain the first 200 ms of the title. Only 01's cut and travel use
  // the faster clock. The looping rows still move at real-time speed.
  const rate = 2;
  const frame = (f: number) => (f <= f0 ? f : f0 + (f - f0) / rate);
  function run(el: Element, frames: Keyframe[], first: number, last: number, fill: FillMode = 'both') {
    return el.animate(frames, {
      duration: (frame(last) - frame(first)) * ms,
      delay: frame(first) * ms,
      easing: 'linear',
      fill,
    });
  }
  const hit = burst.querySelector<HTMLElement>('.hit')!;
  const strap = burst.querySelector<HTMLElement>('.strap')!;
  const w = innerWidth,
    h = innerHeight,
    portrait = w < h;
  const box = hit.querySelector('svg')!.viewBox.baseVal;
  const H = box.height,
    W = box.width,
    pitch = W + H * 1.1;
  const height = Math.min(0.75 * Math.min(0.26 * w, 0.36 * h), ((portrait ? 0.92 : 0.78) * w * H) / W);
  // Original 01 registration flash through F11. Collapse the paper independently
  // of the type, keeping the heights and angle exactly matched at F12.
  hit.animate([{ opacity: 1 }, { opacity: 0 }], { duration: f0 * ms, easing: 'steps(1,end)', fill: 'both' });
  run(burst, [{ zIndex: '75' }, { zIndex: '75' }], 0, 17, 'none');
  const fold = 5;
  run(
    strap,
    [
      { transform: 'none' },
      { offset: 0.2, transform: 'scaleY(.92)' },
      { offset: 0.56, transform: 'scaleY(.19)' },
      { offset: 0.79, transform: 'scaleY(.025)' },
      { transform: 'scaleY(0)' },
    ],
    f0,
    f0 + fold,
    'forwards',
  );
  const flash = n('crease', burst);
  flash.style.rotate = '-7deg';
  run(
    flash,
    [
      { opacity: 0, transform: 'scale(0,.2)' },
      { offset: 0.19, opacity: 1, transform: 'scale(.88,1)' },
      { offset: 0.38, opacity: 1, transform: 'scale(1.03,.48)' },
      { opacity: 0, transform: 'scale(1.18,.01)' },
    ],
    10.5,
    16.5,
  );
  flash.getAnimations()[0].onfinish = () => flash.remove();
  const actor = host.querySelector<HTMLElement>('.flight:not(.depart)')!;
  if (actor) actor.style.animationDelay = 16 * ms + 'ms';
  for (const upper of [true, false]) {
    const dir = upper ? -1 : 1;
    const layer = n('split-row ' + (upper ? 'upper' : 'lower'), host);
    run(layer, [{ zIndex: upper ? '76' : '77' }, { zIndex: upper ? '76' : '77' }], 0, 17, 'none');
    const rig = n('rail-axis', layer),
      track = n('type-run', rig);
    // The large backing resolution keeps oblique strokes crisp when magnified.
    const unit = 3;
    const primary = n('word main-word', track);
    primary.innerHTML = mark;
    const shape = primary.querySelector('svg')!;
    const styles = {
      width: W * unit + 'px',
      height: H * unit + 'px',
      top: (-H * unit) / 2 + 'px',
      left: (-W * unit) / 2 + 'px',
    };
    Object.assign(primary.style, styles);
    const others = n('neighbors', track);
    for (let i = -3; i <= 3; i++) {
      if (i !== 0) {
        const copy = n('word', others);
        Object.assign(copy.style, styles, { left: (pitch * i - W / 2) * unit + 'px' });
        copy.innerHTML = mark;
      }
      if (upper) {
        const sep = n('star-stop', others);
        sep.style.left = ((i + 0.5) * pitch - H * 0.35) * unit + 'px';
      }
    }
    function landing() {
      const w = innerWidth,
        h = innerHeight,
        port = w < h,
        compact = !port && h <= 540;
      const endH = port
        ? Math.min(0.096 * w, 0.049 * h)
        : upper
          ? Math.min(0.08 * w, (compact ? 0.09 : 0.121) * h)
          : Math.min(0.073 * w, 0.118 * h);
      const endAngle = port ? (upper ? -16 : -11) : upper ? -5 : -9;
      const ex = port ? (upper ? 0.115 : 0.137) : upper ? (compact ? 0.79 : 0.478) : 0.233;
      const ey = port ? (upper ? 0.265 : 0.419) : upper ? (compact ? 0.187 : 0.097) : 0.858;
      return { endH, endAngle, ex, ey };
    }
    const { endH, endAngle, ex, ey } = landing();
    const cruise = ((upper ? 10 : 47 / 3) * pitch) / 560;
    const drift = (((dir * endH) / H) * pitch) / (cruise * 60);
    const rad = (endAngle * Math.PI) / 180;
    // At the endpoint the derivative is the same as the infinite run.
    const sample = (f: number) => {
      const t = (f - f0) * 0.73;
      const k = clamp(t / 18);
      const fly = 1 - Math.pow(1 - k, 3.65) * (1 + 2.55 * k);
      const y = 1 - Math.pow(1 - k, 3.85) * (1 + 1.8 * k);
      const recoil = Math.sin(Math.PI * k) * Math.pow(1 - k, 1.7);
      const depth = smooth((t - 1) / 14);
      const x = mix(0.5, ex, smooth(t / 13)),
        v = mix(0.5, ey, y) + dir * 0.063 * recoil;
      const angle = mix(-7, endAngle, fly) - 3 * recoil,
        size = mix(height, endH, fly);
      const advance = ((f - end) * drift * depth) / rate;
      return { x: x * w + advance * Math.cos(rad), y: v * h + advance * Math.sin(rad), angle, size };
    };
    const pose = (f: number) => {
      const p = sample(f);
      return {
        transform: `translate3d(${p.x}px,${p.y}px,0) rotate(${p.angle}deg) scale(${p.size / (unit * H)})`,
      };
    };
    const travel = run(rig, curve(pose), f0, end);
    function adapt() {
      const { endH, endAngle, ex, ey } = landing();
      travel.cancel();
      rig.style.transform =
        'translate3d(' +
        ex * innerWidth +
        'px,' +
        ey * innerHeight +
        'px,0) rotate(' +
        endAngle +
        'deg) scale(' +
        endH / (unit * H) +
        ')';
      layer.style.maskPosition = ex * 100 + '% 50%';
    }
    window.addEventListener('resize', adapt, { signal });
    const steady = track.animate(
      [{ transform: 'translateX(0)' }, { transform: `translateX(${dir * pitch * unit}px)` }],
      {
        delay: frame(end) * ms,
        duration: cruise * 1000,
        iterations: Infinity,
        easing: 'linear',
        fill: 'both',
      },
    );
    // Mask stays wide during separation, then opens into the HUD's two corridors.
    layer.style.maskPosition = ex * 100 + '% 50%';
    run(
      layer,
      [
        { opacity: 0, maskSize: '1600% 100%' },
        { offset: 0.001, opacity: 1, maskSize: '1600% 100%' },
        { offset: 0.25, opacity: 1, maskSize: '750% 100%' },
        { offset: 0.6, opacity: 1, maskSize: '130% 100%' },
        { opacity: 1, maskSize: '100% 100%' },
      ],
      f0 - 0.045,
      31,
    );
    run(others, [{ opacity: 0 }, { opacity: 1 }], 19, 33);
    // Complementary cut planes reveal the missing half as the belt unwinds.
    run(
      primary,
      curve((f) => {
        const crop = 50 * (1 - smooth((f - 14) / 8));
        return { clipPath: upper ? 'inset(0 0 ' + crop + '% 0)' : 'inset(' + crop + '% 0 0 0)' };
      }),
      f0,
      end,
    );
    shape.style.strokeLinejoin = 'round';
    run(
      shape,
      [
        { color: '#061533', stroke: 'transparent', strokeWidth: '0' },
        { offset: 0.13, color: '#002947', stroke: '#eaffff', strokeWidth: '1.4' },
        { offset: 0.27, color: upper ? '#e6ffff' : '#b4faffd9', stroke: '#efffff', strokeWidth: '1.5' },
        {
          offset: 0.5,
          color: upper ? '#90f6ff' : '#61ecff33',
          stroke: upper ? '#eaffff' : '#68f9ff',
          strokeWidth: upper ? '.5' : '1.6',
        },
        {
          color: upper ? '#94eaff' : '#051730',
          stroke: upper ? 'transparent' : '#55e6ff',
          strokeWidth: upper ? '0' : '1.85',
        },
      ],
      f0,
      26,
    );
    signal.addEventListener('abort', () => steady.pause(), { once: true });
  }
}
