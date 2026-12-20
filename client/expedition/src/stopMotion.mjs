// Individual scenes use one quadrant of a painted atlas. Draw in the
// illustrator's local coordinates so lights stay attached at every crop.
const order=['forge','rest','heal','rune','observe','treasure','town','casino'];
const {sin,cos,PI}=Math;
export function stopBackdrop(layer,stop){
  const i=order.indexOf(stop);
  layer.style.backgroundImage='url(/art/expedition/'+(i<4?'workshop':'quarter')+'.webp)';
  layer.style.backgroundSize='200.6% 201%';
  layer.style.backgroundPosition=(i%2?'99.8%':'0.2%')+' '+(i%4>=2?'99.8%':'0.2%');
}
function light(c,x,y,r,color,alpha){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color+'00');
  c.save();c.globalAlpha=alpha;c.globalCompositeOperation='screen';
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function flame(c,t,x,y,w,h){
  const gust=sin(t*4.8)+.4*sin(9*t);
  light(c,x,y,h*2.5,'#ff832e',.26+.085*gust);
  c.save();c.translate(x,y);
  for(let i=0;i<3;i++){
    const k=t*7+i*1.7, height=h*(1-.23*i)*(.93+.15*sin(k)), tip=w*gust*.68;
    c.fillStyle=['#fa7621a6','#ffad3fcd','#fff1b8'][i];
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w,0,-w,-height*.48,tip,-height);
    c.bezierCurveTo(tip*.3,-height*.53,w*1.6,-height*.32,0,0);
    c.fill();w*=.69;
  }
  c.restore();
}
function hearth(c,t,smith){
  const x=smith?766:726, y=smith?197:386;
  // One branching silhouette. Neighbouring tongues share a moving base.
  const sway=5*sin(4*t)+3*sin(6.7*t);
  light(c,x,y-25,118,'#ff7739',.17+.03*sin(7*t));
  c.save();c.translate(x,y);c.globalCompositeOperation='screen';
  for(let i=0;i<3;i++){
    const a=t*5.3+i*.9, h=(smith?69:80)*(1-i*.26)*(1+.11*sin(a)+.08*cos(a*1.63));
    const l=.44*h+7*cos(1.43*a), r=.47*h+9*sin(1.21*a);
    c.fillStyle=['#f668187d','#ff902067','#ffd47391'][i];
    c.beginPath();c.moveTo(-33,0);
    c.bezierCurveTo(-42,-13,-24,-l+19,-32+sway,-l);
    c.quadraticCurveTo(-12,-l+9,-17,-16);
    c.bezierCurveTo(-18,-h*.53,12+sway,-h*.69,sway,-h);
    c.bezierCurveTo(23+sway,-h*.65,1,-h*.59,14,-19);
    c.quadraticCurveTo(12,-r+3,27+sway,-r);
    c.bezierCurveTo(21,-r+12,44,-15,33,0);
    c.quadraticCurveTo(0,-5,-33,0);c.fill();
    c.scale(.74,.9);
  }
  c.restore();
  for(let i=0;i<20;i++){
    const age=(t*(.38+i%4*.07)+i*.317)%1;
    c.globalAlpha=sin(age*PI)*.95;c.fillStyle='#ffcd7c';
    c.fillRect(x+sin(i*12)*35+age*17*sin(i+t*4),y-age*(90+i*4),1.25,2.4);
  }
  c.globalAlpha=1;
  if(smith){
    const hot=612+48*sin(t*1.63);
    c.save();c.translate(hot,257-(hot-590)*.05);c.scale(1,.22);
    light(c,0,0,95,'#ff9c32',.75);light(c,0,0,38,'#fffda5',.58);c.restore();
  }else{
    light(c,656,357,146,'#ff993e',.16+.05*sin(t*5));
    // A few tousled strands above the hood catch the updraft.
    for(let i=0;i<4;i++){
      const u=i*7;
      c.fillStyle='#292633';
      c.fill(new Path2D(`M${531+u} 206 q-4 -14 ${-13+5*sin(t*3+i)} ${-11+4*cos(t*3+i)} q15 1 19 13Z`));
    }
  }
}
function fountain(c,t){
  for(let i=0;i<18;i++){
    const u=(t*(.85+.1*(i%5))+i*.315)%1;
    const x=752-i%7*4-42*u,y=119+99*u*u;
    c.strokeStyle='#f5fff5';c.lineWidth=1.8;c.globalAlpha=.64*sin(u*PI);
    c.beginPath();c.moveTo(x,y);c.lineTo(x-3,y+14*u);c.stroke();
    c.fillStyle='#d7f0ed';c.fillRect(632+(i*17)%23,231+98*u,1,13);
  }
  for(let i=0;i<3;i++){
    const u=(t*.85+i/3)%1;
    c.beginPath();c.ellipse(700,218,u*56,u*7,0,0,PI*2);
    c.globalAlpha=1-u;c.stroke();
  }
  light(c,700,218,48,'#cef9ff',.16+.08*sin(t*4));
}
function night(c,t){
  for(let i=0;i<27;i++){
    const x=594+(i*107)%238, y=14+(i*23)%143;
    const b=.5+.5*cos(t*2+i*91);
    c.globalAlpha=.82*b;c.fillStyle='#e6f5ff';c.fillRect(x,y,1.6,1.6);
  }
  const u=(t%7)/1.3;
  if(u<1){
    const x=749-203*u,y=44+93*u;
    c.globalAlpha=sin(u*PI);
    const tail=c.createLinearGradient(x,y,x+86,y-39);
    tail.addColorStop(0,'#fff5cc');tail.addColorStop(1,'#fff5cc00');c.fillStyle=tail;
    c.fill(new Path2D(`M${x} ${y} l86 -39 -83 40Z`));
  }
}
function vault(c,t){
  for(let i=0;i<45;i++){
    const x=321+i*31%160+sin(i+t)*13,y=312+(i*47)%160;
    c.fillStyle='#d3e3ca';c.globalAlpha=.25+.21*cos(t*2+i);
    c.fillRect(x,y,6+13*sin(i+t),1);
  }
  for(const [x,y,d] of [[668,231,0],[705,260,2],[627,265,4],[679,358,6]]){
    const f=Math.pow(.5+.5*cos(t*1.7+d),11);
    light(c,x,y,17,'#ffdc77',f);
    c.globalAlpha=f;c.fillStyle='#fff5b2';
    c.fill(new Path2D(`M${x} ${y-11*f} l1 ${10*f} 7 1 -7 1 -1 ${10*f} -1 ${-10*f} -7 -1 7 -1Z`));
  }
}
function town(c,t){
  const rope=[[463,96,492,114],[497,119,522,137],[528,142,558,158],[560,160,588,176],[591,178,613,190],[616,191,639,201]];
  rope.forEach(([x,y,u,v],i)=>{
    const w=5*sin(3*t-.65*i)+2*sin(6.5*t-i);
    c.fillStyle=['#803e39','#363746','#ce874d'][i%3];
    c.fill(new Path2D(`M${x} ${y} L${u} ${v} Q${u-4} ${v+7} ${x+6+w} ${y+(50-3*i)+w*.5}Z`));
  });
  light(c,816,176,42,'#ffc56c',.48+.12*cos(4*t));
  light(c,529,343,75,'#ffb04b',.13+.08*sin(t*3.2));
}
export function paintStop(c,t,type){
  c.save();c.scale(1000/836,562/470);
  if(type==='forge'||type==='rest')hearth(c,t,type==='forge');
  if(type==='heal')fountain(c,t);
  if(type==='observe')night(c,t);
  if(type==='treasure')vault(c,t);
  if(type==='town')town(c,t);
  if(type==='casino')flame(c,t,616,76,10,43);
  if(type==='rune'){
    flame(c,t,600,64,8,38);
    const a=t*.85;
    light(c,487+54*cos(a)+9*sin(a),230+28*sin(a),28,'#ffdb78',.7);
    light(c,670+43*cos(-a),214+19*sin(-a),23,'#ffca64',.62);
  }
  c.restore();
}
