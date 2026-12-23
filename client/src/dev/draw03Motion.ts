import {drawSmooth as ease} from '../ui/drawMotion'
import {handSlotSpace,type HandLayout} from '../ui/handGeometry'
import {decorateDrawBack} from '../ui/cosmetics/sleeve'
import {DRAW_THICKNESS_RATIO} from '../ui/cardThickness'

export type Style = 1|2|3
export const durations={1:740,2:1080,3:1200}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
type Pen=CanvasRenderingContext2D
const fade=(t:number,a:number,b:number,c:number,d:number)=>ease(a,b,t)*(1-ease(c,d,t))
const arc=(t:number)=>Math.sin(Math.PI*t)

// The sleeve covers the actual destination print. Only the light, paper edge
// and wake are painted on a separate surface, in the same projected coordinates.
export function createDraw(hand:HTMLElement,deck:HTMLElement,previous:HandLayout,count:number,style:Style,me:boolean){
 const origin=deck.getBoundingClientRect(),unit=origin.width
 const expanded=me&&!!hand.closest('.hand-open')
 const marketBottom=expanded?document.querySelector('.market-counter')!.getBoundingClientRect().bottom:0
 const canvas=document.createElement('canvas'),ratio=Math.min(2,devicePixelRatio)
 canvas.className='draw-light'
 canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio
 canvas.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:128'
 // Expanded hands are raised above the stage. The sweep belongs to the
 // moving face and must stay above that hand, in screen coordinates.
 if(expanded)canvas.style.zIndex=String(Number(getComputedStyle(hand).zIndex)+1)
 const pen=canvas.getContext('2d')!
 pen.scale(ratio,ratio);document.body.append(canvas)
 const nodes=[...hand.querySelectorAll<HTMLElement>(':scope>.card,:scope>.card--back')]
 const slots=nodes.map((n,i)=>{
  const space=handSlotSpace(n),{w,h,rest}=space
  const old=previous.get(n.dataset.uid||'#'+i)
  const from=old?old.matrix.scale(old.width/w,old.height/h):rest
  const end=rest.transformPoint(new DOMPoint(w/2,h/2))
  const saved=n.style.cssText,index=i-(nodes.length-count),incoming=index>=0
  const back=document.createElement('div')
  let polish:ReturnType<typeof decorateDrawBack>|undefined
  if(incoming&&me){
   back.style.cssText='position:absolute;inset:0;z-index:1000;pointer-events:none;border-radius:3.2% / 2.05%;background:url("'+deck.dataset.sleeve+'") center / 100% 100%;'
   polish=decorateDrawBack(back,deck.dataset.sleeve!)
   n.append(back)
  }
  n.dataset.manaDraw='true';n.style.transition='none';n.style.pointerEvents='none'
  const layers=[...n.children].filter(e=>e!==back).map(e=>({el:e as HTMLElement,visibility:(e as HTMLElement).style.visibility}))
  // In the expanded fan the rightmost card slides under its left neighbour.
  // Preserve that order throughout the approach to avoid a last-frame pop.
  if(incoming&&!expanded)n.style.zIndex=String(50+index)
  const pose=(t:number)=>{
   const high=style===3,scan=style===2
   const u=ease(.03,1,t)
   const turn=(!me||scan)?1:ease(high?.28:.10,high?.63:.49,t)
   const takeoff=fade(t,0,.19,.32,.64)
   const lift=arc(ease(.01,.98,t))
   const swing=high?ease(.04,.84,t):scan?.58*ease(.02,.55,t)+.42*ease(.61,.99,t):u
   const x=mix(origin.x+unit/2,end.x,swing)-unit*takeoff*(high?.44:scan?.24:.32)
   let y=mix(origin.y+origin.height/2,end.y,u)+(me?-1:1)*unit*(high?.36:scan?.36:.18)*lift
   const emphasis=expanded?(high?.21:scan?.25:.12):(high?.44:scan?.49:.20)
   const s=1+emphasis*lift
   const width=mix(unit,w*Math.hypot(rest.a,rest.b),u)*s
   const height=mix(origin.height,h*Math.hypot(rest.c,rest.d),u)*s
   const bank=Math.atan2(rest.b,rest.a)*u+(me?1:-1)*(high?(-.48*arc(swing)+.26*arc(u*u)):scan?-.085*lift:.16*lift)
   const pitch=(high?-.18:.11)*lift,cos=Math.cos(bank),sin=Math.sin(bank)
   const a=-Math.cos(Math.PI*turn)*width/w,b=-Math.sin(pitch)*Math.sin(Math.PI*turn)*width/w
   const d=Math.cos(pitch)*height/h
   const vertical=sin*a+cos*b,down=cos*d
   if(expanded){
    // The open card can be taller than the pile. Measure both tilted corners
    // before lifting it so neither the market nor the viewport clips the print.
    const half=(Math.abs(vertical)*w+Math.abs(down)*h)/2
    const margin=unit*.06
    const bounded=Math.max(marketBottom+half+margin,Math.min(innerHeight-half-margin,y))
    y=mix(y,bounded,fade(t,0,.14,.83,1))
   }
   const m=new DOMMatrix([cos*a-sin*b,vertical,-sin*d,down,x,y]).translate(-w/2,-h/2)
   return {m,turn,width,lift,bank,x,y}
  }
  function render(t:number,opening:number){
   if(!incoming){
    const lerp=(key:'a'|'b'|'c'|'d'|'e'|'f')=>mix(from[key],rest[key],opening)
    n.style.transform=space.transform(new DOMMatrix([lerp('a'),lerp('b'),lerp('c'),lerp('d'),lerp('e'),lerp('f')]))
    return
   }
   n.style.visibility=t<0?'hidden':'visible'
   if(t<0){back.style.visibility='hidden';return}
   const {m,turn,width,lift,bank}=pose(Math.min(1,t))
   n.style.setProperty('transform',space.transform(m),'important')
   const face=style===2||turn>=.5
   for(const {el,visibility} of layers)el.style.visibility=face&&!el.classList.contains('hand-condition-effect')?visibility:'hidden'
   const sweep=ease(.24,.67,t)*1.54-.27
   back.style.visibility=style===2?(sweep<1.21?'visible':'hidden'):face?'hidden':'visible'
   back.style.transform=style===2?'none':'scaleX(-1)'
   if(style===2)back.style.clipPath='polygon('+(sweep+.21)*100+'% 0,100% 0,100% 100%,'+(sweep-.21)*100+'% 100%)'
   polish?.(t*durations[style],bank*180/Math.PI)
   if(t>=1)return
   const edge=width*DRAW_THICKNESS_RATIO*Math.sin(Math.PI*turn)
   const alpha=fade(t,0,.16,.78,1)
   if(style===3){
    // Thin, twisted streamers finish at the two corners. As the foil turns
    // over, both ends cross its spine, then contract into the hand.
    pen.save()
    if(expanded&&count>1){
     // Clip each wake to the exposed board between the other moving prints.
     for(const other of slots){
      if(other.index<0||other.index===index)continue
      const phase=t+(index-other.index)*gap/durations[style]
      if(phase<0)continue
      const cut=new Path2D()
      cut.rect(0,0,innerWidth,innerHeight)
      cut.addPath(other.outline,other.pose(Math.min(phase,1)).m)
      pen.clip(cut,'evenodd')
     }
    }
    for(const dir of [-1,1]){
     pen.save()
     const band=new Path2D(),vein=new Path2D()
     const pts=Array.from({length:31},(_,j)=>{
      const f=j/30,at=Math.max(0,t-(1-f)*.29*alpha)
      const r=pose(at)
      // The free tail unwinds from the turning spine. Keep its older
      // samples on the banked path even while the paper is edge-on.
      const tip=r.m.transformPoint(new DOMPoint(w*.5,h*(.5+dir*.414)))
      const edgeX=mix(r.width,Math.abs(Math.cos(r.turn*Math.PI))*r.width,ease(.68,1,f))*.45
      tip.x+=edgeX*Math.cos(r.bank);tip.y+=edgeX*Math.sin(r.bank)
      const y=tip.y+dir*unit*.105*arc(f)*Math.sin(at*12+dir)*alpha
      return {x:tip.x,y,off:dir*unit*.10*arc(f)*alpha}
     })
     for(const a of pts){band.lineTo(a.x,a.y);vein.lineTo(a.x,a.y)}
     for(const a of pts.reverse())band.lineTo(a.x+Math.abs(a.off)*.45,a.y+a.off)
     const g=pen.createLinearGradient(pts[30].x,pts[30].y,pts[0].x,pts[0].y)
     g.addColorStop(0,'#3997ff00');g.addColorStop(.45,'#1762b2b0');g.addColorStop(.84,'#67e6f9');g.addColorStop(1,'#f5ffff')
     pen.fillStyle=g;pen.globalAlpha=alpha;pen.fill(band)
     pen.strokeStyle='#68ccff';pen.lineWidth=unit*.023;pen.stroke(vein)
     pen.strokeStyle='#efffff';pen.lineWidth=unit*.009;pen.stroke(vein);pen.restore()
    }
    pen.restore()
   }
   if(edge>.02){
    const pt=m.transformPoint(new DOMPoint(turn<.5?0:w,0))
    pen.save();pen.translate(pt.x,pt.y);pen.rotate(bank)
    const steel=pen.createLinearGradient(0,0,edge,0)
    steel.addColorStop(0,'#d8eeff');steel.addColorStop(.42,'#faffff');steel.addColorStop(1,'#366193')
    pen.fillStyle=steel;pen.fillRect(-.4,h*.025*Math.hypot(m.c,m.d),edge+.4,h*.95*Math.hypot(m.c,m.d));pen.restore()
   }
   if(Math.abs(m.a*m.d-m.b*m.c)<.00001)return
   pen.save();pen.transform(m.a,m.b,m.c,m.d,m.e,m.f)
   const inset=me&&!face?w*.037:0
   pen.beginPath();pen.roundRect(inset,inset,w-2*inset,h-2*inset,w*.032)
   pen.shadowColor='rgba(4,30,69,'+(.42*lift)+')';pen.shadowBlur=lift*unit*.19
   pen.shadowOffsetY=lift*unit*.12;pen.strokeStyle='rgba(15,55,93,'+(.38*alpha)+')';pen.lineWidth=w*.018;pen.stroke()
   pen.shadowColor='transparent';pen.clip()
   const x=style===2?sweep:style===1?ease(.28,.79,t)*1.75-.4:ease(.39,.87,t)*1.85-.4
   glint(pen,w,h,x,style,alpha)
   pen.restore()
  }
  const outline=new Path2D()
  outline.roundRect(0,0,w,h,w*.032)
  return {render,pose,outline,index,clear(){
   back.remove();delete n.dataset.manaDraw
   for(const {el,visibility} of layers)el.style.visibility=visibility
   n.style.cssText=saved
  }}
 })
 const gap=durations[style]*.215
 return {duration:durations[style]+gap*(count-1),render(ms:number){
  pen.clearRect(0,0,innerWidth,innerHeight)
  slots.forEach((s,i)=>s.render((ms-Math.max(0,i-slots.length+count)*gap)/durations[style],ease(.08,.85,ms/durations[style])))
 },dispose(){for(const s of slots)s.clear();canvas.remove()}}
}

