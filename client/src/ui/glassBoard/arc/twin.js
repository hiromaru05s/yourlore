// Two original field finishes. Shared 1670 × 942 layout and rift targets.
// Coordinates here are local to a 1616 × 318 inlay. Draw once at 2x.
import {joinRift} from './rift'
export {loadRifts} from './rift'
export function makeField(white,rifts,profile){
 const canvas=document.createElement('canvas'),w=1616,h=318
 canvas.width=w*2;canvas.height=h*2
 const c=canvas.getContext('2d')
 c.scale(2,2)
 const fill=(p,color)=>{c.fillStyle=color;c.fill(p)}
 const stroke=(p,color,thick=1)=>{c.lineWidth=thick;c.strokeStyle=color;c.stroke(p)}
 const grad=(x,y,u,v,stops)=>{
  const a=c.createLinearGradient(x,y,u,v)
  stops.forEach((s,i)=>Array.isArray(s)?a.addColorStop(...s):a.addColorStop(i/(stops.length-1),s))
  return a
 }
 const vertical=stops=>grad(0,0,0,h,stops)
 const silver=vertical([[0,'#fdffff'],[.06,'#9aadc4'],[.18,'#faffff'],[.33,'#92a6b6'],[.5,'#435669'],[.57,'#d6e6f2'],[.73,'#8d9dae'],[.92,'#eaf7ff'],[1,'#677a91']])
 const steel=(x,y,u,v)=>grad(x,y,u,v,['#30475b','#b9d0e4','#64778c','#daf1ff','#314458','#8293a3'])
 const gloss=grad(0,0,w,h,['#627080','#fff','#97a5b6','#d8f3ff','#475a6e','#b0bfcf','#fff','#738ca0','#e2efff'])
 const ink='#112335'
 // Continuous dark edge, satin band, and the sleeve's inner bevel.
 c.lineJoin='round'
 c.save()
 c.clip(profile.path,'evenodd')
 c.fillStyle=vertical(white?['#92a5b9','#e0e7ed','#f6f8fb','#edf1f6','#f8f9fa','#dbe4ee','#9cafc6']:['#182334','#101319','#0b0d11','#07090e','#0e1015','#12161c','#1a2430'])
 c.fillRect(0,0,w,h)
 const wash=c.createRadialGradient(716,118,20,716,118,769)
 wash.addColorStop(0,white?'#ffffffa6':'#05080d91');wash.addColorStop(1,white?'#b9ceda22':'#44526319')
 c.fillStyle=wash;c.fillRect(0,0,w,h)
 const light=white?'#ffffff5a':'#edfaff0c',hair=white?'#6d89a433':'#a0c5dc25'
 // Long, intersecting satin cuts rather than a stretched sleeve graphic.
 for(let j=0;j<2;j++){
  c.save()
  if(j){c.translate(w,h);c.rotate(Math.PI)}
  const sweep=new Path2D('M105 340 Q381 99 921 -29 L1017 -29 Q415 111 182 340Z')
  fill(sweep,grad(210,300,762,-20,[light,'#ffffff00']))
  stroke(new Path2D('M182 340 Q415 111 1017 -29'),hair,.95)
  stroke(new Path2D('M65 313 Q358 68 853 -26'),hair,.85)
  stroke(new Path2D('M243 -20 Q495 222 1130 349'),hair,.85)
  stroke(new Path2D('M405 -10 Q690 241 1293 341'),white?'#b2c5ce4a':'#a6d4fd10',.75)
  c.restore()
 }
 // The ridge and the face are both cut from the profile's true outline.
 const corner=new Path2D(profile.rail)
 stroke(corner,white?'#f6fcff':'#0a0c13',3.6)
 stroke(corner,steel(30,0,540,1330),2.1)
 stroke(new Path2D(profile.trace),white?'#778b9f9e':'#8ba4c15c',.94)
 for(const [x,y] of profile.gems){
   c.save();c.translate(x,y)
   const gem=new Path2D('M-17 0 0 -7 17 0 0 7Z')
   fill(gem,ink);stroke(gem,'#baccda',1)
   fill(new Path2D('M-13 0L0 -5 0 5Z'),'#586979')
   fill(new Path2D('M-13 0L0 -5 0 0Z'),'#d6ebfc')
   fill(new Path2D('M0 -5L11 0 0 5Z'),'#50c3df')
   fill(new Path2D('M0 -5L11 0 0 0Z'),'#dcfaff')
   c.restore()
 }
 for(const ribbon of profile.ribbons){
   const curve=new Path2D(ribbon)
   fill(curve,silver);stroke(curve,white?'#3a4e647a':'#c6e4ff69',.85)
 }
 joinRift(c,rifts[white?0:1],!white,{grad,fill,stroke,ink,steel,white,profile})
 // Stroke inwards only. Each cutout gets the same layered metal finish.
 stroke(profile.path,gloss,13)
 stroke(profile.path,ink,10)
 stroke(profile.path,silver,8)
 stroke(profile.path,'#0b1826',2.6)
 c.restore()
 return canvas
}
