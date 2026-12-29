// The same ridge as the Rift, painted in long overlapping planes. Sky maps
// are baked at viewport size, so the fine outline work is stable at rest.
float edgePaint(float v,float w){return smoothstep(-w,w,v);}
vec3 celSky(vec2 p,float bank,float knots,float lace,float y,float stars,float grain) {
  float x=p.x;
  float h=p.y-.086*sin(4.7*x-.3)+.093*sin(x*2.56-.8)+.071*bank;
  float turn=smoothstep(-.50,.48,x+.09*knots);
  vec3 horizon=mix(vec3(.21,.49,.94),vec3(.53,.28,.89),turn);
  vec3 light=mix(vec3(.45,.87,1.),vec3(.94,.57,.95),turn);
  float spanLight=bell((x-.03)*1.65);
  vec3 sky=mix(vec3(.019,.029,.115),vec3(.065,.10,.29),bell(h*3.6));
  sky+=horizon*(.24*bell(h*4.9)+.08*bell((h+.25)*5.6))*(.53+spanLight);
  // Narrow upper strata turn toward the aperture, interrupted by ink.
  vec2 f=vec2(x*2.,h*7.);
  float curls=cloud(f+vec2(-.35,1.9)+bank*.81);
  float wash=cloud(vec2(x*6.,h*23.)+vec2(10.,2.)+vec2(0.,1.25*curls));
  float split=.026*wash+.059*curls+.003*lace;
  float w=.0011;
  float dist=h+split+.038*sin(x*5.5);
  float g=bell((dist+.018)*6.)*(.75+.42*knots+.25*wash);
  sky+=horizon*.38*g;
  float brush=dist+.05*knots+.008*lace;
  float farCloud=.15+.107*curls+.032*wash+.031*cos(x*6.5);
  float upper=brush+farCloud;
  float lower=-brush+.083+.023*sin(3.7*x)+.066*bank-.014*wash;
  float seam=min(upper,lower);
  float region=edgePaint(seam,w);
  sky+=horizon*(.14*region+.14*edgePaint(seam-.023-.022*wash,w));
  sky+=light*(.36*bell(seam*330.)+.16*bell((brush+.041)*18.))*(.55+.57*curls);
  // Crest and torn silhouettes on the far side of the cloud shelf.
  float fold=dist+.046+.024*sin(x*7.+.4)+.049*curls;
  float stream=fold+.005*wash;
  float streak=abs(stream)-max(.0,.008+.016*wash+.025*curls);
  sky+=light*(.14*edgePaint(-streak,w)+.38*bell((streak+.002)*510.))*edgePaint(curls+.19,.022);
  sky+=light*.25*bell((fold-.041+.025*knots)*175.)*smoothstep(-.14,.25,wash);
  float bankLine=dist-.065-.103*curls-.028*wash-.025*sin(x*11.);
  float b=edgePaint(bankLine,w);
  vec3 lee=vec3(.055,.074,.236)+horizon*(.082+.145*edgePaint(.045-bankLine+.044*wash,w));
  sky=mix(sky,lee,.80*b*bell(bankLine*4.));
  sky+=light*.39*bell((bankLine-.002)*290.)*(.50+.67*wash);
  sky+=horizon*.22*edgePaint(-abs(bankLine-.043)+.008+.022*wash,w)*smoothstep(-.22,.13,bank);
  // Long brush flecks and a little broken dry pigment.
  float fine=cloud(vec2(p.x*11.,dist*123.)+curls);
  sky+=(.12*wash+.095*fine+.19*lace)*horizon*(g+.11);
  sky+=horizon*.15*smoothstep(.19,.216,fine+.55*wash)*bell(dist*5.);
  sky+=vec3(.07,.21,.47)*bell((h+.28+.112*curls)*14.)*max(.0,.38+wash+bank);
  sky*=.49+.43*spanLight;
  sky+=vec3(.81,.90,1.)*(.84*stars+.085*grain);
  return sky;
}
