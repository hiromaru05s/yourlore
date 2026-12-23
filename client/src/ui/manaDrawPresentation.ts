import {handSlotSpace,type HandLayout} from './handGeometry';
import {drawSmooth as ease} from './drawMotion';
import {FRAME_BACK} from '../shared/cards';
import {decorateDrawBack} from './cosmetics/sleeve';
import {DRAW_THICKNESS_RATIO} from './cardThickness';

import {DRAW_FLIGHT,DRAW_GAP,drawDuration} from './manaDrawTiming';
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const fade=(t:number,a:number,b:number,c:number,d:number)=>ease(a,b,t)*(1-ease(c,d,t));
const affine=(a:DOMMatrix,b:DOMMatrix,t:number)=>new DOMMatrix([mix(a.a,b.a,t),mix(a.b,b.b,t),mix(a.c,b.c,t),mix(a.d,b.d,t),mix(a.e,b.e,t),mix(a.f,b.f,t)]);
type Slot={node:HTMLElement;w:number;h:number;to:DOMMatrix;from:DOMMatrix;index:number;transform:(pose:DOMMatrix)=>string;className:string;style:string|null;layers:Array<{node:HTMLElement;style:string|null;visibility:string}>;back?:HTMLElement;active:boolean;started:boolean;finish?:(time:number,tilt:number)=>void};

/** 01 銀の返し, moving the actual hand owners in their native stacking context.
 * Artwork, frame and badges never change nodes, resolution or coordinate space. */
