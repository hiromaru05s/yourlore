import {renderer} from './engine'
import {paintAir} from './air'
import {profiles} from './profiles'
import {loadRifts} from './twin'
import {fit,cut} from './fit'

// The static field images remain usable throughout loading, after context
// loss, and on devices without WebGL2. No game actions depend on this pass.
export async function mountArc(root){
 const table=root.querySelector('.glass-table')
 const venue=root.dataset.venue==='fire'?1:0
 const rifts=await loadRifts()
 if(!table?.isConnected)return ()=>{}
 const world=document.createElement('canvas'),air=document.createElement('canvas')
 const gl=world.getContext('webgl2',{alpha:false,antialias:false,depth:false})
 const ctx=air.getContext('2d')
 if(!gl||!ctx)return ()=>{}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const me=table.querySelector('[data-side=me]'),opp=table.querySelector('[data-side=opp]')
 const engine=renderer(gl,rifts,venue)
 const pane=document.createElement('div')
 pane.className='arc-ground'
 pane.append(world,air)
 table.before(pane)
 let raf=0,previous=0,time=1.2,disposed=false,mask
 const params={depth:cut/100,ivoryMask:0,transparency:0,playing:1}

 function frame(now){
  if(disposed||document.hidden||!table.isConnected)return
  if(now-previous<32 && previous){raf=requestAnimationFrame(frame);return}
  if(previous)time+=Math.min(.12,(now-previous)/1000)
  previous=now
  const {width:w,height:h}=world
  try{
   engine.paint(w,h,time,params)
   ctx.clearRect(0,0,w,h)
   ctx.save()
   ctx.clip(mask,'evenodd')
   paintAir(ctx,venue,w,h,time)
   ctx.restore()
   table.classList.add('arc-drawn')
   if(!reduced.matches)raf=requestAnimationFrame(frame)
  }catch(error){dispose();console.warn('[duel] Arc fallback',error)}
 }
 function redraw(){
  cancelAnimationFrame(raf)
  previous=0
  if(disposed||document.hidden||!table.isConnected)return
  const scale=Math.min(devicePixelRatio,2,Math.sqrt(2100000/(innerWidth*innerHeight)))
  const w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale))
  if(w!==world.width||h!==world.height){
   world.width=air.width=w;world.height=air.height=h
  }
  params.ivoryMask=Number(me.dataset.skin==='ivory')+2*Number(opp.dataset.skin==='ivory')
  const s=Math.min(w/1670,h/942)
  mask=new Path2D()
  mask.rect(0,0,w,h)
  for(const side of [-1,1]){
   const [cx,near,sx,sy]=fit(side,params.ivoryMask)
   mask.addPath(profiles[0].path,new DOMMatrix([sx*s,0,0,side*sy*s,w/2+(cx-808*sx)*s,h/2+near*side*s]))
  }
  frame(performance.now())
 }
 const skins=new MutationObserver(redraw)
 skins.observe(table,{attributes:true,subtree:true,attributeFilter:['data-skin']})
 function dispose(){
  if(disposed)return
  disposed=true
  cancelAnimationFrame(raf)
  skins.disconnect()
  removeEventListener('resize',redraw)
  document.removeEventListener('visibilitychange',redraw)
  reduced.removeEventListener('change',redraw)
  world.removeEventListener('webglcontextlost',dispose)
  table.classList.remove('arc-drawn')
  pane.remove()
  engine.dispose()
  if(!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
 addEventListener('resize',redraw)
 document.addEventListener('visibilitychange',redraw)
 reduced.addEventListener('change',redraw)
 world.addEventListener('webglcontextlost',dispose)
 redraw()
 return dispose
}
