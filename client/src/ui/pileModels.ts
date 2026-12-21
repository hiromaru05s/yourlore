import {cardStockShape} from './cardStockShape';
import {sleeveMaterial} from './cosmetics/sleeve';
import {pileCenter,STOCK_THICKNESS} from './readingBoardLayout';
/** Blender furniture mounting and reusable thin, frame-shaped card stock. */
import * as T from 'three';
import { CARD_PADDING } from './cardSurface';

export interface PileModel { group:T.Group; cards:T.Group; top:T.Object3D; }
const RATIO=1/.64;
// CPU-only templates never enter a scene. Instances own their cloned buffers,
// so existing disposal remains safe while triangulation runs only once.
const templates=new Map<boolean,{edge:T.ExtrudeGeometry;face:T.ShapeGeometry;padded:T.PlaneGeometry}>();
function stockGeometry(silver:boolean){
  let template=templates.get(silver);
  if(!template){
    const shape=cardStockShape(RATIO,silver);
    const edge=new T.ExtrudeGeometry(shape,{depth:STOCK_THICKNESS,bevelEnabled:false,curveSegments:4});edge.translate(0,0,-STOCK_THICKNESS/2);
    const face=new T.ShapeGeometry(shape,4),p=face.getAttribute('position'),uv=face.getAttribute('uv');
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)+.5,p.getY(i)/RATIO+.5);
    template={edge,face,padded:new T.PlaneGeometry(1+2*CARD_PADDING,RATIO+2*CARD_PADDING)};
    templates.set(silver,template);
  }
  return template;
}
/** Same 0.64 proportions and authored perimeter as the moving PaperCard.
 * Geometry templates are shared; each instance owns its buffers for disposal. */
export function cardStock(map:T.Texture, face?:T.Texture, edgesOnly=false,silver=!!face):T.Group {
  const g=new T.Group();g.name='card-stock';
  const geometry=stockGeometry(silver),edge=new T.BufferGeometry().copy(geometry.edge);
  const stock=new T.Mesh(edge,[new T.MeshBasicMaterial({visible:false}),new T.MeshStandardMaterial({color:0xccbea5,roughness:.85})]);stock.castShadow=true;stock.receiveShadow=true;g.add(stock);
  const skin=(texture:T.Texture,back:boolean)=>{
    const padded=!back&&!!face;
    const geo=new T.BufferGeometry().copy(padded?geometry.padded:geometry.face);
    const mesh=new T.Mesh(geo,padded?new T.MeshBasicMaterial({map:texture,toneMapped:false,transparent:true,alphaTest:.025}):sleeveMaterial(texture));
    mesh.name=back?'stock-back':'stock-front';
    mesh.position.z=(back?-1:1)*STOCK_THICKNESS/2;if(back)mesh.rotation.y=Math.PI;
    mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);
  };
  if(!edgesOnly){skin(face||map,false);skin(map,true);}return g;
}
/** Shared physical card slots, independent of the equipped Blender furniture. */
export function makePile(count:number,shelf:boolean,sleeve:T.Texture,face?:T.Texture,furniture?:T.Group):PileModel {
  const group=new T.Group(),cards=new T.Group();group.add(cards);
  let top:T.Object3D=new T.Object3D();group.add(top);
  const mount=(shelf?.009:.0088)/.110;
  if(furniture){furniture.position.y=0;group.add(furniture);}
  else {
    const fallback=new T.Mesh(new T.BoxGeometry(shelf?1.52:1.26,mount,shelf?2.08:1.91),new T.MeshStandardMaterial({color:0xd7cbb0,roughness:.7}));
    fallback.position.y=mount/2;fallback.receiveShadow=true;group.add(fallback);
  }
  if(!shelf){
    const n=Math.min(count,20),height=Math.max(0,Math.min(count,40)-1)*STOCK_THICKNESS;
    for(let i=0;i<n;i++){
      // Only the exposed card needs printed faces; buried cards retain physical edges.
      const card=cardStock(sleeve,undefined,i<n-1);card.rotation.x=-Math.PI/2;
      card.position.set(0,pileCenter(1,false)+(n<=1?0:i/(n-1)*height),0);card.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.userData.atelierResting=true;});cards.add(card);top=card;
    }
    if(!n)top.position.y=pileCenter(1,false);
  }else{
    const n=Math.min(count,12),height=Math.max(0,Math.min(count,40)-1)*STOCK_THICKNESS;
    for(let j=0;j<n;j++){
      const card=cardStock(sleeve,j===n-1?face:undefined,!face || j<n-1,true);card.rotation.x=-Math.PI/2;
      card.position.set(0,pileCenter(1,true)+(n<=1?0:j/(n-1)*height),0);
      card.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material])m.userData.atelierResting=true;});cards.add(card);top=card;
    }
    if(!n)top.position.set(0,pileCenter(1,true),0);
  }
  top.userData.restY=top.position.y;
  return {group,cards,top};
}
