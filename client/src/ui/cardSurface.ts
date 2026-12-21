import {cardArtPath} from './silverCard';
import {cloneCardNode} from './cardClone';
import {captureNativePrint,cardPrintWidth} from './cardPrintCapture';
import {rasterMatte} from './spellFrame/matteRaster';
import {frameMaskOffThread} from './spellFrame/rasterClient';
import {refreshSummonAppearance} from './summon/appearance';
/** Rasterize the current card layers for a deformable mesh. Layout and text
 * come from the real DOM card, not a second set of card rules or translations. */
export const CARD_PADDING = .12;
const RESOLUTION = 1536;
const imageCache = new Map<string, Promise<HTMLImageElement>>();
const matteCache = new Map<string, Promise<HTMLCanvasElement>>();

function image(url: string): Promise<HTMLImageElement> {
  let pending = imageCache.get(url);
  if (!pending) {
    pending = new Promise((resolve, reject) => {
      const img = new Image(); img.crossOrigin = 'anonymous';
      const timeout=setTimeout(()=>reject(new Error('Card texture timeout: '+url)),2500);
      img.onload = () => {clearTimeout(timeout);resolve(img);}; img.onerror = () => {clearTimeout(timeout);reject(new Error('Card texture unavailable'));};
      img.src = url;
    });
    imageCache.set(url, pending);
    void pending.catch(() => imageCache.delete(url));
    // Image elements are only a warm cache; the browser retains network caching.
    if (imageCache.size > 64) imageCache.delete(imageCache.keys().next().value!);
  }
  return pending;
}
function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c;
}
function urlOf(el: Element): string | null {
  return /url\(["']?(.*?)["']?\)/.exec(getComputedStyle(el).backgroundImage)?.[1] ?? null;
}
/** Match #celestial-matte (sRGB) used by both the frame and numeric seals. */
async function matte(url: string): Promise<HTMLCanvasElement> {
  let pending = matteCache.get(url);
  if (!pending) {
    pending = image(url).then(async img => {
      const height=RESOLUTION*img.naturalHeight/img.naturalWidth;
      if(url.includes('-print.webp') || url.includes('/art/biblion/silver/')){const c=canvas(RESOLUTION,height);c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);return c;}
      try{
        const bitmap=await frameMaskOffThread(img,undefined,[],{width:RESOLUTION,height});
        const c=canvas(bitmap.width,bitmap.height);
        try{c.getContext('2d')!.drawImage(bitmap,0,0);}finally{bitmap.close();}
        return c;
      }catch{return rasterMatte(img,RESOLUTION,height,()=>document.createElement('canvas'));}
    });
    matteCache.set(url, pending);
    void pending.catch(() => matteCache.delete(url));
  }
  return pending;
}

/** Warm independent layers together before a contact-triggered material needs them. */
export function warmCardSurface(node:HTMLElement):void{
 for(const el of node.querySelectorAll('.card-frame,.seal-face')){const url=urlOf(el);if(url)void matte(url).catch(()=>{});}
 const art=node.querySelector<HTMLImageElement>('.card-art img');if(art)void image(art.src.replace(/\/art\/cards-(sm|xs)\//,'/art/cards/')).catch(()=>{});
 if(node.querySelector('.card-status .ec,.card-status .kw,.badge'))void matte('/art/biblion/modular/plaque-print.webp').catch(()=>{});
}

export interface CardSurface { face: HTMLCanvasElement | null; back: HTMLCanvasElement; }
/** Identity-free sleeve surface shared by draw and library reshuffle meshes. */
function paintSleeve(ctx:CanvasRenderingContext2D,img:HTMLImageElement,pad:number,w:number,h:number){
 // Preserve the sleeve’s own alpha, including its arched crown.
 ctx.drawImage(img,pad,pad,w,h);
}
export async function captureCardBack(sleeve:string,ratio=1/.64):Promise<CardSurface> {
  const w=RESOLUTION,h=w*ratio,pad=w*CARD_PADDING;
  const back=canvas(w+pad*2,h+pad*2);
  paintSleeve(back.getContext('2d')!,await image(sleeve),pad,w,h);
  return {face:null,back};
}
export async function captureCardSurface(node: HTMLElement, sleeve: string, reveal: boolean, includeBack=true, liveSource=node): Promise<CardSurface> {
  const r = node.getBoundingClientRect();
  const ratio = r.height / r.width;
  // Opponent path never reads, copies or requests a face or card identity.
  if (!reveal) return captureCardBack(sleeve,ratio);
  refreshSummonAppearance(node);
  try{
    const face=await captureNativePrint(node,cardPrintWidth(liveSource),CARD_PADDING,liveSource);
    const back=includeBack?(await captureCardBack(sleeve,ratio)).back:canvas(1,1);
    return {face,back};
  }catch(error){console.warn('[card-print] Native capture fallback',error);}
  refreshSummonAppearance(node,2);
  const w = RESOLUTION, h = w * ratio, pad = w * CARD_PADDING;
  const back = canvas(w + pad*2, h + pad*2);
  const backCtx = back.getContext('2d')!;
  const backImage = includeBack?image(sleeve):Promise.resolve(null);
  const face = canvas(w + pad*2, h + pad*2), ctx = face.getContext('2d')!;
  const box = (el: Element) => {
    const b = el.getBoundingClientRect();
    return { x: pad+(b.left-r.left)/r.width*w, y: pad+(b.top-r.top)/r.height*h, w:b.width/r.width*w, h:b.height/r.height*h };
  };
  // The matte is already rasterized. Preserve the remaining native CSS filters
  // at capture density instead of replacing the frame with a flat, bright print.
  const layerScale=(el:Element)=>{let scale=1;for(let n:Element|null=el;n&&n!==node;n=n.parentElement){const value=parseFloat(getComputedStyle(n).scale);if(value>0)scale*=value;}return scale;};
  const filter=(el:Element)=>getComputedStyle(el).filter.replace(/url\([^)]*\)/g,'').replace(/(-?[\d.]+)px/g,(_,n)=>`${Number(n)*layerScale(el)*w/(node.offsetWidth||r.width)}px`).trim()||'none';
  const stateFilter=node.matches('.is-dim,.is-exhausted,[data-summon-rest="blocked"],.field-resting-face')?getComputedStyle(node.querySelector('.card-art')??node).filter:'none';
  const rootFilter=filter(node)==='none'?stateFilter:filter(node);
  const layers: (() => Promise<void>)[] = [];
  const frame = node.querySelector('.card-frame');
  if (!frame || !urlOf(frame)) throw new Error('Missing card frame');
  const frameUrl = urlOf(frame)!;
  // State glows pulse on a shared live clock; baking one phase into a texture
  // leaves a bright frozen halo at the handoff. Capture only the physical frame.
  const restingShadow=node.style.getPropertyValue('--rest-shadow');
  if(node.classList.contains('summon-face'))node.style.setProperty('--rest-shadow','drop-shadow(0 0 0 #0000)');
  const frameFilter=stateFilter!=='none'?filter(frame).replace(/(?:grayscale|brightness|contrast)\([^)]*\)/g,'').trim():filter(frame);
  if(restingShadow)node.style.setProperty('--rest-shadow',restingShadow);
  const frameInk=frameFilter||'none';
  layers.push(async () => {const image=await matte(frameUrl);ctx.save();ctx.filter=frameInk;ctx.drawImage(image,pad,pad,w,h);ctx.restore();});
  const paintMaterial=(layer:HTMLCanvasElement)=>{
    const index=[...node.querySelectorAll('.card-frame-material')].indexOf(layer),pixels=liveSource.querySelectorAll<HTMLCanvasElement>('.card-frame-material')[index]??layer;
    if(!pixels.width||!pixels.height)return;
    const snapshot=canvas(pixels.width,pixels.height);snapshot.getContext('2d')!.drawImage(pixels,0,0);const b=box(layer);
    layers.push(async()=>{ctx.drawImage(snapshot,b.x,b.y,b.w,b.h);});
  };
  frame.querySelectorAll<HTMLCanvasElement>('.card-frame-material').forEach(paintMaterial);
  // Silver stock is full bleed. In the Canvas fallback the metal and its
  // material pass must sit over the art, just as they do in the native print.
  const silver=node.classList.contains('card--silver');
  const rim=silver?layers.splice(0):[];
  const art = node.querySelector<HTMLImageElement>('.card-art img');
  if (art) {
    const b = box(art), fallback = art.srcset?(art.currentSrc||art.src):art.src;
    // A projected thumbnail must never become the source of an enlarged VFX
    // face. The identity is already public here; retain the original as fallback.
    const src = art.src.replace(/\/art\/cards-(sm|xs)\//,'/art/cards/');
    const position = getComputedStyle(art).objectPosition.split(' ').map(v => parseFloat(v)/100);
    const path = cardArtPath(node);
    layers.push(async () => {
      let img:HTMLImageElement;try{img=await image(src);}catch{try{img=await image(fallback);}catch{return;}}
      ctx.save();
      if (path) {
        ctx.translate(pad,pad); ctx.scale(w,h); ctx.clip(new Path2D(path)); ctx.scale(1/w,1/h); ctx.translate(-pad,-pad);
      }
      const scale = Math.max(b.w/img.naturalWidth,b.h/img.naturalHeight);
      const sw = b.w/scale, sh = b.h/scale;
      ctx.drawImage(img,(img.naturalWidth-sw)*(position[0] || .5),(img.naturalHeight-sh)*(position[1] ?? .5),sw,sh,b.x,b.y,b.w,b.h);
      ctx.restore();
    });
  }
  const mark=node.querySelector<HTMLElement>('.card-type-mark');
  if(silver&&mark){
    const ink=getComputedStyle(mark),deep=ink.getPropertyValue('--type-deep').trim(),hue=ink.getPropertyValue('--type-hue').trim();
    const b=box(mark),svg=mark.querySelector('svg')!,glyph=box(svg);
    const strokes=[...svg.querySelectorAll('path')].map(p=>({path:new Path2D(p.getAttribute('d')!),stroke:p.hasAttribute('stroke')}));
    const clip=cardArtPath(node);
    layers.push(async()=>{
      ctx.save();ctx.translate(pad,pad);ctx.scale(w,h);
      if(clip)ctx.clip(new Path2D(clip));
      const wash=ctx.createLinearGradient(0,1,0,.52);
      wash.addColorStop(0,deep);wash.addColorStop(.25,hue);wash.addColorStop(.34,deep);
      wash.addColorStop(.64,deep+'55');wash.addColorStop(1,deep+'00');
      ctx.fillStyle=wash;ctx.fillRect(0,0,1,1);ctx.restore();
      ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.w,b.h);
      const flag=ctx.createLinearGradient(0,0,1,1);
      flag.addColorStop(0,deep+'d6');flag.addColorStop(.83,hue+'cc');
      ctx.fillStyle=flag;ctx.fill(new Path2D('M0 0H1V1H.17Z'));ctx.restore();
      ctx.save();ctx.translate(glyph.x,glyph.y);ctx.scale(glyph.w/24,glyph.h/24);
      ctx.strokeStyle=ctx.fillStyle='#fff';ctx.lineWidth=3.1;
      for(const {path,stroke} of strokes)if(stroke)ctx.stroke(path);else ctx.fill(path,'evenodd');
      ctx.restore();
    });
  }
  // Sample the live material before typography, preserving its art-window clip.
  const liveLayers=liveSource.querySelectorAll<HTMLCanvasElement>('.card-effect-surface');
  let layerIndex=0;
  for(const layer of node.querySelectorAll<HTMLCanvasElement>('.card-effect-surface')){
    const pixels=liveLayers[layerIndex++]??layer;
    if(!layer.width||!layer.height)continue;
    const snapshot=canvas(layer.width,layer.height);snapshot.getContext('2d')!.drawImage(pixels,0,0);
    const b=box(layer),artLayer=!!layer.closest('.card-art');
    const blend=getComputedStyle(layer).mixBlendMode==='screen'?'screen':'source-over';
    const path=cardArtPath(node);
    layers.push(async()=>{ctx.save();if(artLayer&&path){ctx.translate(pad,pad);ctx.scale(w,h);ctx.clip(new Path2D(path));ctx.scale(1/w,1/h);ctx.translate(-pad,-pad);}ctx.globalCompositeOperation=blend;ctx.drawImage(snapshot,b.x,b.y,b.w,b.h);ctx.restore();});
  }
  layers.push(...rim);
  // Capture text measurements BEFORE awaits or hiding the destination.
  const drawText = (el: HTMLElement): (() => Promise<void>) => {
    const style = getComputedStyle(el), b = box(el);
    const size = parseFloat(style.fontSize) * layerScale(el) * r.width / (node.offsetWidth || r.width) * w / r.width;
    const text = el.textContent || '';
    const left=silver&&el.classList.contains('card-name');
    return async () => {
      ctx.save(); ctx.beginPath(); ctx.rect(b.x,b.y,b.w,b.h); ctx.clip();
      ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
      ctx.textAlign=left?'left':'center'; ctx.textBaseline='middle'; ctx.fillStyle=style.color;
      ctx.shadowColor='rgba(0,0,0,.8)'; ctx.shadowBlur=w/160; ctx.shadowOffsetY=w/384;
      ctx.fillText(text,left?b.x:b.x+b.w/2,b.y+b.h/2,b.w); ctx.restore();
    };
  };
  const name = node.querySelector<HTMLElement>('.card-name');
  if (name) layers.push(drawText(name));
  for (const seal of node.querySelectorAll<HTMLElement>('.card-cost,.ad-atk,.ad-def')) {
    const plate = seal.querySelector('.seal-face'), value = seal.querySelector<HTMLElement>('.seal-value');
    if (plate) {
      const url = urlOf(plate), b = box(plate);
      if (url) layers.push(async () => {ctx.drawImage(await matte(url),b.x,b.y,b.w,b.h);});
    }
    plate?.querySelectorAll<HTMLCanvasElement>('.card-frame-material').forEach(paintMaterial);
    if (value) layers.push(drawText(value));
  }
  for (const label of node.querySelectorAll<HTMLElement>('.card-status .ec,.card-status .kw,.badge,.card-kind,.card-type-badge')) {
    if(label.hidden)continue;
    if(silver&&label.matches('.kw,.card-kind,.card-type-badge')){layers.push(drawText(label));continue;}
    const b = box(label);
    layers.push(async () => { ctx.drawImage(await matte('/art/biblion/modular/plaque-print.webp'), b.x,b.y,b.w,b.h); });
    layers.push(drawText(label));
  }
  for(const icon of node.querySelectorAll<HTMLElement>('.card-status .passive-icon')){
    const img=icon.querySelector<HTMLImageElement>('img');
    if(img){const b=box(img),url=img.currentSrc||img.src;layers.push(async()=>{ctx.drawImage(await image(url),b.x,b.y,b.w,b.h);});}
    const halo=icon.querySelector<SVGSVGElement>('.passive-halo svg');
    if(halo){const b=box(halo),strokes=[...halo.querySelectorAll('path')].map(path=>({path:new Path2D(path.getAttribute('d')||''),style:getComputedStyle(path)}));
      layers.push(async()=>{ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.w/32,b.h/32);ctx.lineJoin='round';ctx.lineCap='round';for(const {path,style} of strokes){ctx.strokeStyle=style.stroke;ctx.lineWidth=parseFloat(style.strokeWidth);ctx.globalAlpha=parseFloat(style.opacity);ctx.stroke(path);}ctx.restore();});
    }
    if(icon.classList.contains('kw--granted')){const b=box(icon);layers.push(async()=>{ctx.save();ctx.translate(b.x+b.w*.885,b.y+b.h*.115);ctx.rotate(Math.PI/4);ctx.fillStyle='#c1f2dc';ctx.strokeStyle='#234e46';ctx.lineWidth=w/r.width;ctx.fillRect(-b.w*.115,-b.h*.115,b.w*.23,b.h*.23);ctx.strokeRect(-b.w*.115,-b.h*.115,b.w*.23,b.h*.23);ctx.restore();});}
    const count=icon.querySelector<HTMLElement>('b');
    if(count){const b=box(count),style=getComputedStyle(count);layers.push(async()=>{ctx.save();ctx.fillStyle=style.backgroundColor;ctx.beginPath();ctx.roundRect(b.x,b.y,b.w,b.h,b.h*.3);ctx.fill();ctx.restore();});layers.push(drawText(count));}
  }
  await Promise.all([backImage, image(frameUrl), ...(art ? [image(art.currentSrc || art.src).catch(()=>null)] : [])]);
  for (const draw of layers) await draw();
  if(rootFilter!=='none'){
    const print=canvas(face.width,face.height);print.getContext('2d')!.drawImage(face,0,0);
    ctx.clearRect(0,0,face.width,face.height);ctx.save();ctx.filter=rootFilter;ctx.drawImage(print,0,0);ctx.restore();
  }
  const sleeveImage=await backImage;if(sleeveImage)paintSleeve(backCtx,sleeveImage,pad,w,h);
  return { face, back };
}

