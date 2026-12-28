// The common opening uses the rightmost 410px of the 3340 × 758 originals.
// All frames terminate at the same two seats, with a shared crossing and counter.
// Crop the existing crossing only. The fallback thumbnails use the new outline.
export function loadRifts(){
 return Promise.all(['ivory','onyx'].map(async skin=>{
  const image=new Image()
  image.src='/art/battlefields/glass03/'+skin+'.webp'
  await image.decode()
  return image
 }))
}

const inner='M286 93 C272 240 150 390 159 584'
const outer='C290 531 365 438 374 320 C384 209 342 126 286 93'
const windowPath = new Path2D(inner+' L186 575 '+outer+'Z')

export function joinRift(c,image,opponent,trim){
 const {grad,fill,stroke,ink,steel,white,profile}=trim
 c.save()

 c.translate(1422,-19);c.scale(.5,.5)
 const chrome=grad(122,76,241,633,['#61758c','#fcffff','#bacddc','#46596f','#8999ac','#f6fcff','#596d81'])
 // Both rails flow out of the field's two fine lines into the rift.
 const fork=profile.id==='orbit'
 const top=fork?'M-64 92 Q-10 76 106 78':'M-160 78 H106'
 const bottom=fork?'C112 616 67 626 8 624':'C97 621 12 634 -100 634 H-160'
 const join=new Path2D(top+' C210 78 260 78 288 93 C347 119 382 211 374 321 C365 443 291 532 186 575 '+bottom)
 stroke(join,white?'#f6fcff':'#0a0c13',7.2)
 stroke(join,steel(-2784,38,-1764,2698),4.2)
 const traceTop=fork?'M-64 100 Q-10 84 106 86':'M-160 86 H106'
 const traceBottom=fork?'M8 616 C64 618':'M-160 626 H-100 C18 626'
 stroke(new Path2D(traceTop+' C203 86 247 87 283 101 '+traceBottom+' 98 608 160 577'),white?'#778b9f9e':'#8ba4c15c',1.88)
 const shoulder=new Path2D('M28 78 C193 78 234 64 290 93 L285 108 C232 80 164 83 28 78 M8 624 Q98 602 161 575 L189 571 Q124 626 8 624')
 fill(shoulder,chrome)
 stroke(new Path2D('M28 78 C193 78 234 64 290 93 M8 624 Q124 626 189 571'),white?'#43516ba6':'#c6e3ff91',1.6)
 // Narrow recessed lip. The painted silver crossing is kept opaque.
 c.save()
 c.clip(windowPath)
 if(opponent){c.translate(0,717);c.scale(1,-1)}
 c.drawImage(image,2930,0,410,758,0,0,410,758)
 c.restore()
 stroke(new Path2D(inner),white?'#53667a':'#b8d5e8',1.6)
 stroke(new Path2D('M186 575 '+outer),chrome,3.6)
 const seat=new Path2D('M159 584 L186 535 202 555 186 597 173 578Z')
 fill(seat,grad(162,550,195,587,['#67798c','#effaff','#758ba0','#243348']))
 const jewel=new Path2D('M186 554 197 569 186 584 175 569Z')
 fill(jewel,'#147692');stroke(jewel,ink,2)
 fill(new Path2D('M186 555 196 569 186 572 176 569Z'),'#70dbee')
 fill(new Path2D('M186 555 186 572 176 569Z'),'#efffff')
 c.restore()
}
