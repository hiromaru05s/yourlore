import * as T from 'three';
import outline from './cardStockOutline.json';
/** The default sleeve has an arched crown. An exposed silver print instead
 * has a 13/400 corner radius, also used by the draw bevel. */
export function silverStockShape(width:number,height:number):T.Shape {
 const x=width/2,y=height/2,r=width*13/400,s=new T.Shape();
 s.moveTo(-x+r,-y);
 s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
 s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);
 s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
 s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
 return s;
}
export function cardStockShape(ratio:number,silver=false):T.Shape {
 if(silver)return silverStockShape(1,ratio);
 const points=outline.map(([x,y])=>new T.Vector2(x-.5,(.5-y)*ratio));
 return new T.Shape(points);
}
