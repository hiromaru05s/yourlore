// R: bronze, G: crystal and mana channels, B: inset indigo stone.
// Units in the top-down plan are 1/1000 of court height.
export function stone(){
 const tile=document.createElement('canvas')
 tile.width=tile.height=3072
 const c=tile.getContext('2d')
 c.fillStyle='#000';c.fillRect(0,0,3072,3072)
 c.translate(1536,1536);c.scale(1.5,1.5)
 const gold='#f00',blue='#00f',ice='#0f0'
 function path(d,w,ink){
  const p=new Path2D(d)
  c.lineWidth=w||1;c.fillStyle=c.strokeStyle=ink
  if(w)c.stroke(p);else c.fill(p)
 }
 function edge(x,y,a,w,ink){
  const pts=[[x,y-a],[x-a,y],[-x+a,y],[-x,y-a],[-x,-y+a],[-x+a,-y],[x-a,-y],[x,-y+a]]
  path('M'+pts.join('L')+'Z',w,ink)
 }
 function mirror(f){
  for(const x of [-1,1])for(const y of [-1,1]){
   c.save();c.scale(x,y);f();c.restore()
  }
 }
 function setting(x,y,r){
  c.save();c.translate(x,y);c.scale(r/32,r/32)
  path('M-29 0L0 -44 29 0 0 44Z',0,blue)
  path('M-29 0L0 -44 29 0 0 44Z M-19 0L0 -31 19 0 0 31Z',3,gold)
  path('M-15 0L0 -25 15 0 0 25Z',0,ice)
  path('M-15 0L0 -6 15 0 0 6Z',1.1,blue)
  c.restore()
 }
 // The two long scoring rails meet the boundary posts at four cut corners.
 edge(762,441,131,51,blue)
 for(const off of [-28,-22,22,28])edge(762+off,441+off,131+.59*off,off%4===0?3:2,gold)
 edge(762,441,131,4,ice)
 edge(715,394,103,2,gold)
 edge(837,516,174,6,blue)
 edge(837,516,174,3,gold)
 path('M-753 0H753',5,gold)
 path('M-753 0H753',2,ice)
 mirror(()=>{
  for(let j=1;j<16;j++){
   const y=j*19
   path('M744 '+y+'h'+(j%5===0?15:7),j%5===0?3:1.7,gold)
   path('M779 '+y+'h'+(j%5===0?-15:-7),j%5===0?3:1.7,gold)
  }
  for(let j=1;j<33;j++){
   const x=j*19
   path('M'+x+' 423v'+(j%5===0?15:7),j%5===0?3:1.7,gold)
   path('M'+x+' 459v'+(j%5===0?-15:-7),j%5===0?3:1.7,gold)
  }
  path('M811 306V188L790 167H658L608 117H447',3,gold)
  path('M811 236L796 221H686L658 193H514',1.8,gold)
  path('M0 346H373L422 297H592L645 244V161',2.5,gold)
  path('M0 339H370L419 290H589L638 241V162',1.3,gold)
  path('M82 0H688L716 28V74L692 98H139L100 59',2,gold)
  path('M782 344L654 472 608 472 645 438 760 323 782 299Z',0,blue)
  path('M782 344L654 472 608 472 645 438 760 323 782 299Z',3,gold)
  path('M761 338L651 448',5,ice)
  c.save();c.translate(697,376);c.rotate(.7854)
  setting(0,0,38);c.restore()
  setting(638,167,13)
 })
 for(const side of [-1,1]){
  setting(side*762,150,21);setting(side*762,-150,21)
  c.save();c.scale(side,side)
  path('M0 442V349L58 291V238L0 206 -58 238V291L0 349',2.3,gold)
  path('M0 210V446',2,ice)
  setting(0,441,31)
  c.restore()
 }
 // Sparse four-point inlay inspired by the bookmark badge.
 path('M0 -198L36 -121 152 0 36 121 0 198 -36 121 -152 0 -36 -121Z',2,gold)
 path('M0 -165Q16 -19 129 0Q16 19 0 165Q-16 19 -129 0Q-16 -19 0 -165Z',0,blue)
 path('M0 -165Q16 -19 129 0Q16 19 0 165Q-16 19 -129 0Q-16 -19 0 -165Z',3,gold)
 setting(0,0,27)
 return tile
}
