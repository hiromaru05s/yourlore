// The two Twin Moons sleeves use a 400 × 625 print with 15-unit rounded corners.
// Sample just the four arcs, keeping the straight sides free of redundant vertices.
import {writeFile} from 'node:fs/promises';

const rx=15/400, ry=15/625, segments=16;
const outline=[];
for(let corner=0;corner<4;corner++){
  const cx=corner===0||corner===3?1-rx:rx, cy=corner<2?1-ry:ry;
  for(let step=0;step<=segments;step++){
    const angle=(corner+step/segments)*Math.PI/2;
    outline.push([cx+rx*Math.cos(angle),cy+ry*Math.sin(angle)]);
  }
}
await writeFile('client/src/ui/cardStockOutline.json',JSON.stringify(outline.reverse())+'\n');
