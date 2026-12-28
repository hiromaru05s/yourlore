import {random} from './engine'

const rand=random(3036),tau=Math.PI*2
const dots=Array.from({length:172},()=>[rand(),rand(),rand(),rand(),rand()])
const wrap=x=>x-Math.floor(x)
function gallery(c,w,h,t){
 c.globalCompositeOperation='lighter'
 const radius=Math.min(w/1.72,h)
 for(const [x,y,z,s,k] of dots){
  const py=wrap(y-t*(.009+.022*s)),px=x+.024*Math.sin(t*.35+z*20)-.012*Math.cos(9*py)
  const light=Math.exp(-(((px-.5)*w/radius+.49*(py-.5)*h/radius+.37)**2)*7)
  const r=radius*(.00045+.0017*k**3)
  c.fillStyle='#ffd694'
  c.globalAlpha=(.2+.7*light)*(.5+.45*Math.sin(9*k+t*(.7+z)))
  c.beginPath();c.arc(px*w,py*h,r,0,tau);c.fill()
 }
}
// Precompute the soft edge once, keeping only motion and scale in the loop.
const ember=document.createElement('canvas')
ember.width=ember.height=64
{
 const ctx=ember.getContext('2d')
 const glow=ctx.createRadialGradient(32,32,0,32,32,32)
 glow.addColorStop(0,'#ff8420aa')
 glow.addColorStop(.26,'#ff55033b')
 glow.addColorStop(1,'#ff4c0400')
 ctx.fillStyle=glow;ctx.fillRect(0,0,64,64)
 ctx.fillStyle='#ffae4f';ctx.beginPath();ctx.ellipse(32,32,5,9,0,0,tau);ctx.fill()
}
function embers(c,w,h,t){
 const span=Math.min(h,w)
 c.globalCompositeOperation='lighter'
 for(const [x,y,z,k,s] of dots.slice(0,66)){
  const age=wrap(y+t*(.087+s*.099))
  const r=span*(.00039+.0014*z*z)*Math.sin(Math.PI*age)
  const a=x*w+.015*span*Math.sin(z*18+t*.78)+age*.052*span
  const b=k*h-age*span*.094
  c.globalAlpha=.8*Math.sin(Math.PI*age)**1.5*(.68+.32*Math.cos(24*x+t*3.1))
  c.save();c.translate(a,b);c.rotate(.43+.45*Math.sin(22*x+t))
  c.drawImage(ember,-6*r,-6*r,12*r,12*r);c.restore()
 }
}
export function paintAir(ctx,i,w,h,t){[gallery,embers][i](ctx,w,h,t)}
