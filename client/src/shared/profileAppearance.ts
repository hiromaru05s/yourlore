/** The original white portrait is the fallback for older accounts and rooms. */
export const starterBackgrounds = ['plain', 'black'] as const;
export type ProfileBackground = typeof starterBackgrounds[number];
export function isProfileBackground(value: unknown): value is ProfileBackground {
  return starterBackgrounds.some(id => id === value);
}
export function profileBackground(value: unknown): ProfileBackground {
  return isProfileBackground(value) ? value : 'plain';
}

export const backgroundNames: Record<ProfileBackground, [string,string,string]> = {
  plain: ['白','White','흰색'],
  black: ['黒','Black','검은색'],
};
