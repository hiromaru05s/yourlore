// Follow the engraved edge of the 108 × 168.75 monster. Eight units of
// overscan are for reflected light only, outside the interaction rectangle.
const w=108,h=168.75,pad=8,corner=4
const contour = (inset:number)=>{
  const p=new Path2D()
  p.roundRect(inset,inset,w-2*inset,h-2*inset,corner-inset)
  return p
}
let lip:Path2D,rail:Path2D,inside:Path2D
const arc=(corner-.5)*Math.PI/2,sx=w-2*corner,sy=h-2*corner
const half=sx+sy+2*arc
// The roundRect stroke starts at the top left tangent and advances clockwise.
function position(d:number){
  const reverse=d>=half
  let q=d%half,x=0,y=0
  if(q<sx){x=corner+q;y=.5}
  else if((q-=sx)<arc){
    const a=q/(corner-.5)
    x=w-corner+(corner-.5)*Math.sin(a);y=corner-(corner-.5)*Math.cos(a)
  }else if((q-=arc)<sy){x=w-.5;y=corner+q}
  else{
    const a=(q-sy)/(corner-.5)
    x=w-corner+(corner-.5)*Math.cos(a);y=h-corner+(corner-.5)*Math.sin(a)
  }
  return reverse?[w-x,h-y]:[x,y]
}
export function paintEdge(canvas:HTMLCanvasElement,t:number,dual:boolean){
  lip??=contour(-1);rail??=contour(.5);inside??=contour(2.2)
  if(canvas.width!==248){
    canvas.width=248;canvas.height=370
    canvas.style.left=(-pad/w*100)+'%';canvas.style.top=(-pad/h*100)+'%'
    canvas.style.width=(100+2*pad/w*100)+'%';canvas.style.height=(100+2*pad/h*100)+'%'
  }
  canvas.style.display='block'
  const c=canvas.getContext('2d')!
  c.setTransform(canvas.width/(w+2*pad),0,0,canvas.height/(h+2*pad),0,0)
  c.translate(pad,pad)
  c.clearRect(-pad,-pad,w+2*pad,h+2*pad)
  const angle=2*Math.PI*t/3.65
  const wave=.5-.5*Math.cos(angle*2)
  const d=((angle+.105*Math.sin(2*angle))/(Math.PI*2)%1)*2*half
  function stroke(p:Path2D,thick:number,ink:string|CanvasGradient){
    c.lineWidth=thick;c.strokeStyle=ink;c.stroke(p)
  }
  // A dark seam against the white ground, cobalt under the polished rail,
  // and a narrow luminous boundary against dark art.
  stroke(lip,3.2,'#021330e0')
  stroke(rail,5.5,'#005eff61')
  stroke(rail,3.6,'#0452f4')
  stroke(rail,1.7,'#229dff')
  stroke(inside,.85,'#86cdffaa')
  if(dual)stroke(inside,1.55,'#ffdd88')
  c.save()
  c.lineCap='round'
  for(let i=0;i<2;i++){
    const at=(d+half*i)%(half*2)
    const [x,y]=position(at)
    const falloff=c.createRadialGradient(x,y,0,x,y,55+wave*18)
    falloff.addColorStop(0,'#e7ffff')
    falloff.addColorStop(.17,'#68edff')
    falloff.addColorStop(.51,'#19baffb3')
    falloff.addColorStop(1,'#0076ff00')
    stroke(rail,3.45,falloff)
    stroke(inside,1.25,falloff)
    // Local spill crosses the seam without washing out the whole card.
    const pool=c.createRadialGradient(x,y,0,x,y,14+5*wave)
    pool.addColorStop(0,'#b9fbffcd')
    pool.addColorStop(.28,'#38caff78')
    pool.addColorStop(.67,'#147fff30')
    pool.addColorStop(1,'#006dff00')
    stroke(rail,15,pool)
  }
  // Fine specular strip and the diminishing reflections on its trailing edge.
  for(const [offset,size,width,color] of [
    [-4,18+wave*12,1.75,'#f3ffff'],[-36,14+wave*10,1.35,'#a7fbff'],
    [-56,5+wave*4,1,'#91daff'],[-71,2.4,1,'#87cfff']
  ] as const){
    c.setLineDash([size,half-size])
    c.lineDashOffset=-(d+offset-size/2)
    stroke(rail,width,color)
  }
  c.restore()
}