/** Measure a canonical upright card outside every projected ancestor. */
export async function capturePileSurface(node:HTMLElement,sleeve:string,preserveDim=false):Promise<CardSurface> {
  const host=document.createElement('div');host.className='pile-print';
  host.style.cssText='position:fixed;left:-1000px;top:0;width:128px;height:200px;visibility:hidden;pointer-events:none';
  const copy=cloneCardNode(node);copy.removeAttribute('style');
  copy.classList.remove('fx-card-flight','cast-reveal','is-picked','is-armed','card--dim','is-dim','is-exhausted','is-playable','is-buyable');
  copy.style.cssText='--cw:128px;--ch:200px;width:128px;height:200px;transform:none';
  const originalWidth=node.offsetWidth||parseFloat(getComputedStyle(node).width)||128;
  copy.querySelectorAll<HTMLElement>('[style]').forEach(el=>{if(el.style.fontSize.endsWith('px'))el.style.fontSize=`${parseFloat(el.style.fontSize)*128/originalWidth}px`;});
  const art=copy.querySelector<HTMLImageElement>('.card-art img');
  if(art){const original=art.currentSrc||art.src;art.removeAttribute('srcset');art.removeAttribute('sizes');const full=art.src.replace(/\/art\/cards-(sm|xs)\//,'/art/cards/');try{await image(full);art.src=full;}catch{art.src=original;}try{await art.decode();}catch{}}
  host.append(copy);document.body.append(host);
  try{const result=await captureCardSurface(copy,sleeve,true,true,node);
    if(preserveDim&&node.classList.contains('is-dim')&&result.face){const c=canvas(result.face.width,result.face.height),ctx=c.getContext('2d')!;ctx.filter='grayscale(1) brightness(.55) contrast(.9)';ctx.drawImage(result.face,0,0);result.face=c;}
    return result;
  }finally{host.remove();}
}

/** Capture the actual public persistent spell or quest tile at its native size, including the cost
 * seal and localized progress. Padding is identical to captureCardSurface. */
export async function captureQuestTile(node:HTMLElement):Promise<HTMLCanvasElement> {
  return captureNativePrint(node,768,CARD_PADDING);
}
