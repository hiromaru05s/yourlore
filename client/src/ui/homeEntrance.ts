import {entranceEase as ease, entranceOut as out} from './homeEntranceMotion';
import '../styles/homeEntrance.css';

export const homeEntranceChrome='.lounge-home';
export const inkDuration=1380;
const {sin,cos,PI,hypot,min,max}=Math;
const clamp=(x:number)=>max(0,min(1,x));
const norm=(a:number,b:number,x:number)=>clamp((x-a)/(b-a));
const scale=(s:number)=>'scale('+s+')';
const opacity=(node:HTMLElement,x:number)=>node.style.opacity=String(clamp(x));
const ivory='#fffeef',ice='#abeaff',ink='#123871';
type Point=[number,number];
const pts=(n:number,fn:(progress:number)=>Point)=>Array.from({length:n},(_,i)=>fn(i/(n-1)));
const poly=(points:Point[])=>'M'+points.map(([x,y])=>x.toFixed(2)+' '+y.toFixed(2)).join('L')+'Z';

/** Approved 05 銀青の流墨. Both lips of the opening and every foil stroke
 * sample the same contour in viewport pixels, even across a resize. */
function inkPainter(ctx:CanvasRenderingContext2D,sheet:HTMLElement,doc:Document){
  const surface=ctx.canvas;
  const dial=sheet.querySelector<HTMLElement>('.loading-dial')!;
  const axis=dial.querySelector('svg')!;
  const info=sheet.querySelector<HTMLElement>('.loading-info')!;
  const selection=doc.querySelector<HTMLElement>('#selection')!;
  const stamp=selection.querySelector<HTMLElement>('.stamp')!;
  const titles=selection.querySelectorAll<HTMLElement>('.ribbon');
  const scenes=selection.querySelectorAll<HTMLElement>('.scenery');
  const hud=[doc.querySelector<HTMLElement>('header')!, ...document.querySelectorAll<HTMLElement>('.home-shortcuts button'),
    ...doc.querySelectorAll<HTMLElement>('#friends > *')];
  const restore=[sheet,dial,axis,info,stamp,...titles,...scenes,...hud].map(el=>{
    const {transform,opacity,translate,clipPath}=el.style;
    return ()=>Object.assign(el.style,{transform,opacity,translate,clipPath});
  });
  let w=0,h=0,x=0,y=0,D=0,R=0,U=0,portrait=false,outer='';
  function resize(){
    w=innerWidth;h=innerHeight;x=w*.5;y=h*.43;D=dial.offsetWidth;R=hypot(w,h);U=min(w,h)/720;
    const px=min(2,window.devicePixelRatio||1,1920/w);
    surface.width=w*px;surface.height=h*px;ctx.setTransform(px,0,0,px,0,0);
    portrait=selection.clientWidth/h<=.95;
    outer='M-2 -2H'+(w+2)+'V'+(h+2)+'H-2Z';
  }
  function line(points:Point[],color:string,width:number,alpha=1,fill=false){
    if(alpha<=0||width<=0)return
    ctx.globalAlpha=clamp(alpha);ctx.beginPath()
    for(const [x,y] of points)ctx.lineTo(x,y)
    if(fill){ctx.fillStyle=color;ctx.fill()}
    else {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  }
  function flash(a:number,b:number,r:number,c:string,f:number){
    if(r<=0||f<=0)return
    ctx.save();ctx.translate(a,b);ctx.globalAlpha=clamp(f)
    const g=ctx.createRadialGradient(0,0,0,0,0,r)
    g.addColorStop(0,'#ffffff');g.addColorStop(.22,c+'bf');g.addColorStop(1,c+'00')
    ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2)
    ctx.scale(r,r);ctx.fillStyle='#fff';ctx.beginPath()
    for(let i=0;i<4;i++){ctx.lineTo(1.23,0);ctx.quadraticCurveTo(.048,.048,0,1.23);ctx.rotate(PI/2)}
    ctx.fill();ctx.restore()
  }
  function reveal(holes:Point[][]){sheet.style.clipPath=holes.length?'path(evenodd,"'+outer+holes.map(poly).join('')+'")':'none'}
  function foil(points:Point[],a:number,tint=ice){
    line(points,ink,13*U,a*.58)
    line(points,tint,7*U,a*.86)
    line(points,ivory,2.2*U,a)
  }
  function stream(t:number){
    // The constellation is written away by a single tapered stroke.
    const p=ease(.04,.74,t),q=ease(.025,.31,t),l=R*1.05
    const theta=portrait?-1.07:-.36
    const A=cos(theta),B=sin(theta)
    const span=R*.94*ease(.21,.79,t)
    const at=(s:number,d:number):Point=>[x+A*s-B*d,y+B*s+A*d]
    const edge=(v:number,sign:number,layer=0)=>{
      const s=(2*v-1)*l
      const z=clamp((q-v)*6)
      const contour=sin(v*20+5*t)*.068+sin(v*39-3*t)*.031+sin(v*97+11*t)*.012+sin(v*241-12*t)*.006
      const d=span*(1.24-v*.57+sign*.29*contour+contour)+D*.12*sin(PI*p)*sin(v*18+5*t)
      return at(s,sign*z*max(0,d+U*layer))
    }
    const side=(sign:number,n:number)=>pts(225,f=>edge(f,sign,n*(.81+.38*sin(f*36+sign*2+p*5)+.16*cos(f*55+p*8))))
    dial.style.transform=scale(1+.088*sin(PI*norm(0,.28,t)))
    axis.style.transform='rotate('+(-23*p)+'deg)'
    const burst=ease(.08,.23,t)*(1-ease(.58,.82,t))
    if(burst>0){
      const upper=side(1,0),lower=side(-1,0)
      const aperture=[...upper,...[...lower].reverse()]
      reveal([aperture])
      for(const s of [-1,1]){
        const shade=(n:number,m:number,color:string,opacity:number)=>line([...side(s,n),...side(s,m).reverse()],color,1,burst*opacity,true)
        shade(-4,33,ink,.94);shade(6,21,'#3e91d9',1);shade(24,27,ice,1)
        foil(s===1?upper:lower,burst)
        for(let i=0;i<23;i++){
          const v=(i*.14357+.27*t)%1,len=.018+(i%6)*.018
          const lift=24+((i*83)%140)*sin(p*PI)
          const top=pts(16,f=>edge(v+f*len,s,lift+sin(f*PI)*(5+i%7)-f*32))
          const bottom=pts(16,f=>edge(v+f*len,s,lift-f*32))
          line([...top,...bottom.reverse()],[ice,ink,'#4f94cb',ivory][i%4],1,burst,true)
          if(i%3===0)flash(...top[10],11*U,ice,burst)
        }
      }
      flash(...at((2*q-1)*l,0),54*U,ice,burst)
    }
    if(t>=.8)opacity(sheet,0)
    opacity(stamp,ease(.49,.72,t))
  }
  function draw(t:number){
    if(w!==innerWidth||h!==innerHeight)resize();
    ctx.clearRect(0,0,w,h);
    opacity(info,1-ease(.01,.18,t));
    info.style.translate='0 '+(ease(0,.18,t)*.03*h)+'px';
    titles.forEach((el,i)=>{
      const step=out(.5+i*.047,.9+i*.047,t);
      el.style.transform='translate3d(0,'+(1-step)*h*.082+'px,0)';
      opacity(el,step);
    });
    scenes.forEach((el,i)=>{
      const step=out(.19+i*.035,.94,t);
      el.style.transform=scale(1+.13*(1-step));
    });
    hud.forEach((el,i)=>{
      const s=i<3?out(.615+i*.033,.96,t):out(.44+min(i-3,4)*.035,.94,t);
      el.style.translate=(i===0?0:i<3?-80*(1-s):46*(1-s))+'px '+(i===0?-70*(1-s):0)+'px';
      opacity(el,s);
    });
    stream(t);
  }
  return {draw,reset(){restore.forEach(fn=>fn());}};
}

