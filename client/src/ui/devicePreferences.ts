// Device-only settings. The live HUD and the shell are separate, same-origin documents.
const choices = {
  sky: ['auto', '1080', '1440', '2160'],
  fps: ['60', '30'],
  video: ['auto', '1920', '3840', 'still'],
  stars: ['on', 'off'],
  banners: ['on', 'off'],
  fullscreen: ['on', 'off'],
  tilt: ['on', 'off'],
  clicks: ['on', 'off'],
  hover: ['on', 'off'],
} as const;
export type DeviceKey = keyof typeof choices;
export function preference(key: DeviceKey) {
  const values: readonly string[] = choices[key];
  try {
    const value = localStorage.getItem('lore-pref-' + key);
    if (value && values.includes(value)) return value;
  } catch {
    /* use the original client defaults */
  }
  return values[0];
}
export function changePreference(key: DeviceKey, value: string) {
  const values: readonly string[] = choices[key];
  if (values.includes(value)) localStorage.setItem('lore-pref-' + key, value);
}

export function skySettings() {
  const limit = preference('sky');
  const pixels = limit === 'auto' ? 0 : (Number(limit) ** 2 * 16) / 9;
  return {
    stars: preference('stars') === 'on',
    fps: Number(preference('fps')),
    foreground: pixels || 3200000,
    background: pixels || 1900000,
  };
}
