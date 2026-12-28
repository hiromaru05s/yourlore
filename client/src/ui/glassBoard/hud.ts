// The live portrait owns values, counters and meter fills. Only the backing
// illustration lives in this coordinate system (glassBoard/place.ts).
function plate(id:string){
  const grad=(key:string,stops:string[],x=0,y=1)=>
    `<linearGradient id="${id+key}" x2="${x}" y2="${y}">${stops.map((c,j)=>`<stop offset="${j/(stops.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
  const ink=(key:string)=>`url(#${id+key})`
  const border=ink('metal'),glass=ink('glass'),fade=ink('fade')
  const white='#ddfaff'
  const accent='#85dfff'
  const path=(d:string,fill='none',stroke='none',width=1,opacity=1)=>
   `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" opacity="${opacity}"/>`
  const line=(d:string,stroke=border,w=1,opacity=1)=>path(d,'none',stroke,w,opacity)
  const star=(x:number,y:number,r:number,c=white)=>
   `<g transform="translate(${x} ${y}) scale(${r/10})">`+path('M0 -12 Q1 -1.2 9 0 Q1 1.2 0 12 Q-1 1.2 -9 0 Q-1 -1.2 0 -12Z',c)+'</g>'
  const defs=grad('glass',['#a0ebff1f','#498aff06','#10223f00','#64cfff22'])+
    grad('metal',['#80aecf','#fff','#98bfdc','#547fa6','#a6d2fb','#faffff','#749ecf'],1,.17)
    +grad('fade',[accent+'00',accent+'9e',white,accent+'85',accent+'00'],1,0)
  const shell=(d:string)=>path(d,glass,'#031c454d',3)+line(d,border,1.45)
  const art=shell('M25 1H693Q712 1 712 21V90Q712 110 693 110H25Q1 110 1 86V25Q1 1 25 1Z')
      +line('M26 5H686Q708 5 708 24V87Q708 106 686 106H26Q5 106 5 86V25Q5 5 26 5Z','#bfe6ff',.85,.53)
      +path('M6 31V23Q6 6 25 6H508L468 31Z','#b1ebff10')
      +path('M275 5H311L217 106H181Z M317 5H325L231 106H223Z M477 5H529L427 106H375Z','#d2faff1b')
      +line('M18 33H485',border,1,.62)+line('M143 1H411',fade,2.3)
      +line('M123 39V98','#d4ebff',.8,.32)+star(470,17,9)+star(456,22,3)
      +line('M470 109L504 49M470 2L504 62',border,1,.7)
       +`<circle cx="576" cy="56" r="80" fill="#102044" stroke="${border}" stroke-width="2"/>`
  return `<span class="hud-glass" aria-hidden="true"></span><svg class="hud-art" viewBox="0 0 713 111" preserveAspectRatio="none" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`
}
export const hudArt={me:plate('hudMe'),opp:plate('hudOpp')}

// Keep the original accessible labels and use the same silhouettes at small sizes.
export function installGems(root:HTMLElement){
  const art = {
    life:['#ff7a80','#c7244e','M12 22L2 12Q-1 6 5 3Q9 1 12 6Q15 1 19 3Q25 6 22 12Z','M2 11L7 5L12 9L17 5L22 11L12 20Z','M2 11L12 9L7 5ZM12 9L17 5L22 11Z'],
    mana:['#56dcff','#1862c7','M12 1L21 12L12 23L3 12Z','M12 3L12 13L4 12ZM12 13L20 12L12 22Z','M12 6L16 12L12 18L8 12Z'],
    shield:['#bce3ff','#508ed2','M12 1L22 5L21 13Q20 18 12 23Q4 18 3 13L2 5Z','M12 4L19 7L18 13L12 20L6 13L5 7Z','M12 4L5 7L6 13L12 20Z'],
    dew:['#43eafa','#1069c4','M12 1C10 6 4 9 4 15A8 8 0 0 0 20 15C20 9 14 6 12 1Z','M12 4L12 16L5 14ZM12 16L19 14L12 22Z','M7 14L10 9L9 15L12 19L8 18Z'],
    brand:['#ffab55','#b74015','M12 1L19 8L17 12L19 16L12 23L5 16L7 12L5 8Z','M12 4L12 20L6 16L8 12L6 8Z','M12 7L15 12L12 17L9 12Z']
  }
  for(const [kind,[hi,lo,outline,facet,glare]] of Object.entries(art)){
    const edge='#f3fbff'
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
      <linearGradient id="t" x2=".2" y2="1"><stop stop-color="white"/><stop offset=".33" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient>
      <path d="${outline}" fill="url(#t)" stroke="${edge}" stroke-width="1.15"/>
      <path d="${facet}" fill="${lo}" opacity=".78"/>
      <path d="${glare}" fill="${kind==='mana'?'#163558':'white'}" opacity=".9"/>
      ${kind==='brand'?'<path d="M1 8L4 12L1 16M23 8L20 12L23 16" fill="none" stroke="#ffb868" stroke-width="2"/>':''}
    </svg>`
    root.style.setProperty('--gem-'+kind,'url("data:image/svg+xml,'+encodeURIComponent(svg).replaceAll('(','%28').replaceAll(')','%29')+'")')
  }
}