export class ManaDrawPresentation {
 private slots:Slot[]=[];
 private layer?:HTMLElement;
 private canvas?:HTMLCanvasElement;
 private mounted=false;
 private origin={x:0,y:0,w:1,h:1};
 private opponent=false;
 private count=2;
 private sleeve=FRAME_BACK;
 private onLand:((node:HTMLElement)=>void)|undefined;
 private onStart:(()=>void)|undefined;
 private expanded=false;
 private marketBottom=0;
 private zIndex=128;
 prepare(incoming:HTMLElement[],r:DOMRect,sleeve:string,reveal:boolean,previous:HandLayout=new Map(),onLand?:(node:HTMLElement)=>void,onStart?:()=>void){
  this.dispose();this.count=incoming.length;this.opponent=!reveal;this.sleeve=sleeve;this.onLand=onLand;this.onStart=onStart;
  if(!incoming.length)return;
  this.origin={x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};
  const hand=incoming[0].parentElement!;
  this.expanded=reveal&&!!hand.closest('.hand-open');
  this.marketBottom=this.expanded ? (hand.closest('.game')?.querySelector('.market-counter')?.getBoundingClientRect().bottom??0) : 0;
  this.zIndex=this.expanded?Math.max(128,(Number(getComputedStyle(hand).zIndex)||0)+1):128;
  const cards=[...hand.querySelectorAll<HTMLElement>(':scope > .card,:scope > .card--back')];
  // Read all native poses before mutating any sibling in the fan.
  this.slots=cards.map((node,i)=>{
   const {w,h,rest:to,transform}=handSlotSpace(node);
   const old=previous.get(node.dataset.uid||'#'+i);
   const from=old?old.matrix.scale(old.width/w,old.height/h):to;
   const layers=[...node.children].map(el=>{
    const child=el as HTMLElement;
    return {node:child,style:child.getAttribute('style'),visibility:child.style.visibility};
   });
   return {node,w,h,to,from,index:incoming.indexOf(node),transform,layers,
    className:node.className,style:node.getAttribute('style'),active:false,started:false};
  });
 }
 private mount(){
  const layer=this.layer=document.createElement('div');layer.className='native-draw-layer mana-draw-layer';layer.setAttribute('aria-hidden','true');layer.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:visible';layer.style.zIndex=String(this.zIndex);document.body.append(layer);
  const canvas=this.canvas=document.createElement('canvas'),ratio=Math.min(devicePixelRatio,2);canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio;canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';canvas.getContext('2d')!.setTransform(ratio,0,0,ratio,0,0);layer.append(canvas);
  this.mounted=true;
  for(const s of this.slots){
   const n=s.node;s.active=true;n.dataset.manaDraw='true';n.dataset.incoming=String(s.index>=0);
   n.style.setProperty('transition','none','important');n.style.pointerEvents='none';if(s.index>=0)n.classList.add('native-draw-card');
   if(s.index>=0&&!this.expanded)n.style.zIndex=String(50+s.index);
   if(s.index>=0&&!this.opponent){
    n.classList.remove('is-dim','is-exhausted','is-playable','is-buyable','has-play-condition');
    const back=s.back=document.createElement('div');back.className='draw-stock-back';back.style.cssText=`position:absolute;inset:0;z-index:1000;border-radius:3.2% / 2.05%;background:url("${this.sleeve}") center/100% 100%;transform:scaleX(-1);pointer-events:none`;n.append(back);s.finish=decorateDrawBack(back,this.sleeve);
   }
  }
 }
 // Use the native fan's projected axes and the real pile dimensions. The
 // underside is mirrored once so the sleeve reads correctly during the turn.
 private pose(s:Slot,t:number){
  const {w,h,to}=s,o=this.origin,unit=o.w,sign=this.opponent?-1:1;
  const end=to.transformPoint(new DOMPoint(w/2,h/2));
  const u=ease(.03,1,t),turn=this.opponent?1:ease(.10,.49,t);
  const lift=Math.sin(Math.PI*ease(.01,.98,t));
  const x=mix(o.x,end.x,u)-unit*.32*fade(t,0,.19,.32,.64);
  let y=mix(o.y,end.y,u)-sign*unit*.18*lift;
  const scale=1+(this.expanded ? .12 : .20)*lift;
  const width=mix(unit,w*Math.hypot(to.a,to.b),u)*scale;
  const height=mix(o.h,h*Math.hypot(to.c,to.d),u)*scale;
  const bank=Math.atan2(to.b,to.a)*u+sign*.16*lift;
  const pitch=.11*lift,cos=Math.cos(bank),sin=Math.sin(bank);
  const a=-Math.cos(Math.PI*turn)*width/w,b=-Math.sin(pitch)*Math.sin(Math.PI*turn)*width/w;
  const d=Math.cos(pitch)*height/h,vertical=sin*a+cos*b,down=cos*d;
  if(this.expanded){
   // Both tilted corners must clear the market while the fan is open.
   const half=(Math.abs(vertical)*w+Math.abs(down)*h)/2,margin=unit*.06;
   const bounded=Math.max(this.marketBottom+half+margin,Math.min(innerHeight-half-margin,y));
   y=mix(y,bounded,fade(t,0,.14,.83,1));
  }
  const m=new DOMMatrix([cos*a-sin*b,vertical,-sin*d,down,x,y]).translate(-w/2,-h/2);
  return {m,turn,width,lift,bank};
 }
 // Only thickness and reflected light are painted. The native card supplies
 // the artwork and frame throughout the flight, including the edge-on turn.
 private silver(s:Slot,t:number,pose:ReturnType<ManaDrawPresentation['pose']>,pen:CanvasRenderingContext2D){
  const {w,h}=s,{m,turn,width,lift,bank}=pose,unit=this.origin.w;
  const edge=width*DRAW_THICKNESS_RATIO*Math.sin(Math.PI*turn);
  const alpha=fade(t,0,.16,.78,1);
  if(edge>.02){
   const pt=m.transformPoint(new DOMPoint(turn<.5?0:w,0));
   pen.save();pen.translate(pt.x,pt.y);pen.rotate(bank);
   const steel=pen.createLinearGradient(0,0,edge,0);
   steel.addColorStop(0,'#d8eeff');steel.addColorStop(.42,'#faffff');steel.addColorStop(1,'#366193');
   pen.fillStyle=steel;pen.fillRect(-.4,h*.025*Math.hypot(m.c,m.d),edge+.4,h*.95*Math.hypot(m.c,m.d));pen.restore();
  }
  if(Math.abs(m.a*m.d-m.b*m.c)<.00001)return;
  pen.save();pen.transform(m.a,m.b,m.c,m.d,m.e,m.f);
  const inset=turn<.5?w*.037:0;
  pen.beginPath();pen.roundRect(inset,inset,w-2*inset,h-2*inset,w*.032);
  pen.shadowColor='rgba(4,30,69,'+(.42*lift)+')';pen.shadowBlur=lift*unit*.19;
  pen.shadowOffsetY=lift*unit*.12;pen.strokeStyle='rgba(15,55,93,'+(.38*alpha)+')';pen.lineWidth=w*.018;pen.stroke();
  pen.shadowColor='transparent';pen.clip();
  const x=ease(.28,.79,t)*1.75-.4;
  glint(pen,w,h,x,alpha);
  pen.restore();
 }
 render(time:number){
  if(!this.slots.length)return;
  if(time>=drawDuration(this.count)){this.release(true);return;}
  if(!this.mounted)this.mount();
  const ctx=this.canvas!.getContext('2d')!;
  ctx.clearRect(0,0,innerWidth,innerHeight);
  const opening=ease(.08,.85,time/DRAW_FLIGHT);
  for(const s of this.slots){
   if(!s.active)continue;
   const t=(time-s.index*DRAW_GAP)/DRAW_FLIGHT,n=s.node;
   if(s.index<0){
    if(opening>=1)this.restoreSlot(s);
    else n.style.setProperty('transform',s.transform(affine(s.from,s.to,opening)),'important');
    continue;
   }
   if(t>=1){this.restoreSlot(s,true);continue;}
   n.style.visibility=t<0?'hidden':'visible';
   n.dataset.progress=String(Math.max(0,t));
   if(t<0)continue;
   const pose=this.pose(s,t);
   n.style.setProperty('transform',s.transform(pose.m),'important');
   if(s.back){
    const face=pose.turn>=.5;
    s.back.style.visibility=face?'hidden':'visible';
    for(const layer of s.layers)layer.node.style.visibility=face&&!layer.node.classList.contains('hand-condition-effect')?layer.visibility:'hidden';
   }
   if(t>=.06/1.38&&!s.started){s.started=true;this.onStart?.();}
   s.finish?.(t*DRAW_FLIGHT*1000,pose.bank*180/Math.PI);
   this.silver(s,t,pose,ctx);
  }
 }
 private restoreSlot(s:Slot,landed=false){
  if(!s.active)return;
  s.back?.remove();s.back=undefined;s.finish=undefined;s.node.className=s.className;
  for(const l of s.layers){if(l.style===null)l.node.removeAttribute('style');else l.node.setAttribute('style',l.style);}
  // Disable interpolation while restoring the CSS fan, then restore its transitions.
  if(s.style===null)s.node.removeAttribute('style');else s.node.setAttribute('style',s.style);
  const transition=s.node.style.getPropertyValue('transition'),priority=s.node.style.getPropertyPriority('transition');
  s.node.style.setProperty('transition','none','important');void s.node.offsetWidth;
  if(transition)s.node.style.setProperty('transition',transition,priority);else s.node.style.removeProperty('transition');
  delete s.node.dataset.manaDraw;delete s.node.dataset.incoming;delete s.node.dataset.progress;s.active=false;if(landed&&s.index>=0)this.onLand?.(s.node);
 }
 private release(landed=false){
  if(!this.mounted)return;
  for(const s of this.slots)this.restoreSlot(s,landed);
  this.layer?.remove();this.layer=undefined;this.canvas=undefined;this.mounted=false;
 }
 info(){return {count:this.count,mounted:this.mounted,flight:DRAW_FLIGHT,stagger:DRAW_GAP,arrivals:this.slots.filter(s=>s.index>=0).map(s=>({uid:s.node.dataset.uid??'opponent',progress:Number(s.node.dataset.progress??1)}))};}

 dispose(){this.release();this.slots=[];}
}

function glint(ctx:CanvasRenderingContext2D,w:number,h:number,x:number,strength:number){
 const tilt=.42*w/h,span=.24
 ctx.globalAlpha=strength
 ctx.save();ctx.translate((x+.21)*w,0);ctx.transform(1,0,-tilt,1,0,0)
 const g=ctx.createLinearGradient(-span*w,0,span*w,0)
 g.addColorStop(0,'#58d6ff00');g.addColorStop(.31,'#d9f5ff16')
 g.addColorStop(.49,'#f3ffff59');g.addColorStop(.51,'#deffff65')
 g.addColorStop(.58,'#8dcfff28');g.addColorStop(1,'#4486e000')
 ctx.fillStyle=g;ctx.fillRect(-span*w,0,2*span*w,h)
 ctx.restore()
 if(x>-.29&&x<1.29){
  const edge=ctx.createLinearGradient(0,0,w,h)
  edge.addColorStop(0,'#fbffff');edge.addColorStop(.55,'#66ceff');edge.addColorStop(1,'#efffff')
  ctx.strokeStyle=edge;ctx.lineWidth=w*.017;ctx.stroke()
 }
}
