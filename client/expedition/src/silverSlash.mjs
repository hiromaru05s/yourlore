import {sound} from './sound.mjs';

// The road, its print, the transition front and the actual combat iframe are
// sampled from one normalized clock. No screenshots are used as surfaces.
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;
const step=(a,b,t)=>clamp((t-a)/(b-a));
const smooth=(a,b,t)=>{const p=step(a,b,t);return p*p*(3-2*p)};
const out=x=>1-(1-clamp(x))**3;
const {sin,cos,PI}=Math;
const frac=x=>x-Math.floor(x),rand=i=>frac(sin(i*41.31+123.7)*6235.341);
const points=vs=>'polygon('+vs.map(([x,y])=>x.toFixed(2)+'px '+y.toFixed(2)+'px').join(',')+')';
function path(c,vs,fill,line,width=1){
 c.beginPath();vs.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
}
function flare(c,x,y,w,h,color){
 if(w<=0||h<=0)return;
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
// Derive a foil plate from this enemy's actual helmet, armour and shield.
// Retain only narrow luminance edges, never a rectangular colour wash.
function engraving(img){
 if(!img?.naturalWidth)return null;
 const plate=document.createElement('canvas'),c=plate.getContext('2d');
 const w=plate.width=480,h=plate.height=Math.round(w*img.naturalHeight/img.naturalWidth);
 c.drawImage(img,0,0,w,h);
 const data=c.getImageData(0,0,w,h),p=data.data;
 const lum=new Float32Array(w*h);
 for(let j=0;j<lum.length;j++)lum[j]=.3*p[4*j]+.6*p[4*j+1]+.1*p[4*j+2];
 for(let j=0;j<lum.length;j++){
   const dx=lum[j+1]-lum[j-1],dy=lum[j+w]-lum[j-w];
   p[j*4]=p[j*4+1]=p[j*4+2]=255;p[j*4+3]=(Math.abs(dx)+Math.abs(dy)-26)*2.5;
 }
 c.putImageData(data,0,0);return plate;
}
function printLayers(face,plate,ink){
 const c=ink.getContext('2d');
 const w=ink.width=460,h=ink.height=Math.round(w*face.offsetHeight/face.offsetWidth);
 return (u,power)=>{
   c.clearRect(0,0,w,h);if(power<=0)return;
   const color='#5bd2ff';
   c.save();c.globalAlpha=power;
   if(plate){
     const scale=Math.max(w/plate.width,h*.86/plate.height),iw=plate.width*scale,ih=plate.height*scale;
     c.drawImage(plate,(w-iw)/2,(h*.86-ih)*.38,iw,ih);
     c.globalCompositeOperation='source-in';
     const y=mix(h*1.35,-h*.42,u),v=c.createLinearGradient(0,y,w*.32,y+.4*h);
     for(const [k,a] of [[0,color+'22'],[.19,color],[.32,'#fffbe5'],[.53,color],[1,color+'38']])v.addColorStop(k,a);
     c.fillStyle=v;c.fillRect(0,0,w,h);
   }
   c.globalCompositeOperation='lighter';
   c.shadowColor=color;c.shadowBlur=17;c.lineWidth=4;c.strokeStyle=color;
   for(const pad of [8,17])c.strokeRect(pad,pad,w-pad*2,h-pad*2);
   c.lineWidth=2;c.strokeStyle='#fffcdf';
   for(let n=0;n<4;n++){
     c.save();c.translate(n%2?w:0,n>1?h:0);c.scale(n%2?-1:1,n>1?-1:1);
     const d=35+u*104;
     path(c,[[d,19],[56,19],[19,56],[19,d]],null,'#fff5bc',3);
     path(c,[[28,39],[36,25],[45,25],[39,34]],'#fff2ce');c.restore();
   }
   c.restore();
 };
}

// 銀閃 (approved variant 01). The only time outside the 460 ms clock is a
// hold before the blade if the saved encounter has not painted yet.
const duration=460;
const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
export async function playSilverSlash(id,board,ready,muted){
 const table=document.querySelector('.road-table');
 const pick=table?.querySelector(`[data-node="${CSS.escape(id)}"]`);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(!pick||reduced.matches||document.hidden||!CSS.supports('clip-path','polygon(0 0,100% 0,0 100%)'))return false;
 const face=pick.querySelector('.path-face');
 const others=[...table.querySelectorAll('.path-slot')].filter(el=>el!==pick);
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
 const ink=document.createElement('canvas');
 if(!c||!ink.getContext('2d'))return false;
 canvas.className='silver-cut';ink.className='silver-foil';
 canvas.setAttribute('aria-hidden','true');ink.setAttribute('aria-hidden','true');
 const W=innerWidth,H=innerHeight,U=Math.min(W/1050,H/675),cx=W/2,cy=H*.515;
 const dpr=Math.min(1.5,devicePixelRatio);
 canvas.width=W*dpr;canvas.height=H*dpr;c.setTransform(dpr,0,0,dpr,0,0);
 const cw=pick.offsetWidth,by=table.getBoundingClientRect().top+pick.offsetTop+pick.offsetHeight/2;
 const from=new DOMMatrixReadOnly(getComputedStyle(pick).transform);
 const angleX=Math.atan2(from.m23,from.m22)*180/PI;
 const burnish=printLayers(face,engraving(face.querySelector('img')),ink);
 let banner,hand;
 try{
   table.classList.add('advancing','silver-slash');
   pick.classList.add('chosen');
   face.append(ink);document.body.append(canvas);
   const start=performance.now();
   let hit=false,foilComplete=false,cutStart;
   // Keep the whole slash even if the frame becomes ready during a long paint.
   const gate=ready.then(()=>{
     cutStart=Math.max(start,performance.now()-.17*duration);
     return true;
   },()=>false);
   while(pick.isConnected&&board.isConnected&&!reduced.matches&&!document.hidden){
     const now=await paint();
     if(!pick.isConnected||!board.isConnected||innerWidth!==W||innerHeight!==H)return false;
     const elapsed=step(0,duration,now-start);
     const lift=out(step(0,.34,elapsed));
     pick.style.transform='translate('+(from.m41*(1-lift))+'px,'+((cy-by)*lift)+'px) rotateX('+
       (angleX*(1-lift))+'deg) scale('+(1+.14*lift)+')';
     const shade=1-.56*smooth(0,.34,elapsed);
     for(const el of others)el.style.filter='brightness('+shade+')';
     if(!foilComplete){
       burnish(step(0,.43,elapsed),smooth(0,.14,elapsed));
       foilComplete=elapsed>=.43;
     }
     if(cutStart===undefined){
       if(elapsed<.34)continue;
       // Hold without burning animation frames or showing an empty iframe.
       if(!await gate)return false;
       continue;
     }
     const t=step(0,duration,performance.now()-cutStart);
     if(!hit&&t>=.28){hit=true;sound('slash',muted)}
     c.clearRect(0,0,W,H);
     slash(t);
     if(t>=.38){
       if(!banner){
         banner=board.contentDocument.getElementById('forecast');
         hand=board.contentDocument.getElementById('hand');
         board.classList.add('silver-reveal');
       }
       const reveal=smooth(.38,.67,t);
       banner.style.clipPath='inset(0 '+(50-50*reveal)+'%)';
       hand.style.translate='0 '+(13-13*reveal)+'px';
     }
     if(t>=1)return true;
   }
   return false;
 }finally{
   canvas.remove();ink.remove();
   board.classList.remove('silver-reveal');board.style.clipPath='';
   if(banner)banner.style.clipPath='';
   if(hand)hand.style.translate='';
   table.classList.remove('advancing','silver-slash');pick.classList.remove('chosen');
   pick.style.transform='';
   for(const el of others)el.style.filter='';
 }
 function slash(t){
   const angle=-Math.atan(H*.67/W),co=cos(angle),si=sin(angle);
   const l=Math.hypot(W,H)*.63;
   const span=(W*Math.abs(si)+H*co)*.53;
   const split=step(.40,.97,t),gap=span*split**1.54;
   const at=(x,y)=>[cx+x*co-y*si,cy+x*si+y*co];
   board.style.clipPath=points([at(-l,-gap),at(l,-gap),at(l,gap),at(-l,gap)]);
   if(t<.17)return;
   c.save();c.translate(cx,cy);c.rotate(angle);
   const swipe=step(.17,.47,t),tip=mix(-l,l*1.1,swipe),tail=mix(-l*1.4,l,step(.35,.68,t));
   const glint=Math.sin(Math.PI*step(.22,.56,t));
   // Two enamel lips peel away with the split. A few side branches shear off.
   for(const sign of [-1,1]){
     c.save();c.scale(1,sign);c.translate(0,gap);
     const x=Math.min(l,tip),s=(1-smooth(.57,.96,t))*U;
     if(s>0){
       const g=c.createLinearGradient(0,-9*s,0,45*s);
       for(const [p,col] of [[0,'#061d4600'],[.12,'#103d83'],[.18,'#b2fcff'],[.21,'#ffffff'],[.26,'#4ec8ff'],[.43,'#135eb7aa'],[1,'#04163000']])g.addColorStop(p,col);
       c.fillStyle=g;c.fillRect(-l,-9*s,l+x,54*s);
       path(c,[[-l,4*s],[x,0],[x,1*s],[-l,8*s]],'#e8ffff');
       for(let k=0;k<14;k++){
         const a=rand(55*k+sign),left=(a*1.8-.9)*l;
         if(left>x)continue;
         const width=(40+rand(k*28)*215)*s, y=(5+rand(k+5)*28)*s;
         path(c,[[left,4*s],[Math.min(x,left+width*.85),y],[Math.min(x,left+width),y*.8]],k%3?'#61c9ffad':'#ffffffbc');
       }
     }
     c.restore();
   }
   if(tip>tail){
     const b=U*(5+glint*18);
     path(c,[[tail,0],[tip-.44*l,-b],[tip,0],[tip-.39*l,b*.45]],'#b6f6ff');
     path(c,[[tail,0],[tip-.5*l,-b*.54],[tip,0],[tip-.4*l,b*.27]],'#ffffff');
     flare(c,tip,0,157*U,42*U,'#d3ffffea');
   }
   if(glint>0){
     flare(c,0,0,cw*.95*glint,cw*.62*glint,'#75caffac');
     const r=cw*.52*glint;
     path(c,[[0,-r],[r*.07,-r*.07],[r*.84,0],[r*.05,r*.05],[0,r*.8],[-r*.05,r*.05],[-r,0],[-r*.06,-r*.06]],'#ecffff');
   }
   for(let n=0;n<46;n++){
     const a=step(.31+rand(n)*.12,.65+rand(n+90)*.32,t);
     if(a<=0||a>=1)continue;
     const sign=n%2?1:-1;
     const x=(rand(n+273)-.44)*cw+sign*(50+rand(n+9)*480)*out(a)*U;
     const y=sign*(12+rand(n+88)*162)*out(a)*U;
     const b=(3+rand(n+17)*19)*(1-a)*U;
     path(c,[[x,y],[x+b*2.4*sign,y+b*.85*sign],[x+b*.76*sign,y+b*.75*sign]],n%3?'#74ceff':'#f5ffff','#114986',.55);
   }
   c.restore();
 }
}
