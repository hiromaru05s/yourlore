import {stopBackdrop,paintStop} from './stopMotion.mjs';
import {walk} from './traveler.mjs';
import {portrait} from './portraits.mjs';
// Authored in reference coordinates. Shapes are drawn at 24 fps; the UI
// uses the display clock so that focus and selection stay responsive.
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,PI}=Math;
const smooth='cubic-bezier(.22,.71,.22,1)';
const quiet=()=>motion.matches||document.hidden;
function brush(c,path,color,width){
  const shape=new Path2D(path);
  if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke(shape);}
  else{c.fillStyle=color;c.fill(shape);}
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill();
}
function flight(c,t,start,end,height){
  for(let i=0;i<3;i++){
    const f=((t+8)%21)/14;
    if(f>1)continue;
    c.save();
    c.translate(start+(end-start)*f-8*i,height-27*f+5*sin(6*f+i)+3*i);
    c.globalAlpha=.86*Math.min(1,f*12,(1-f)*12);
    const y=3.7*sin(t*10+i);
    brush(c,`M-6 ${y} Q-3 ${y-1} 0 1 Q3 ${y-1} 6 ${y} Q2 ${y+1} 0 3 Q-3 ${y+1} -6 ${y}`,'#f8d3b0');
    c.restore();
  }
}
function hall(c,t){
  flight(c,t,727,866,258);
  walk(c,t);
  c.save();c.globalCompositeOperation='screen';
  const light=c.createLinearGradient(752,300,525,488);
  light.addColorStop(0,'#ffc47c00');light.addColorStop(.52,'#f3ac5e');light.addColorStop(1,'#ffc47c00');
  c.globalAlpha=.075+.035*sin(t*1.6);
  brush(c,`M726 143 L790 129 L${475+40*sin(t*.67)} 513 L145 546Z`,light);
  for(let i=0;i<58;i++){
    const d=i*73.5, x=747-(i*113%417)+30*sin(.51*t+d), y=480-(d+t*(4+i%7))%246;
    c.globalAlpha=(.29+.28*sin(t*1.9+d))*Math.max(0,1-Math.abs(y-380)/100);
    oval(c,x,y,.4+i%3*.36,.6+i%3*.25,'#ffcf80');
  }
  c.restore();
}
function road(c,t,img){
  portrait(c,t,img,false);
  for(let i=0;i<9;i++){
    const u=(t*.093+i*.397)%1;
    c.save();c.translate(1050-u*1160,30+i*52+40*sin(u*7+i));c.rotate(i+t*1.8);
    c.scale(.75+.3*cos(i),sin(4*t+i));c.globalAlpha=.72;
    brush(c,'M-8 0 Q0 -7 9 1 Q2 6 -8 0',i%2?'#c58958':'#e9b982');c.restore();
  }
}
function stall(c,t,img){
  // The canvas hem sags between two ties. The shaded underside opens as it lifts.
  const dip=7+4.5*sin(t*1.61)+1.7*cos(2.4*t);
  brush(c,`M573 91 Q615 ${84+dip} 646 72 Q734 ${69+dip} 789 43 L757 41 Q673 60 645 65 L586 83 Z`,'#ae8464');
  brush(c,`M573 91 Q615 ${84+dip} 646 72 Q734 ${69+dip} 789 43`,'#503d32',1.6);
  brush(c,`M581 89 Q615 ${82+dip} 646 70 L619 70 Z`,'#d9ac7d');
  portrait(c,t,img,true);
  // The light cast by the turning coin sweeps over the brass lip.
  c.save();
  c.globalAlpha=.4+.29*sin(t*2.45);
  const x=921+28*sin(1.75*t);
  brush(c,`M${x-13} 362 q12 -2 25 -1 l-5 1 -16 1 Z`,'#ffe3a3');
  c.restore();
}
function lake(c,t){
  flight(c,t,330,828,132);
  // A leaf tips on its stem, then lands and rides the surface current.
  for(let i=0;i<3;i++){
    const phase=(t+i*5)%15, fall=Math.min(1,phase/7), drift=Math.max(0,phase-7);
    const x=213+i*62+108*fall+29*sin(10*fall)+drift*12;
    const y=58+fall*(255+27*i)+4*sin(21*fall)+1.4*sin(3*drift);
    c.save();c.translate(x,y);
    c.globalAlpha=Math.min(1,phase,15-phase)*.84;
    if(drift){
      c.strokeStyle='#ffe7c3';c.lineWidth=.8;
      c.globalAlpha*=Math.max(0,1-drift/2);
      c.beginPath();c.ellipse(0,1,3+drift*17,1+drift*3,0,0,PI*2);c.stroke();
      c.globalAlpha=Math.min(1,15-phase)*.84;
    }
    c.rotate(drift ? .06*sin(3*drift):.75*sin(5*PI*fall));
    c.scale(1,drift ? .48:.52+.39*sin(22*fall));
    brush(c,'M-9 0 Q-6 -6 8 0 Q-2 8 -9 0',i===1?'#ebc594':'#c68457');
    brush(c,'M-8 0 L7 0 Q-3 6 -8 0','#8e523e');
    c.restore();
  }
  // Reflections narrow towards the horizon. Ripples are broken brush marks.
  for(let i=0;i<148;i++){
    const d=(i*127%255)/255,y=280+d*253;
    const x=(i*313%1010)+sin(t*(1.2+d)+i*17)*13;
    if(x<Math.max(90,2*(y-313)))continue;
    const f=.5+.5*cos(i*11+t*(1.6+d));
    c.globalAlpha=(1-d*.65)*f*.54;
    const w=(4+29*d)*f;
    brush(c,`M${x-w} ${y} q${w} ${-1-d} ${w*2} 0 l${-w*1.3} 1Z`,i%4?'#a5cad4':'#ffce8a');
  }
  c.globalAlpha=1;
}
const painters=[null,hall,road,stall,lake];
export function mountScene(host,fresh){
  const id=Number(host.dataset.scene),stop=host.dataset.stop;
  host.classList.toggle('embedded',window.self!==window.top);
  const layer=document.createElement('div');
  layer.className='cel-bg';
  const plate=['','hall-daylight','road','stall-daylight','lake-daylight'][id];
  const art=name=>'/art/expedition/'+name+'.webp';
  if(stop)stopBackdrop(layer,stop);
  const hasPortrait=id===2||id===3;
  const canvas=document.createElement('canvas');
  canvas.width=1672;canvas.height=941;layer.append(canvas);host.prepend(layer);
  const c=canvas.getContext('2d');
  c?.scale(1672/1000,941/562);
  const controller=new AbortController(),opts={signal:controller.signal};
  const img=hasPortrait?new Image():null;
  const bg=new Image();
  let raf,elapsed=0,last,ready=!img;
  function draw(){
    c.clearRect(0,0,1000,562);
    if(stop)paintStop(c,elapsed/1000,stop);
    else painters[id](c,elapsed/1000,img);
  }
  function tick(now){
    const frame=1000/24;
    if(now-last>=frame){
      const stamp=now-(now-last)%frame;
      elapsed+=stamp-last;
      last=stamp;
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);
    if(!ready||!c||document.hidden)return;
    last=performance.now();
    draw();
    if(!motion.matches)raf=requestAnimationFrame(tick);
  }
  // Start with the daylight plate. The original composite is only a fallback
  // for browsers without a canvas or when the two painted layers cannot decode.
  if(!stop)layer.style.backgroundImage='url('+art(!c?id:plate)+')';
  if(img&&c){
    img.src=art(id);
    bg.src=art(plate);
    Promise.all([img.decode(),bg.decode()]).then(()=>{
      if(controller.signal.aborted)return;
      ready=true;
      layer.style.backgroundImage='url('+bg.src+')';
      sync();
    }).catch(()=>{
      if(!controller.signal.aborted)layer.style.backgroundImage='url('+art(id)+')';
    });
  }
  motion.addEventListener('change',sync,opts);
  document.addEventListener('visibilitychange',sync,opts);
  sync();
  if(fresh)host.classList.add('unfold');
  if(id===1)new Image().src=art('traveler-daylight');
  return ()=>{controller.abort();cancelAnimationFrame(raf);};
}

