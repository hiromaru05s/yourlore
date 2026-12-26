import {PASSIVES} from '../shared/cards';
import {getLang} from '../i18n';
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const passiveIconUrl=(key:string):string=>`/art/biblion/moon/passive-${key}.svg`;
/** One accessible icon vocabulary for card faces, rules, search and the field. */
export function passiveIcon(key:string,options:{count?:number;granted?:boolean}={}):string{
 const p=PASSIVES[key]?.[getLang()];if(!p)return '';
 const count=options.count&&options.count>0?Math.floor(options.count):0;
 const label=`${p.name}${count?` ${count}`:''}: ${p.desc}`;
 return `<span class="psv passive-icon${options.granted?' kw--granted':''}" data-psv="${esc(key)}" role="img" aria-label="${esc(label)}" title="${esc(label)}"><img src="${esc(passiveIconUrl(key))}" alt="" decoding="async">${count?`<b aria-hidden="true">${count}</b>`:''}</span>`;
}

/** 07 月弧. The centers lie on the same quadratic as the printed arc.
 * Coordinates use 1/100 card width, independent of the projected board size. */
export function arrangeMoonArc(band: HTMLElement): void {
  const icons = band.querySelectorAll<HTMLElement>('.passive-icon');
  band.querySelector('.moon-arc')?.remove();
  if (!icons.length) return;
  const arc = document.createElement('div');
  arc.className = 'moon-arc';
  const step = Math.min(13, 91/(icons.length+1));
  const w = step*(icons.length+1), rise = 1.6+.12*w;
  arc.style.width = w+'%';
  arc.style.setProperty('--rise',String((rise+1)/100));
  arc.style.setProperty('--moon-size',String(step*.105/13));
  arc.innerHTML = `<svg class="moon-orbit" aria-hidden="true" viewBox="0 0 ${w} 20">
    <path d="M1 1 Q${w/2} ${1+rise*2} ${w-1} 1" stroke="#f5d294" stroke-opacity=".83" stroke-width=".58" fill="none"/>
    <path fill="#ffe8b0" d="M0 1l1.25-1.25L2.5 1 1.25 2.25ZM${w-2.5} 1l1.25-1.25L${w} 1l-1.25 1.25Z"/>
  </svg>`;
  icons.forEach((icon,j)=>{
    const x = step*(j+1), u = (x-1)/(w-2);
    icon.style.left = 100*x/w+'%';
    icon.style.top = 5*(1+4*u*(1-u)*rise)+'%';
    arc.append(icon);
  });
  band.append(arc);
}
