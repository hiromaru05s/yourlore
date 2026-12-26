import {printCard} from './pack-silver.mjs';
import {C,stats,textFor} from './engine.mjs';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const baseCard=id=>({uid:id,id,atk:0,hp:0,value:0,costDown:0,ward:false,up:0});
export function cardHTML(c,opt={}){
  const d=C[c.id], width=opt.width||130;
  const face=printCard(d.loreId,c.uid,{...stats(c),damage:c.damage||0,field:!!opt.field});
  return `<button class="cardwrap ${opt.selected?'selected':''} ${opt.dim?'resting':''} ${opt.target?'targetable':''}"
    data-act="${opt.action||'detail'}" data-uid="${esc(c.uid)}" ${opt.extra||''} aria-label="${esc(d.name)}"
    style="--card-w:${width}px;--card-h:${width/.64}px;--field-card-size:${opt.width||90}px">${face}${opt.caption?`<span class="card-caption">${esc(opt.caption)}</span>`:''}${c.up?`<span class="upgrade-badge">+${c.up}</span>`:''}</button>`;
}
