import { preference } from './devicePreferences';
import { sfx, unlockSound, warmSounds } from './sound';
import { HOME_SOUNDS } from './soundAssets';

/** The HOME iframe shares the host's audio context, volume and mute state. */
export function bindHomeFeedback(doc: Document) {
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  void warmSounds(HOME_SOUNDS);
  let lastMode: string | undefined;
  let keyboard = false;
  function hover(target: EventTarget | null) {
    const mode = (target as Element | null)?.closest<HTMLButtonElement>('button.mode')?.dataset.a;
    if (!mode || mode === lastMode) return;
    lastMode = mode;
    unlockSound();
    if (preference('hover') === 'on') sfx('home-hover');
  }
  doc.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    keyboard = false;
    hover(e.target);
  }, options);
  doc.addEventListener('keydown', (e) => {
    unlockSound();
    keyboard = e.key.startsWith('Arrow') || e.key === 'Tab';
  }, options);
  doc.addEventListener('focusin', (e) => {
    if (keyboard) hover(e.target);
    keyboard = false;
  }, options);
  doc.addEventListener('pointerdown', (e) => {
    keyboard = false;
    unlockSound();
    // Native disabled buttons receive pointerdown but do not dispatch click.
    if (e.isPrimary && e.button === 0 && (e.target as Element).closest('button:disabled'))
      sfx('home-blocked');
  }, options);
  doc.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!button || button.disabled || button.closest('.home-sound')) return;
    unlockSound();
    const blocked = button.matches('[data-locked], [data-a="money:1"], [aria-disabled="true"]');
    sfx(blocked ? 'home-blocked' : 'home-confirm');
  }, options);
  return () => controller.abort();
}
