/** A single result clock folds the blades around the crystal, then seats the crown. */
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => {
  const p = clamp(n);
  return p * p * (3 - 2 * p);
};
const seat = (n: number) => {
  const p = clamp(n);
  return 1 - (1 - p) ** 3 * Math.cos(p * 1.65 * Math.PI);
};
export const RANK_REVEAL_START = 2100;
export const RANK_PROMOTION_END = 4250;
export const CRYSTAL_REVEAL_MS = 1480;
const HANDOFF_MS = 180;
export function assembledPose() {
  return {opacity:1, wing:0, fan:0, frame:1, core:0, crown:0, base:0, body:1, light:0, sweep:0};
}
export type EmblemPose = ReturnType<typeof assembledPose>;

export function arrivingPose(ms: number, descending = false): EmblemPose {
  const open = seat((ms - 95) / 640);
  const fan = seat((ms - 210) / 710);
  const sweep = ease((ms - 355) / 850);
  const pulse = Math.sin(clamp((ms - 250) / 800) * Math.PI);
  return {
    opacity:ease(ms / 165), wing:(1 - open) * (descending ? 11 : 23), fan:(1 - fan) * 9,
    frame:.76 + .24 * seat(ms / 530), core:(1 - seat(ms / 570)) * (descending ? -32 : 48),
    crown:(1 - seat((ms - 350) / 720)) * 24, base:(1 - seat((ms - 300) / 620)) * -16,
    body:.91 + .09 * seat(ms / 500) + pulse * (descending ? .018 : .065),
    light:Math.sin(sweep * Math.PI) * (descending ? .48 : .94), sweep,
  };
}

export function departingPose(ms: number): EmblemPose {
  const p = ease(ms / 320);
  return {
    opacity:1 - ease((ms - 225) / 145), wing:p * 21, fan:p * 8, frame:1 - p * .22,
    core:-p * 42, crown:p * 21, base:-p * 14, body:1 - p * .09,
    light:p * .74, sweep:p * .55,
  };
}

export function applyEmblemPose(el: HTMLElement, p: EmblemPose): void {
  el.style.opacity = String(p.opacity);
  el.style.setProperty('--crest-wing', p.wing + 'deg');
  el.style.setProperty('--crest-fan', p.fan + 'deg');
  el.style.setProperty('--crest-frame', String(p.frame));
  el.style.setProperty('--crest-core', p.core + 'deg');
  el.style.setProperty('--crest-crown', p.crown + 'px');
  el.style.setProperty('--crest-base', p.base + 'px');
  el.style.setProperty('--crest-body', String(p.body));
  el.style.setProperty('--crest-light', String(p.light));
  el.style.setProperty('--crest-sweep', (p.sweep * 124 - 62) + 'px');
}

export function revealEmblem(previous: HTMLElement, next: HTMLElement, ms: number, descending: boolean) {
  applyEmblemPose(previous, departingPose(ms));
  applyEmblemPose(next, arrivingPose(ms - HANDOFF_MS, descending));
}
