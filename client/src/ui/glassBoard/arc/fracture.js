// Stationary relief in board coordinates. R = light, G = broken stone above
// the edge, B = open fracture. Pigment and illumination come from the live floor.
import {fit} from './fit'
export function fractureMap(rand,profile,ivoryMask){
 const map=document.createElement('canvas')
 map.width=2048;map.height=1366
 const c=map.getContext('2d')
 c.setTransform(1,0,0,1366*3/4096,1024,683)
 c.fillStyle='#800000';c.fillRect(-1024,-690,2048,1380)
 const range=(a,b)=>a+(b-a)*rand()
 // Plan every branch once. Reveal the path from its root as the load
 // increases, so a deeper setting never moves an existing fissure.
 const paths=[]
 function vein(x,y,a,length,width,generation,start,end){
  const n=Math.max(4,Math.round(length/8))
  const segments=[[x,y,width]],side=rand()<.5?1:-1
  let drift=0
  for(let i=1;i<=n;i++){
   drift=.63*drift+range(-.44,.44)
   const angle=a+drift+range(-.56,.56),len=length/n*range(.47,1.48)
   x+=len*Math.cos(angle);y+=len*Math.sin(angle)
   segments.push([x,y,width*Math.pow(1-i/n,.72)*range(.47,1.25)])
   if(generation&&i<n*.78&&(i===2||rand()<.145))
    vein(x,y,angle+side*range(.51,1.26)*(i===2?1:-1),length*range(.21,.53),width*.52,generation-1,start+(end-start)*i/n, end+.02)
  }
  paths.push({segments,a,start,end})
 }
 function paintVein({segments,a,start,end},depth){
  if(depth<=start)return
  const count=segments.length-1
  const progress=Math.min(1,(depth-start)/(end-start))
  const head=count*(.49*progress+.51*Math.sqrt(progress))
  const n=Math.ceil(head)
  const width=Math.pow(head/count,.44)
  // Sloping fracture wall, sunlit lower rim, then tapered fissure.
  const nx=-Math.sin(a),ny=Math.cos(a)
  const sign=nx*.5+ny>0?1:-1
  for(const [color,offset,thickness] of [['#310010',0,1.86],['#eb0000',sign*.74,1.12],['#0800fa',0,.78]]){
   c.beginPath()
   for(const d of [-1,1])for(let i=0;i<=n;i++){
    const j=d>0?i:n-i
    const [u,v,w]=segments[j]
    if(j===n){
     const [px,py]=segments[j-1]
     c.lineTo(u+(px-u)*(n-head),v+(py-v)*(n-head))
     continue
    }
    const r=w*width*Math.pow(1-j/head,.58)*(offset+d*thickness)
    c.lineTo(u+nx*r,v+ny*r)
   }
   c.closePath();c.fillStyle=color;c.fill()
  }
 }
 function flake(x,y,r,angle,points){
  c.save();c.translate(x,y);c.rotate(angle)
  const p=new Path2D(),v=[]
  for(let i=0;i<6;i++){
   const a=points[i][0]
   const u=Math.cos(a)*r*points[i][1],h=Math.sin(a)*r*points[i][2]
   p.lineTo(u,h);v.push([u,h])
  }
  p.closePath()
  c.save();c.translate(r*.18,r*.32);c.fillStyle='#192800';c.fill(p);c.restore()
  c.fillStyle='#364c00';c.fill(p)
  for(let i=0;i<6;i++){
   c.beginPath();c.moveTo(-r*.32,-r*.2);c.lineTo(...v[i]);c.lineTo(...v[(i+1)%6])
   c.fillStyle=['#51ff00','#47ff00','#67ff00','#b4ff00','#93ff00','#7aff00'][i]
   c.fill()
  }
  c.restore()
 }
 const debris=[]
 function breakAt(x,y,a,size,corner=false){
  const dx=Math.cos(a),dy=Math.sin(a)
  const start=corner?range(0,.03):range(.015,.48)
  const end=range(.68,1)
  const rootX=x-dx*1.5,rootY=y-dy*1.5
  vein(rootX,rootY,a+range(-.54,.54),range(51,84)*size,range(1.75,2.5)*size,2,start,end)
  for(const j of [-1,1])vein(rootX,rootY,a+j*range(.6,1.33),range(20,49)*size,range(.76,1.54)*size,1,start+range(.14,.34),1)
  for(let i=0;i<11;i++){
   const u=range(-1,1),w=range(-.12,1)
   const dist=w*w*26*size-1.4,off=u*u*u*33*size
   const at=start+.57*Math.max(Math.abs(u*u*u),w*w)+range(.008,.1)
   const points=Array.from({length:6},(_,k)=>[(k+rand()*.49)*Math.PI/3,range(.68,1.25),range(.34,.91)])
   debris.push({x:x+dx*dist-dy*off,y:y+dy*dist+dx*off,r:range(1.3,6.6)*size,angle:range(-1.1,1.1),points,at})
  }
 }
 // Walk the actual rim clockwise. Sample its tangent to direct each
 // crack out of the contact point and away from the play surface.
 const rim=document.createElementNS('http://www.w3.org/2000/svg','path')
 rim.setAttribute('d',profile.edge)
 const length=rim.getTotalLength()
 const at=d=>rim.getPointAtLength((d+length)%length)
 for(const side of [-1,1]){
  const [cx,near,sx,sy]=fit(side,ivoryMask)
  for(let d=range(10,95);d<length;d+=range(106,205)){
   const a=at(d-2),p=at(d),b=at(d+2)
   const end=p.x<125||p.x>1491
   breakAt(cx+(p.x-808)*sx,side*(near+p.y*sy),Math.atan2(side*(a.x-b.x)*sx,(b.y-a.y)*sy),
    end?range(1,1.27):range(.68,1.05),end)
  }
 }
 return {map,draw(depth){
  c.fillStyle='#800000';c.fillRect(-1024,-690,2048,1380)
  for(const branch of paths)paintVein(branch,depth)
  for(const {x,y,r,angle,points,at} of debris){
   if(depth>at)flake(x,y,r*Math.sqrt(depth-at),angle,points)
  }
 }}
}
