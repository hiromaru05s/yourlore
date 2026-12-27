export const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function control(act: string, label: string, cls = '', body = esc(label), props = '') {
  return `<button type="button" class="${cls}" data-a="${esc(act)}" aria-label="${esc(label)}" ${props}>${body}</button>`;
}
