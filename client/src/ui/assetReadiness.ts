import {attune} from './nocturne/attune';
import {assetHints,galleryCards} from './assetHints';
import {withDeadline} from '../net/deadline';
import {screenMotion} from './loadingMotion';
import {loadingScreen} from './loadingScreen';
import {loungeText} from './loungeText';
import {getLang} from '../i18n';
import {decodeAsset as decodeImage} from './imageAssets';
export {hasUnloadedAssets} from './imageAssets';
export const decodeAsset=(url:string)=>decodeImage(url);
let menuReady=false;
export const isMenuReady=()=>menuReady;
export function imageUrls(root:HTMLElement):string[]{
 const urls=new Set<string>(),pending:Element[]=[root];
 const clipping=new Map<Element,{rect:DOMRect;style:CSSStyleDeclaration}>();
 const outsideGalleryViewport=(el:Element)=>{
  const rect=el.getBoundingClientRect();
  if(!rect.width||!rect.height)return false;
  let left=0,top=0,right=window.innerWidth,bottom=window.innerHeight;
  for(let parent=el.parentElement;parent;parent=parent.parentElement){
   let entry=clipping.get(parent);if(!entry){entry={rect:parent.getBoundingClientRect(),style:getComputedStyle(parent)};clipping.set(parent,entry);}
   if(/auto|scroll|hidden|clip/.test(entry.style.overflowX)){left=Math.max(left,entry.rect.left);right=Math.min(right,entry.rect.right);}
   if(/auto|scroll|hidden|clip/.test(entry.style.overflowY)){top=Math.max(top,entry.rect.top);bottom=Math.min(bottom,entry.rect.bottom);}
  }
  return rect.bottom<=top||rect.top>=bottom||rect.right<=left||rect.left>=right;
 };
 while(pending.length){
  const el=pending.pop()!;
  if(galleryCards.has(el)&&outsideGalleryViewport(el))continue;
  const base=getComputedStyle(el);
  // Visibility/opacity may hide prepared entrance actors; display:none is absent.
  if(base.display==='none')continue;
  const declared=assetHints.get(el);
  if(declared){for(const url of declared())if(url)urls.add(url);continue;}
  if(el instanceof HTMLImageElement){el.loading='eager';el.fetchPriority='high';if(el.currentSrc||el.src)urls.add(el.currentSrc||el.src);}
  // Painted HOME controls use SVG image viewports. Their external artwork is
  // just as visible as <img>, and must be ready before the cover opens.
  if(el.namespaceURI==='http://www.w3.org/2000/svg'&&el.localName==='image'){
   const href=el.getAttribute('href')||el.getAttributeNS('http://www.w3.org/1999/xlink','href');
   if(href&&!href.startsWith('#'))urls.add(href);
  }
  for(const pseudo of [null,'::before','::after']){const style=pseudo?getComputedStyle(el,pseudo):base;if(style.display==='none'||pseudo&&(style.content==='none'||style.content==='normal'))continue;for(const m of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g))urls.add(m[1]);}
  pending.push(...Array.from(el.children).reverse());
 }
 return [...urls];
}
/** A failed network request keeps an explicit retry surface, never broken art. */
export async function waitAssets(urls:string[],host:HTMLElement,onProgress?:(done:number,total:number)=>void,signal?:AbortSignal):Promise<void>{
 const unique=[...new Set(urls.map(url=>new URL(url,location.href).href))],complete=new Set<string>();
 let attempts=0;
 onProgress?.(0,unique.length);
 while(host.isConnected&&!signal?.aborted){
  const remaining=unique.filter(url=>!complete.has(url));
  const result=await Promise.allSettled(Array.from({length:Math.min(8,remaining.length)},async()=>{
   let error:unknown;while(remaining.length&&host.isConnected&&!signal?.aborted){const url=remaining.shift()!;try{await withDeadline(decodeAsset(url),20000,signal);complete.add(url);onProgress?.(complete.size,unique.length);}catch(e){error=e;}}
   if(error)throw error;
  }));
  if(result.every(r=>r.status==='fulfilled')||!host.isConnected||signal?.aborted)return;
  if(++attempts<3)continue;
  await new Promise<void>(resolve=>{
   const retry=document.createElement('button');retry.className='asset-retry';retry.textContent=getLang()==='ja'?'画像の読み込みを再試行':getLang()==='ko'?'이미지 다시 불러오기':'Retry loading artwork';host.append(retry);
   const observer=new MutationObserver(()=>{if(!host.isConnected)finish();});observer.observe(document.body,{subtree:true,childList:true});
   const finish=()=>{observer.disconnect();signal?.removeEventListener('abort',finish);retry.remove();resolve();};retry.onclick=()=>{attempts=0;finish();};signal?.addEventListener('abort',finish,{once:true});if(signal?.aborted||!host.isConnected)finish();
  });
 }
}
export function coverScreen(root:HTMLElement,firstMenu=false,homeEntrance=false,screenAssets=imageUrls(root),home?:{scene:Promise<void>;finish:()=>void}):{ready:()=>Promise<boolean>;cancel:()=>void}{
 const label=homeEntrance || document.getElementById('startup') ? loungeText('世界線を観測しています','Observing worldlines','세계선을 관측하는 중') : loungeText('書庫を開いています','Opening the library','서고를 여는 중');
 const cover=document.getElementById('startup') ?? loadingScreen('screen-loader',label,homeEntrance).element;
 cover.classList.add('screen-loader');
 if(homeEntrance)cover.classList.add('is-home-loader');
 if(!cover.isConnected)document.body.append(cover);
 const isEntry = (homeEntrance && !!home) || cover.matches('#startup:has([data-attune])');
 const entry = isEntry ? attune(cover) : null;
 const motion=entry ?? screenMotion(cover);
 const phase=cover.querySelector<HTMLElement>('.loading-phase')!;
 cover.querySelector<HTMLElement>('.loading-title')!.textContent=label;
 root.inert=true;root.setAttribute('aria-busy','true');const abort=new AbortController();
 const opening=homeEntrance && home ? entry?.open : undefined;
 let released=false;
 const release=()=>{if(released)return;released=true;motion.cancel();cover.remove();root.inert=false;root.removeAttribute('aria-busy');home?.finish();};
 const cancel=()=>{abort.abort();release();};
 return {cancel,ready:async()=>{
  // Menu artwork can finish behind the usable screen. Share one deadline across
  // images, text and the optional GPU background, including offline/retry cases.
  const preparation = new AbortController();
  const finishPreparation = () => preparation.abort();
  const budget = window.setTimeout(finishPreparation, 2500);
  abort.signal.addEventListener('abort',finishPreparation,{once:true});
  if (abort.signal.aborted) finishPreparation();
  const signal = preparation.signal;
  const atmosphere = new Promise<void>(resolve=>{
    if (!homeEntrance || signal.aborted || !root.querySelector('[data-atmosphere="loading"]')) { resolve(); return; }
    const finish = () => { observer.disconnect(); signal.removeEventListener('abort',finish); resolve(); };
    const observer = new MutationObserver(()=>{
      if (!root.querySelector('[data-atmosphere="loading"]')) finish();
    });
    observer.observe(root,{subtree:true,attributes:true,attributeFilter:['data-atmosphere'],childList:true});
    signal.addEventListener('abort',finish,{once:true});
  });
  // Keep the existing 2.5s budget for optional HOME work. The first
  // destination may need longer on a cold connection; never gate indefinitely.
  const scene=home?withDeadline(home.scene,8000,abort.signal).catch(()=>null):null;
  try {
    await Promise.all([
      waitAssets(screenAssets,cover,(done,total)=>{
        phase.textContent=done===total ? loungeText('画面を準備しています','Preparing the screen','화면 준비 중')
          : loungeText(`画像の準備 ${done} / ${total}`,`Artwork ${done} / ${total}`,`이미지 준비 ${done} / ${total}`);
      },signal),
      withDeadline(document.fonts.ready,2500,signal).catch(()=>{}),
      atmosphere,
    ]);
  } finally {
    window.clearTimeout(budget);
    abort.signal.removeEventListener('abort',finishPreparation);
    finishPreparation();
  }
  await scene;
  if(abort.signal.aborted)return false;
  await motion.finish(abort.signal,()=>{phase.textContent=loungeText("準備完了","Ready","준비 완료");},opening);
  if(abort.signal.aborted)return false;
  if(firstMenu)menuReady=true;
  release();document.dispatchEvent(new Event("lore:screen-ready"));return true;
 }};
}
const reveals=new WeakMap<HTMLElement,AbortController>();
const galleryVisibility=new WeakMap<HTMLElement,()=>void>();
export function cancelRevealCards(grid:HTMLElement):void {
 reveals.get(grid)?.abort();reveals.delete(grid);grid.removeAttribute('aria-busy');
 galleryVisibility.get(grid)?.();galleryVisibility.delete(grid);
}
/** Native lazy loading leaves distant artwork pending. Its shimmer must sleep
 * outside the scrollport instead of repainting hundreds of invisible cards. */