export function playHomeEntrance(root:HTMLElement,cover:HTMLElement,signal:AbortSignal,doc?:Document|null):Promise<void>{
  if(signal.aborted||!root.querySelector(homeEntranceChrome)||!doc?.body.classList.contains('dual-scene')
    ||doc.body.classList.contains('calm')||!doc.querySelector('#selection .stamp')||!doc.querySelector('header')
    ||!cover.querySelector('.loading-dial svg')||!cover.querySelector('.loading-info'))return Promise.resolve();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches||!window.CSS?.supports('clip-path','path(evenodd,"M0 0H1V1Z")'))return Promise.resolve();
  const stage=document.createElement('canvas');
  stage.className='home-entrance-stage';stage.dataset.variant='silver-ink';stage.setAttribute('aria-hidden','true');
  const ctx=stage.getContext('2d');
  if(!ctx)return Promise.resolve();
  const paint=inkPainter(ctx,cover,doc);
  return new Promise(resolve=>{
    let frame=0,finished=false,elapsed=0,last=performance.now();
    const visibility=()=>{last=performance.now();};
    const finish=()=>{
      if(finished)return;
      finished=true;
      cancelAnimationFrame(frame);
      window.removeEventListener('pagehide',finish);
      document.removeEventListener('visibilitychange',visibility);
      motion.removeEventListener('change',finish);
      signal.removeEventListener('abort',finish);
      paint.reset();
      stage.remove();stage.width=stage.height=0;
      resolve();
    };
    const tick=(now:number)=>{
      if(finished)return;
      if(!document.hidden)elapsed+=Math.max(0,now-last);
      last=now;
      if(elapsed>=inkDuration||!cover.isConnected){finish();return;}
      try{
        paint.draw(elapsed/inkDuration);
        frame=requestAnimationFrame(tick);
      }catch(error){
        console.warn('Unable to render the entrance',error);
        finish();
      }
    };
    document.body.append(stage);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',finish,{once:true});
    motion.addEventListener('change',finish);
    signal.addEventListener('abort',finish,{once:true});
    tick(last);
  });
}
