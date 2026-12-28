/** Only field art is swappable. The play surface, rift targets and shared
 * market use the same coordinates regardless of the selected art. */
export const fieldSkins = {
  ivory: {src:'/art/battlefields/glass03/arc-ivory.webp', authoredFor:'me'},
  onyx: {src:'/art/battlefields/glass03/arc-onyx.webp', authoredFor:'opp'},
} as const
export type FieldSkin = keyof typeof fieldSkins
export type FieldSide = 'me' | 'opp'
export function setFieldSkin(root: HTMLElement, side: FieldSide, skin: FieldSkin) {
  const layer = root.querySelector<HTMLImageElement>(`.glass-field[data-side="${side}"]`)
  if (!layer || layer.dataset.skin===skin) return
  const art = fieldSkins[skin]
  layer.src = art.src
  layer.dataset.skin = skin
  layer.style.transform = side === art.authoredFor ? 'none' : 'scaleY(-1)'
}
export function mountFields(root: HTMLElement) {
  const table = document.createElement('div')
  table.className = 'glass-table'
  table.setAttribute('aria-hidden','true')
  root.querySelector('.game')!.prepend(table)
  for(const side of ['me','opp'] as const){
    const img = new Image()
    img.className = 'glass-field'
    img.dataset.side = side
    img.alt = ''
    table.append(img)
    setFieldSkin(root,side,side==='me'?'ivory':'onyx')
  }
}
