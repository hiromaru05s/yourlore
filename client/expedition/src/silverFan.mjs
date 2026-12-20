import {sound} from './sound.mjs';

// 銀扇. One 400 ms clock drives the portrait, silver trails and live reward buttons.
const {PI,sin}=Math,clamp=x=>Math.max(0,Math.min(1,x));
const step=(a,b,t)=>clamp((t-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*(3-2*x),smooth=(a,b,t)=>ease(step(a,b,t));
const out=x=>1-(1-clamp(x))**3;
const noise=n=>{const f=sin(7.13*n+89.1)*9932.72;return f-Math.floor(f)};
function sheet(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;c.setAttribute('aria-hidden','true');return c;
}
function form(c,vertices,fill){
 c.beginPath();vertices.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();
}
function glow(c,x,y,w,h,color){
 if(w<.2||h<.2)return;
 c.save();c.translate(x,y);c.scale(w,h);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function glint(c,x,y,r,color){
 if(r<.3)return;
 glow(c,x,y,1.45*r,.75*r,color+'ad');
 c.save();c.translate(x,y);c.rotate(-.17);
 form(c,[[-r,0],[-.11*r,-.08*r],[0,-.68*r],[.075*r,-.08*r],[r,0],[.075*r,.05*r],[0,r*.68],[-.11*r,.08*r]],'#fffff4');
 c.restore();
}
function rect(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}}

// Build the reflective plate without delaying the deal for a texture download.
// Measure the untransformed art now, before the card starts to move.
function print(card){
 const a=card.querySelector('.card-art img'),f=card.querySelector('.card-frame');
 const frame=new Image();
 frame.src=getComputedStyle(f).backgroundImage.split('"')[1];
 const p=card.getBoundingClientRect(),ar=a.getBoundingClientRect();
 const [ox,oy]=getComputedStyle(a).objectPosition.split(' ').map(v=>parseFloat(v)/100);
 const w=320,h=500,ink=sheet(w,h),c=ink.getContext('2d');
 ink.className='fan-foil';
 card.append(ink);
 let plate;
 Promise.all([a.decode(),frame.decode()]).then(()=>{
   if(!ink.isConnected)return;
   const source=sheet(w,h),g=source.getContext('2d');
   const x=(ar.left-p.left)*w/p.width,y=(ar.top-p.top)*h/p.height;
   const aw=ar.width*w/p.width,ah=ar.height*h/p.height;
   const scale=Math.max(aw/a.naturalWidth,ah/a.naturalHeight),iw=a.naturalWidth*scale,ih=a.naturalHeight*scale;
   g.save();g.beginPath();g.rect(x,y,aw,ah);g.clip();
   g.drawImage(a,x+(aw-iw)*ox,y+(ah-ih)*oy,iw,ih);g.restore();g.drawImage(frame,0,0,w,h);
   const data=g.getImageData(0,0,w,h),pels=data.data,L=new Float32Array(w*h);
   for(let i=0;i<L.length;i++)L[i]=pels[i*4]*.3+pels[i*4+1]*.6+pels[i*4+2]*.1;
   for(let i=w+1;i<L.length-w-1;i++){
     const d=Math.abs(L[i+1]-L[i-1])+Math.abs(L[i+w]-L[i-w]);
     pels[i*4+3]*=(.046+Math.max(0,d-12)/62);
     pels[i*4]=pels[i*4+1]=pels[i*4+2]=255;
   }
   g.putImageData(data,0,0);
   plate=source;
 }).catch(()=>{}); // The printed card and its trail work without the optional foil.
 return (u,light)=>{
   if(!plate)return;
   c.clearRect(0,0,w,h);
   if(light<=0)return;
   const metal='#85dfff';
   c.save();c.globalAlpha=light;c.drawImage(plate,0,0);c.globalCompositeOperation='source-in';
   const px=mix(-w*.6,w*1.22,u);
   const grad=c.createLinearGradient(px,0,px+w*.54,h*.12);
   for(const [s,col] of [[0,metal+'5c'],[.2,metal],[.38,'#fffef4'],[.48,'#fffee6'],[.68,metal],[1,metal+'4a']])grad.addColorStop(s,col);
   c.fillStyle=grad;c.fillRect(0,0,w,h);c.restore();
 };
}

export async function playSilverFan(app,board,muted){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const enemy=board?.contentDocument?.querySelector('#portraitOpp .pt-ring');
 const faces=[...app.querySelectorAll('.reward-cards .card')];
 if(document.hidden)return;
 if(reduced.matches||!enemy||faces.length!==3){sound('victory',muted);return}
 const W=innerWidth,H=innerHeight,dpr=Math.min(devicePixelRatio,1.6);
 const src=rect(enemy),S=rect(faces[1]).w/164;
 const layers=['fan-trails','fan-glints'].map(name=>{
   const canvas=sheet(W*dpr,H*dpr);
   canvas.className=name;
   const c=canvas.getContext('2d');
   c.setTransform(dpr,0,0,dpr,0,0);
   return c;
 });
 const [under,over]=layers;
 const extras=[...app.querySelectorAll('header,.reward>:not(.reward-cards),.reward-cards p,.card-caption')];
 const color='#8ee8ff';
 try{
   document.body.classList.add('silver-fan');
   app.inert=board.inert=true;
   for(const c of layers)document.body.append(c.canvas);
   const cards=faces.map(el=>({el,dest:rect(el),foil:print(el)}));
   const start=performance.now();
   sound('deal',muted);
   let hit=false;
   draw(0);
   while(board.isConnected&&!document.hidden&&!reduced.matches){
     const now=await new Promise(resolve=>requestAnimationFrame(resolve));
     if(innerWidth!==W||innerHeight!==H||!app.contains(faces[0]))break;
     const t=clamp((now-start)/400);
     if(t>=1)break;
     if(!hit&&t>=.38){hit=true;sound('fan',muted)}
     draw(t);
   }
   function draw(t){
     const fade=smooth(.02,.62,t);
     board.style.opacity=1-fade;
     board.style.transform='scale('+(1-fade*.055)+')';
     for(const c of layers)c.clearRect(0,0,W,H);
     for(const el of extras){
       const title=el.matches('header,.eyebrow,h1,.gate-banner');
       const u=title?smooth(.46,.78,t):smooth(.63,.94,t);
       el.style.opacity=u;
       el.style.translate='0 '+(title?-8:9)*(1-u)+'px';
     }
     const k=sin(PI*step(0,.46,t));
     glint(over,src.x,src.y+(H/2-src.y)*fade*.055,src.w*k*.68,color);
     cards.forEach(({el,dest:d,foil},i)=>{
       const j=i-1;
       const p=step(.055+.038*Math.abs(j),.83+.04*Math.abs(j),t);
       const arc=q=>{
         const dx=d.x-src.x;
         return [src.x+dx*(q+.21*sin(PI*q)),mix(src.y,d.y,q)+(.21-.24*Math.abs(j))*d.h*sin(PI*q)];
       };
       const v=1-(1-p)**2.04,[x,y]=arc(v);
       const z=.09+out(p*.96)*.91+.105*sin(PI*p);
       const rot=j*(23*sin(PI*v)+7*(1-v));
       el.style.transform='translate('+(x-d.x)+'px,'+(y-d.y)+'px) perspective('+(850*S)+'px) rotate('+rot+'deg) rotateX('+(-32*(1-v))+'deg) scale('+z+')';
       el.style.opacity=smooth(0,.13,p);
       const shine=sin(PI*p);
       el.style.filter='drop-shadow(0 '+(2+9*shine)*S+'px '+(3+7*shine)*S+'px #010617a6) drop-shadow(0 0 '+(12*S*shine)+'px #55ceff'+(shine>.08?'a0':'00')+')';
       fan(arc,v,j,shine);
       foil(p,Math.min(1,shine*1.7));
       glint(over,x+j*d.w*z*.35,y-d.h*z*.34,shine*S*32,color);

       const contact=step(.68,.99,t);
       if(contact>0&&contact<1){
         const s=sin(PI*contact),h=d.y+d.h*.48;
         glow(under,d.x,h,d.w*.83*s,S*23*s,color+'b9');
         glint(over,d.x+(contact-.5)*d.w*.81,h,22*S*s,color);
       }
     });
   }
 }finally{
   for(const c of layers)c.canvas.remove();
   for(const el of faces){
     el.querySelector('.fan-foil')?.remove();
     el.style.transform=el.style.opacity=el.style.filter='';
   }
   for(const el of extras)el.style.opacity=el.style.translate='';
   board.style.opacity=board.style.transform='';
   document.body.classList.remove('silver-fan');
   app.inert=false;
 }
 // Tapered two-tone strips. Both ends follow the trajectory of the card.
 function fan(arc,v,j,k){
   if(k<.01)return;
   const a=v*smooth(.57,1,v)*.88;
   const edge=(side,width,bias)=>Array.from({length:32},(_,n)=>{
     const u=n/31,r=mix(a,v,u),[x,y]=arc(r),[xx,yy]=arc(r+.001);
     const d=Math.max(.001,Math.hypot(xx-x,yy-y));
     const w=(bias+side*width*(.11+.99*u))*S*k*(.42+sin(PI*u));
     return [x+(yy-y)*w/d,y-(xx-x)*w/d];
   });
   for(const [width,bias,col] of [[22,0,'#143a75cc'],[17,0,'#259ada'],[10,0,'#9bedff'],[4,-3,'#fff'],[2,26,'#c8f6ff'],[.8,-32,'#67deff'],[1,-19,'#fff']]){
     form(under,[...edge(1,width,bias),...edge(-1,width,bias).reverse()],col);
   }
   for(let n=0;n<13;n++){
     const q=noise(4*n+10+j),[x,y]=arc(mix(a,v,q));
     const sign=n%2?1:-1,b=(25+noise(n+2)*46)*S*k*sign,r=(2+noise(n+4)*7)*S*k;
     form(under,[[x+b,y],[x+b+r,y+r],[x+b+r*j*2,y+3*r]],n%2?'#a0f1ff':'#f3fdff');
   }
 }
}