function glint(ctx:Pen,w:number,h:number,x:number,style:Style,strength:number){
 const scan=style===2,tilt=.42*w/h,span=scan?.31:.24
 ctx.globalAlpha=strength
 ctx.save();ctx.translate((x+.21)*w,0);ctx.transform(1,0,-tilt,1,0,0)
 const g=ctx.createLinearGradient(-span*w,0,span*w,0)
 g.addColorStop(0,'#58d6ff00');g.addColorStop(.31,scan?'#008fea55':'#d9f5ff16')
 g.addColorStop(.49,scan?'#70faffcd':'#f3ffff59');g.addColorStop(.51,scan?'#fbffff':'#deffff65')
 g.addColorStop(.58,scan?'#16befeab':'#8dcfff28');g.addColorStop(1,'#4486e000')
 ctx.fillStyle=g;ctx.fillRect(-span*w,0,2*span*w,h)
 if(scan){
  ctx.fillStyle='#dcffff';ctx.fillRect(-.005*w,0,w*.012,h)
  for(let j=0;j<9;j++){
   ctx.fillStyle=j%2?'#e5ffffba':'#71d8ff92'
   ctx.beginPath();ctx.moveTo(0,j*h/9);ctx.lineTo((j%2?-1:1)*w*(.05+.06*Math.sin(j*3.7)**2),(j+.3)*h/9)
   ctx.lineTo(0,(j+1)*h/9);ctx.fill()
  }
 }
 ctx.restore()
 if(x>-.29&&x<1.29){
  const edge=ctx.createLinearGradient(0,0,w,h)
  edge.addColorStop(0,'#fbffff');edge.addColorStop(.55,'#66ceff');edge.addColorStop(1,'#efffff')
  ctx.strokeStyle=edge;ctx.lineWidth=w*.017;ctx.stroke()
 }
}