async function play(el,frames,duration,delay=0){
  if(!el||quiet())return;
  await el.animate(frames,{duration,delay,fill:'both',easing:smooth}).finished.catch(()=>{});
}
export async function enterJourney(host,open){
  await play(host,[{opacity:1},{transform:'scale(1.045)',transformOrigin:'82% 55%',opacity:.12}],278);
  open();
}
export function ripple(button){
  if(quiet())return;
  const swell=button.querySelector('.swell');
  swell.animate([{transform:'scale(.32)',opacity:1},{transform:'scale(1.65)',opacity:0}],{duration:640,easing:smooth});
}
export async function settle(type,uid){
  if(quiet())return;
  const root=document.querySelector('main.cel');
  if(!root)return;
  const transaction=type==='BUY', pack=type==='START', gather=type==='GATHER';
  if(type==='REROLL'){
    await Promise.all([...root.querySelectorAll('.goods button')].map((el,i)=>play(el,[{}, {transform:'translateX(-10%)',opacity:0}],140,i*26)));
    return;
  }
  if(!transaction&&!pack&&!gather)return;
  const dest=root.querySelector(transaction?'[data-act=shop-items]':pack?'[data-act=start]':'.capacity');
  const sources=pack?'.folio':gather?'.stones [aria-pressed=true] .stone':'.sample > :first-child';
  if(!dest)return;
  const target=dest.getBoundingClientRect();
  const pieces=[...root.querySelectorAll(sources)];
  if(transaction&&root.querySelector('.sample')?.dataset.uid!==uid)return;
  if(transaction)root.querySelector('.sample')?.classList.add('purchased');
  await Promise.all(pieces.map((piece,i)=>{
    const r=piece.getBoundingClientRect();
    const dx=target.left+target.width/2-r.left-r.width/2,dy=target.top+target.height/2-r.top-r.height/2;
    const pose=(x,y,size,a)=>`translate(${x}px,${y}px) rotate(${a}deg) scale(${size})`;
    piece.style.zIndex=20+i;
    return play(piece,[
      {transform:pose(0,0,1,0),filter:'brightness(1)'},
      {transform:pose(0,-14,1.06,-4),filter:'brightness(1.4)',offset:.23},
      {transform:pose(dx*.64,dy*.55-36,.65,10),offset:.67},
      {transform:pose(dx,dy,.06,0),filter:'brightness(1.9)',opacity:.25}
    ],pack?405:480,i*(pack?22:52));
  }));
  await play(dest,[{color:'#ffdf95',transform:'scale(1.12)'},{transform:'scale(1)'}],114);
}