function watchGalleryVisibility(grid:HTMLElement):void {
 if(typeof IntersectionObserver==='undefined')return;
 const cards=[...grid.children].filter((node):node is HTMLElement=>node instanceof HTMLElement&&galleryCards.has(node));
 if(!cards.length)return;
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle('gallery-offscreen',!entry.isIntersecting);
 },{root:grid});
 for(const card of cards){card.classList.add('gallery-offscreen');observer.observe(card);}
 galleryVisibility.set(grid,()=>{observer.disconnect();for(const card of cards)card.classList.remove('gallery-offscreen');});
}
/** Swap only the latest requested page; obsolete failed loads release their retry UI. */
export async function revealCards(grid:HTMLElement,nodes:Node[],current:()=>boolean):Promise<void>{
 cancelRevealCards(grid);
 const abort=new AbortController();reveals.set(grid,abort);
 const tray=document.createElement('div');tray.className='asset-tray';tray.append(...nodes);grid.append(tray);grid.setAttribute('aria-busy','true');
 // Measure the pending cards in the same columns as the eventual grid, so the
 // admission gate includes every first-screen card and excludes later rows.
 const layout=getComputedStyle(grid);
 if(layout.display==='grid'){
  tray.style.display='grid';tray.style.gridTemplateColumns=layout.gridTemplateColumns;
  tray.style.gap=layout.gap;tray.style.padding=layout.padding;tray.style.alignContent=layout.alignContent;
  grid.scrollTop=0;
 }
 try {
  await waitAssets(imageUrls(tray),grid,undefined,abort.signal);
  if(abort.signal.aborted)return;
  await Promise.all([...tray.querySelectorAll('img')].filter(i=>i.loading!=='lazy').map(i=>withDeadline(i.decode(),20000,abort.signal).catch(()=>{})));
  if(!abort.signal.aborted&&current()&&grid.isConnected){grid.replaceChildren(...Array.from(tray.childNodes));grid.scrollTop=0;watchGalleryVisibility(grid);}
 } finally {
  tray.remove();
  if(reveals.get(grid)===abort){reveals.delete(grid);grid.removeAttribute('aria-busy');}
 }
}
