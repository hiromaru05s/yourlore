// A back-view walk, in local coordinates centred on the floor. Each boot
// stays on its own footprint through stance, then rolls heel, toe and ankle.
const {sin,cos,PI}=Math;
const ink='#131f32';
function cel(c,path,fill,stroke,width=1){
  const p=new Path2D(path);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);}
}
// A stride is two steps. The path ends at the balustrade after sixteen.
const strides=8;
function location(cycle){
  const u=Math.max(0,Math.min(1,cycle/strides));
  const progress=u*(1.28-.28*u);
  return {x:844-83*progress,y:495-35*progress,scale:.64-.18*progress};
}
function footprint(cycle,side,center){
  const offset=side===1 ? .5 : 0;
  const u=cycle+offset, contact=Math.floor(u)-offset+.27;
  const from=location(contact),to=location(contact+1);
  const f=Math.max(0,(u%1-.54)/.46), ease=f*f*(3-2*f);
  const lift=sin(PI*f)*Math.min(1,(from.x-to.x)/5);
  const x=from.x+(to.x-from.x)*ease+side*(6*(from.scale+(to.scale-from.scale)*ease)+lift);
  const ground=from.y+(to.y-from.y)*ease;
  return {side,lift,x:(x-center.x)/center.scale,y:(ground-center.y)/center.scale};
}
function foot(c,step,hip){
  const {side,lift,x,y:ground}=step;
  const y=ground-lift*10;
  const knee=side*9-2*lift+hip;
  c.save();
  c.fillStyle='rgba(17,22,35,'+(.6-.46*lift)+')';
  c.beginPath();c.ellipse(x-2,ground,10,2.5,0,0,2*PI);c.fill();
  cel(c,`M${knee-8} -68 L${knee+7} -68 L${x+5} ${y-10} L${x-6} ${y-10}Z`,'#202334',ink);
  c.translate(x,y);c.rotate(-.29*lift);
  cel(c,'M-7 -24 L6 -24 L5 -9 Q8 -3 6 0 L-11 0 Q-14 -4 -7 -6 L-5 -10Z','#493633','#191f2b',1.5);
  cel(c,'M-6 -20 L3 -21 L3 -10 L-4 -6 L-3 -14Z','#36282b');
  cel(c,'M-11 -1 H6 L6 1 H-11Z','#171c28');
  if(lift>.05){
    c.scale(1,lift);
    cel(c,'M-8 -2 Q-7 -12 1 -12 Q7 -11 6 -2 Q2 3 -8 -2Z','#29252c','#70523f',1.2);
    cel(c,'M-6 -5 L4 -6',null,'#4b3b37',1.2);
  }
  c.restore();
}
function bookmark(c,t){
  const edge=[],lower=[];
  let x=11,y=3;
  for(let j=0;j<=28;j++){
    const f=j/28, angle=.59*sin(7*f-t*3.9)+.19*sin(t*2.2-2*f)-.12;
    const h=(2.3-f)*(.83+.23*cos(angle*4));
    edge.push(x,y-h);lower.unshift(x,y+h);
    x+=2.2*cos(angle);y+=2.2*sin(angle);
  }
  cel(c,'M'+edge.join(' ')+' L'+lower.join(' ')+'Z','#edb878','#9d643e',.5);
  cel(c,'M'+edge.join(' '),null,'#ffe6ac',.95);
}
function cloak(c,t,phase,bob,hip,pace){
  const wind=sin(t*2.43-.5)*3+sin(t*3.53)*1.6;
  const sway=sin(phase-.97)*4*pace-hip;
  const left=-43+sway+wind, right=49+sway+wind, center=sway+wind*.6;
  const l=-37-bob+sin(phase-1.2)*5*pace, r=-35-bob-sin(phase-1.2)*6*pace;
  c.save();
  c.translate(hip*.34,bob);
  const hem=`M${left} ${l} q7 -3 17 4 Q${center-21} -22 ${center-9} -30 C${center+8} -39 ${right-22} ${r+16} ${right} ${r}`;
  cel(c,hem+` Q${center} -9 ${left} ${l}Z`,'#152234',ink);
  const shape=hem+` C${right-8} -78 31 -126 19 -149 Q0 -168 -20 -146 C-30 -118 ${left+9} -93 ${left} ${l}Z`;
  cel(c,shape,'#273a59',ink,1.8);
  c.save();c.clip(new Path2D(shape));
  cel(c,`M-15 -144 Q-10 -109 ${left+10} -24 L${left+20} -17 L-7 -84 Q-12 -65 ${center-8} -18 L${center+5} -16Z`,'#1f304d');
  cel(c,`M15 -146 Q5 -114 ${right-27} -23 L${right-13} -20 Q22 -98 15 -146Z`,'#1e2c46');
  cel(c,`M-4 -120 Q8 -81 ${center+18} -41 L${center+5} -59Z`,'#324461');
  cel(c,`M-22 -139 Q-27 -96 ${left-4} -27 L-72 -30 L-20 -153Z`,'#40516c');
  cel(c,`M18 -151 Q35 -90 ${right+2} -30 L85 -27 L25 -155Z`,'#d89f69');
  c.translate(0,-4);
  cel(c,hem,null,'#ae7543',4);c.translate(0,-1.6);cel(c,hem,null,'#e2ae6a',1);
  c.restore();
  // Stabilise the gaze in world space. Roll about the neck, never the feet.
  const roll=.008*sin(phase-.6)*pace+.009*sin(.85*t)*(1-pace);
  c.save();
  c.translate(-hip*.25,-148-bob*.25);
  c.rotate(roll);
  c.translate(0,148);
  cel(c,'M-22 -144 Q-10 -163 0 -164 L24 -144 Q11 -135 3 -128 L-5 -133Z','#172944',ink);
  cel(c,'M-22 -144 Q-2 -138 4 -134 L19 -144 L3 -130Z','#354561');
  cel(c,'M-20 -157 Q-13 -188 -4 -191 Q7 -198 15 -178 L22 -158 Q19 -150 6 -147 L1 -143 Q-16 -148 -20 -157Z','#233653',ink,1.5);
  cel(c,'M-19 -157 Q-13 -186 -4 -190 Q-10 -174 -6 -166 L4 -159Z','#304562');
  cel(c,'M-15 -156 Q-7 -161 7 -155 L17 -156 Q10 -149 0 -149Z','#18263e');
  cel(c,'M2 -192 Q14 -192 21 -159',null,'#d2955f',1.2);
  c.restore();
  c.save();c.translate(22+1.2*sin(phase+.7),-92+2.4*sin(phase+.5));c.rotate(-.14+.072*sin(phase-.7));
  cel(c,'M-10 -17 L10 -17 L12 15 L-8 18Z','#674230','#1b2536',2);
  cel(c,'M-8 -16 L-5 -16 L-3 16 L-7 16Z','#c38952');
  cel(c,'M-4 -13 L7 -13 L9 12 L-2 14Z',null,'#9e6941',1);
  cel(c,'M9 -6 L16 -3 L14 9 L9 10Z','#29283a',ink);
  bookmark(c,t);
  c.restore();c.restore();
}
export function walk(c,t){
  const cycle=Math.min(strides+.55,t/1.58+.026*sin(1.6*t));
  const phase=cycle*2*PI, center=location(cycle), travel=(center.scale-.46)/.18;
  const pace=Math.max(0,Math.min(1,(strides+.55-cycle)*1.25));
  const hip=-2.6*sin(phase-.21)*pace;
  const bob=1.65*cos(2*phase-.66)*pace+.95*sin(1.7*t)*(1-pace);
  c.save();
  c.translate(center.x,center.y);
  c.scale(center.scale,center.scale);
  c.lineJoin='round';c.lineCap='round';
  c.save();
  // Low evening sun projects a long, shallow shadow down the diagonal flagstones.
  c.transform(1,.045,2.85+.12*travel,-.45,0,0);
  c.globalAlpha=.72;
  cel(c,`M-14 3 L-10 -16 L${hip-41} -30 L${hip-21} -144 L${hip-11} -151 Q${hip-26} -195 ${hip+4} -191 Q${hip+19} -184 ${hip+16} -146 L${hip+49} -31 L14 -17 L14 3Z`,'#132234');
  c.restore();
  cel(c,'M-46 7 L-8 -6 Q10 -5 14 1 L-3 6 L-64 14Z','#1a243989');
  const feet=[-1,1].map(side=>footprint(cycle,side,center));
  feet.sort((a,b)=>a.y-b.y);
  for(const step of feet)foot(c,step,hip);
  cloak(c,t,phase,bob,hip,pace);
  c.restore();
}
