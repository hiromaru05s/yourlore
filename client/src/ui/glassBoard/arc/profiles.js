// Geometry is authored once in the lower player's local coordinates.
// The upper surface is its reflection, irrespective of the equipped finish.
export const profiles=[
 {
  id:'arc',name:'月弧',
  edge:'M203 0 H1455 C1566 0 1616 32 1616 125 C1616 239 1526 318 1334 318 H302 C96 318 0 245 0 125 C0 36 55 0 203 0Z',
  rail:'M1342 20 H192 C78 20 20 52 20 126 C20 238 125 298 299 298 H1342',
  trace:'M1342 24 H192 C78 24 24 56 24 126 C24 235 130 294 299 294 H1342',
  ribbons:['M10 123 C12 232 149 286 304 297 C120 296 20 250 10 123Z','M12 119 C25 19 157 20 329 20 C126 15 17 3 12 119Z'],
  gems:[[380,20],[1236,20],[380,298],[1236,298]]
 }
]
for(const p of profiles){
 p.path=new Path2D(p.edge)
 for(const hole of p.holes||[])p.path.addPath(new Path2D(hole))
}

// The same outline drives the socket, air clipping and fracture origins.
// A signed distance texture avoids separate hard-coded equations per field.
export function distanceTexture(profile){
 const canvas=document.createElement('canvas')
 const w=canvas.width=1744,h=canvas.height=446
 const c=canvas.getContext('2d')
 c.translate(64,64);c.fill(profile.path,'evenodd')
 const pixels=c.getImageData(0,0,w,h),a=pixels.data
 const d=new Float32Array(w*h).fill(70)
 for(let i=w;i<d.length-w;i++){
  const k=i*4+3,inside=a[k]>127
  if((a[k-4]>127)!==inside||(a[k+4]>127)!==inside||(a[k-w*4]>127)!==inside||(a[k+w*4]>127)!==inside)
   d[i]=Math.abs(a[k]/255-.5)
 }
 // Axial and diagonal distances to the nearest boundary, either side.
 for(const s of [1,-1]){
  for(let i=s===1?w:d.length-w-1;i>=w&&i<d.length-w;i+=s){
   if(i%w===0||i%w===w-1)continue
   const j=i-s*w
   d[i]=Math.min(d[i],d[i-s]+1,d[j]+1,d[j-1]+1.4142,d[j+1]+1.4142)
  }
 }
 for(let i=0;i<d.length;i++){
  const k=4*i
  a[k]=128+(a[k+3]>127?-2:2)*d[i]
  a[k+3]=255
 }
 c.putImageData(pixels,0,0)
 return canvas
}
