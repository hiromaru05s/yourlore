import {ivory,onyx} from './fit'
import {fractureMap} from './fracture'
import common from './common.glsl?raw'
import arena from './arena.glsl?raw'
import origin from './origin.glsl?raw'
import cinder from './cinder.glsl?raw'
import recess from './recess.glsl?raw'
import {stone} from './stone'
import {distanceTexture,profiles} from './profiles'
import {makeField} from './twin'
export function random(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function renderer(gl,rifts,venue){
 const vertex=`#version 300 es
 out vec2 uv;
 void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);
 }`
 const programs=[],textures=[]
 function program(source){
  const p=gl.createProgram()
  programs.push(p)
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,common+source]]){
   const s=gl.createShader(type)
   gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  const u=k=>gl.getUniformLocation(p,k)
  gl.uniform1i(u('detail'),1)
  gl.uniform1i(u("ground"),2);gl.uniform1i(u("pale"),3);gl.uniform1i(u("dark"),4)
  gl.uniform4fv(u('ivoryFit'),ivory)
  gl.uniform4fv(u('onyxFit'),onyx)
  gl.uniform1i(u('damage'),5);gl.uniform1i(u('silhouette'),6)
  return (x,y,w,h,t,params)=>{
   gl.viewport(x,y,w,h)
   gl.useProgram(p);gl.uniform2f(u('size'),w,h);gl.uniform1f(u('t'),t)
   if(params){for(const name of ["depth","ivoryMask","transparency","playing"])gl.uniform1f(u(name),params[name])}
   gl.drawArrays(gl.TRIANGLES,0,3)
  }
 }
 const T=gl.TEXTURE_2D
 function make(w,h,data,wrap){
  const obj=gl.createTexture()
  textures.push(obj);gl.bindTexture(T,obj)
  if(data instanceof HTMLCanvasElement)gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,data)
  else gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data)
  gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  if(!wrap) for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(T,key,gl.CLAMP_TO_EDGE)
  return obj
 }
 const rand=random(2519)
 gl.activeTexture(gl.TEXTURE0)
 make(256,256,Uint8Array.from({length:256*256*4},()=>rand()*256),true)
 gl.activeTexture(gl.TEXTURE1)
 const step=program(venue===0?arena:cinder)
 const bake=venue===1?program(origin):null
 const final=program(recess)
 function mip(canvas){
  const image=make(0,0,canvas)
  gl.generateMipmap(T);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  return image
 }
 const layer=venue===0?mip(stone()):make(1,1,null)
 gl.activeTexture(gl.TEXTURE2)
 const floor=make(1,1,null)
 const profile=profiles[0]
 for(const [k,white] of [[3,true],[4,false]]){
  gl.activeTexture(gl.TEXTURE0+k)
  mip(makeField(white,rifts,profile))
 }
 gl.activeTexture(gl.TEXTURE6)
 make(0,0,distanceTexture(profile))
 gl.activeTexture(gl.TEXTURE5)
 const damage=make(2048,1366,null)
 gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 let ivoryMask
 const fb=gl.createFramebuffer()
 let lastSize='',lavaSize=''
 function output(layer){
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,layer,0)
 }
 return {
  paint(w,h,t,params){
   if(ivoryMask!==params.ivoryMask){
    ivoryMask=params.ivoryMask
    const relief=fractureMap(random(82317),profile,ivoryMask)
    relief.draw(params.depth)
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(T,damage)
    gl.texSubImage2D(T,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,relief.map)
    gl.generateMipmap(T)
   }
   const key=w+','+h
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(T,layer)
   if(bake&&lavaSize!==key){
    lavaSize=key
    gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    output(layer);bake(0,0,w,h,0)
   }
   if(lastSize!==key){
    lastSize=key
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(T,floor)
    gl.texImage2D(T,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   }
   output(floor)
   step(0,0,w,h,t)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   final(0,0,w,h,t,params)
  },
  dispose(){programs.forEach(p=>gl.deleteProgram(p));textures.forEach(p=>gl.deleteTexture(p));gl.deleteFramebuffer(fb)}
 }
}
