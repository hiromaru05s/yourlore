import * as T from 'three'
import {installSceneMotion} from '../sceneMotion'
import {flightPixelRatio} from '../renderDensity'
import {boardLens} from '../boardLens'

// Only the existing card-flight pass needs a camera. The two plates stay flat.
export function mountCardFlights(root:HTMLElement){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const loader=new T.TextureLoader(),cache=new Map<string,T.Texture>()
  function texture(url:string){
    let tex=cache.get(url)
    if(!tex){tex=loader.load(url);tex.colorSpace=T.SRGBColorSpace;cache.set(url,tex)}
    return tex
  }
  // The legacy table rebuilt GPU piles after a reshuffle. The sleeve now
  // belongs to the deck itself, including when an empty pile refills.
  function refresh(){
    for(const deck of root.querySelectorAll<HTMLElement>('.pile--deck')){
      const card=deck.querySelector<HTMLElement>('.pile-card')
      if(!card)continue
      const empty=!Number(deck.dataset.count)
      if(!empty && card.hidden){
        card.style.backgroundImage='url("'+deck.dataset.sleeve+'")'
        card.parentElement!.style.opacity=''
      }
      card.hidden=empty
    }
  }
  const motion=installSceneMotion(root,scene,id=>!!root.querySelector('.pile#'+CSS.escape(id)),texture,refresh)
  let renderer:T.WebGLRenderer|undefined,frame=0,failed=false
  function tick(now:number){
    motion.tick(now)
    if(scene.children.length&&!failed){
      if(!renderer){
        try{
          renderer=new T.WebGLRenderer({alpha:true,antialias:true})
          renderer.setPixelRatio(Math.min(2,flightPixelRatio()))
          renderer.domElement.className='board-flight-canvas'
          document.body.append(renderer.domElement)
        }catch{failed=true}
      }
      if(renderer){
        const {width,height,focal}=boardLens()
        if(renderer.domElement.style.width!==width+'px'||renderer.domElement.style.height!==height+'px'){
          renderer.setSize(width,height)
          camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/(2*focal)))
          camera.aspect=width/height;camera.near=focal*.25;camera.far=focal*3
          camera.position.set(0,focal,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0)
          camera.updateProjectionMatrix()
        }
        renderer.domElement.hidden=false
        renderer.render(scene,camera)
      }
    }else if(renderer)renderer.domElement.hidden=true
    frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(frame);motion.dispose();renderer?.domElement.remove();renderer?.dispose();cache.forEach(t=>t.dispose())}
}
