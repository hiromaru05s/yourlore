export default `// A fractured crust, seen straight down. Precompute the geology at the display resolution.
vec3 fracture(vec2 p){
 vec2 cell=floor(p),f=fract(p);
 float best=10.,next=10.,id=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
  vec2 k=vec2(x,y);
  vec2 q=k+.5+.87*(vec2(hash(cell+k),hash(cell+k+13.))-.5)-f;
  float h=dot(q,q);
  if(h<best){next=best;best=h;id=hash(cell+k+71.);}
  else next=min(next,h);
 }
 return vec3(sqrt(next)-sqrt(best),id,sqrt(best));
}
void main(){
 vec2 p=(uv-.5)*size/min(size.y,size.x*1.12);
 vec2 q=turn(.42)*p*3.47+vec2(6.77,4.31);
 float fine=fb(q*17.41);
 vec2 warp=vec2(fb(q*1.9),fb(q*2.4+61.))+.23*vec2(fine,fb(q*13.));
 vec3 plate=fracture(q+warp*.38);
 vec3 sub=fracture(q*3.21-warp*.7);
 float grit=fb(q*64.);
 float rock=fb(q*3.6+warp*.7);
 float chip=plate.x+fine*.049+grit*.025;
 float valley=fb(p*2.44+.62*warp+11.5);
 float mask=smoothstep(-.08,.21,valley+.064*rock+.13*abs(p.x))*(.65+.35*smoothstep(.07,.62,abs(p.x)));
 float distance=min(chip,sub.x*.55+.135*(1.-mask)+.016);
 float bevel=bell((chip-.037)*23.)+.44*bell((sub.x-.03)*48.);
 float value=.47+rock*.29+.21*fine+.15*grit+.17*(plate.y-.5);
 value-=bevel*.092+.09*bell(sub.x*127.);
 value+=.068*sign(dFdy(chip))*bevel;
 // R = stone relief, G = cavity, B = cooled rim, A = buried temperature
 float cavity=1.-smoothstep(.002,.013+.041*mask*mask,distance);
 pixel=vec4(value,cavity,exp(-abs(distance)*13.),mask);
}
`
