// A printed relief built from the artwork itself. Keep the original <img>
// for gallery loading, flight clones, reduced motion and canvas fallback.
function buildPrint(img:HTMLImageElement,w:number,h:number,anchor:number) {
 const layer=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')!};
 const base=layer(),front=layer(),silver=layer(),light=layer();
 const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
 const iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
 base.drawImage(img,(w-iw)*.5,(h-ih)*anchor,iw,ih);
 const pixels=base.getImageData(0,0,w,h),foil=silver.createImageData(w,h);
 const rgb=pixels.data,luma=new Float32Array(w*h);
 for(let i=0;i<luma.length;i++)luma[i]=(rgb[i*4]*.25+rgb[i*4+1]*.65+rgb[i*4+2]*.1)/255;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,j=i*4,v=luma[i];
  const ridge=Math.hypot(luma[i+1]-luma[i-1],luma[i+w]-luma[i-w]);
  const focus=Math.min(1,Math.max(0,1.55-5*((x/w-.5)**2+(y/h-.48)**2)));
  const saturation=(Math.max(rgb[j],rgb[j+1],rgb[j+2])-Math.min(rgb[j],rgb[j+1],rgb[j+2]))/255;
  // Darker ink, saturated details and central silhouettes sit above the paper.
  rgb[j+3]=255*focus*Math.min(1,.48+(1-v)*.46+saturation);
  foil.data[j]=130+120*v;foil.data[j+1]=210+40*v;foil.data[j+2]=255;
  foil.data[j+3]=255*Math.min(1,ridge*2.6+v**4*.47+saturation*.22);
 }
 front.putImageData(pixels,0,0);silver.putImageData(foil,0,0);
 return (ctx:CanvasRenderingContext2D,t:number)=>{
  const phase=t*2*Math.PI,dx=Math.sin(phase)*w*.012,dy=Math.cos(phase)*h*.009;
  const lift=(.5-.5*Math.cos(phase))*w*.027;
  ctx.drawImage(base.canvas,-.026*w-dx,-.026*h-dy,1.052*w,1.052*h);
  const x=-.026*w+dx*.35-lift*.5,y=-.026*h-lift*.66;
  const width=1.052*w+lift,height=1.052*h+lift*h/w;
  ctx.drawImage(front.canvas,x,y,width,height);
  // A broad reflection followed by a narrow silver edge. Both are masked
  // by the actual engravings and follow the movement of the foreground.
  const sweep=Math.min(1,t*1.45),u=(sweep*sweep*(3-2*sweep)*2.5-.93)*w;
  const grad=light.createLinearGradient(u,h*.5,u+w*.56,h*.5+h*.16);
  for(const [at,color] of [[0,'#19266500'],[.34,'#6269d9a0'],[.49,'#6ddaffed'],[.54,'#ffffff'],[.6,'#ffe5aece'],[.82,'#9581f858'],[1,'#5445bd00']] as const)grad.addColorStop(at,color);
  light.globalCompositeOperation='copy';light.fillStyle=grad;light.fillRect(0,0,w,h);
  light.globalCompositeOperation='destination-in';light.drawImage(silver.canvas,x,y,width,height);
  ctx.globalCompositeOperation='screen';ctx.drawImage(light.canvas,0,0);ctx.globalCompositeOperation='source-over';
 };
}

export function enableMotionPrint(){
 if(typeof customElements==='undefined'||customElements.get('lore-print'))return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 class MotionPrint extends HTMLElement {
  private watcher?:IntersectionObserver;
  private size?:ResizeObserver;
  private frame=0;
  private visible=false;
  private life?:AbortController;
  connectedCallback(){
   const img=this.parentElement?.querySelector('img');
   if(!img||typeof IntersectionObserver==='undefined')return;
   this.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';
   this.life=new AbortController();
   const signal=this.life.signal;
   const update=()=>{
    this.stop();
    if(!this.visible||document.hidden||reduced.matches||!img.naturalWidth||!img.offsetWidth)return;
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    if(!this.offsetWidth||!this.offsetHeight||!img.offsetHeight)return;
    canvas.style.cssText='position:absolute;left:'+100*img.offsetLeft/this.offsetWidth+'%;top:'+100*img.offsetTop/this.offsetHeight+'%;width:'+100*img.offsetWidth/this.offsetWidth+'%;height:'+100*img.offsetHeight/this.offsetHeight+'%';
    const w=canvas.width=Math.min(640,Math.ceil(img.offsetWidth*devicePixelRatio));
    const h=canvas.height=Math.round(w*img.offsetHeight/img.offsetWidth);
    const anchor=parseFloat(getComputedStyle(img).objectPosition.split(' ')[1])/100;
    let paint;
    try{paint=buildPrint(img,w,h,Number.isFinite(anchor)?anchor:.5)}catch{return}
    this.replaceChildren(canvas);
    const seed=[...this.dataset.print!].reduce((n,c)=>(n*31+c.charCodeAt(0))%101,0)/101;
    let previous=-100;
    const tick=(time:number)=>{
     if(time-previous>1000/30-1){paint(ctx,(time/6300+seed)%1);previous=time}
     this.frame=requestAnimationFrame(tick);
    };
    tick(performance.now());
   };
   this.watcher=new IntersectionObserver(([entry])=>{if(!signal.aborted){this.visible=entry.isIntersecting;update()}});
   this.watcher.observe(this);
   if(typeof ResizeObserver!=='undefined'){
    this.size=new ResizeObserver(()=>{if(!signal.aborted)update()});
    this.size.observe(img);
   }
   img.addEventListener('load',update,{signal});
   reduced.addEventListener('change',update,{signal});
   document.addEventListener('visibilitychange',update,{signal});
  }
  private stop(){cancelAnimationFrame(this.frame);this.replaceChildren()}
  disconnectedCallback(){this.stop();this.visible=false;this.life?.abort();this.watcher?.disconnect();this.size?.disconnect()}
 }
 customElements.define('lore-print',MotionPrint);
}
