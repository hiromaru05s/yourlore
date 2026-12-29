uniform sampler2D cloudMap;
uniform sampler2D flowMap;

uniform float t;
uniform vec3 eyeShift;
uniform sampler2D field;
uniform float bankTurn;
uniform vec2 anchor;

// Two coordinates follow the Milky Way. The plasma, the knots of stars
// and the near brush strokes have independent travel times.
vec3 milkyWay(vec2 st,float seconds){
  float along=.5*(1.+st.x-st.y);
  float axis=.92+.38*bell((along-.538)*4.16);
  float crossway=st.x+st.y-axis+.078*(1.-smoothstep(.23,.70,st.x));
  if(abs(crossway)>.44)return vec3(0.);
  float g=along*7.6;
  vec2 p=vec2(g,crossway*4.4);
  vec4 mist=texture(flowMap,(p-vec2(.322*seconds,.021*seconds))*.51);
  vec4 farMist=texture(flowMap,(p-vec2(.194*seconds,0.))*.29);
  float curl=(mist.g-.5)*.074+(farMist.r-.5)*.119;
  float lane=crossway+curl+.024*sin(7.2*along+seconds*.38);
  float arm=bell(lane*10.);
  float strength=.43+.76*mist.r+.42*farMist.b;
  vec3 glow=mix(vec3(.125,.24,.74),vec3(.26,.79,1.),arm);
  vec3 c=glow*(.20*arm+.16*bell(lane*4.6))*strength;
  // A travelling dark lane lets the star-forming knots stay legible
  // against the bright static upper arm, even behind the large crystal.
  float ridge=lane+.046*sin(1.87*g-.72*seconds)+.029*(farMist.a-.5);
  float cloudLight=mist.r*.74+farMist.b*.55;
  float lightBand=smoothstep(.62,.84,cloudLight);
  c+=vec3(.23,.49,.85)*lightBand*bell(ridge*9.);
  c-=vec3(.105,.223,.33)*bell(14.*(ridge-.056))*(1.-lightBand);
  float tip=abs(ridge+.026*mist.a);
  float strand=1.-smoothstep(.002,.005,tip);
  c+=vec3(.81,.947,1.)*strand*lightBand*.42;
  float n=(mist.g-.50)*.048+(.5-farMist.g)*.11;
  float core=lane+.033*sin(g*1.8-seconds*.56)+n;
  float seam=abs(core)-.018*(.42+mist.r);
  c+=vec3(.19,.57,.92)*(.20*bell(core*26.)+.14*(1.-smoothstep(-.003,.003,seam)))*strength;
  float px=max(.0007,1.58/size.y);
  for(int i=0;i<4;i++){
    float a=float(i);
    float head=fract(seconds*(.076+.014*a)+.251*a)*1.42-.19;
    float lag=head-along;
    float tail=smoothstep(-.001,.019,lag)*(1.-smoothstep(.02,.235,lag));
    float z=crossway+(a-1.5)*.054+.032*sin(1.48*g-.65*seconds+a*4.2)+.023*sin(3.*g-.57*seconds+a);
    float width=px*(.8+.38*a)*tail;
    float streak=1.-smoothstep(width*.23,width+px,abs(z));
    vec3 rgb=i==1?vec3(1.,.78,.42):vec3(.42,.91,1.);
    c+=rgb*(tail*(.72*streak+.26*bell(z*61.))+.77*bell(lag*162.)*bell(z*110.));
    vec2 q=vec2(along-seconds*(.038+.008*a),z)*vec2(28.,27.);
    vec2 id=floor(q)+a*21.;
    vec2 d=fract(q)-.18-.64*vec2(hash(id+32.),hash(id-17.));
    float spark=pow(hash(id+5.),3.)*bell(z*10.)*bell(length(d)*14.);
    c+=rgb*spark*(.71+.68*cos(3.*seconds+id.x*11.));
  }
  return c*(1.-smoothstep(.255,.43,abs(crossway)));
}


// Wisps follow the same diagonal as the large painted cloud crests.
// Broken silhouettes let the original negative space show through.
vec3 stratus(vec3 sky,vec2 s,float t){
  float d=s.y-skyline(s.x);
  float ar=size.x/size.y;
  float offset=.012*eyeShift.x-1.6*gaze.x;
  float rose=smoothstep(.53,.96,s.x);
  vec3 rim=mix(vec3(.24,.59,1.),vec3(1.,.62,.81),rose);
  for(int i=0;i<2;i++){
    float k=float(i);
    float x=(s.x-.5)*ar/(1.67-.42*k)+offset*(1.+k)+t*(.007+.009*k)+.66*k;
    // Two cloud shelves fly past the line of sight. Their footprints
    // keep a fixed scale; their relative phase changes on each arc.
    x+=(.28+.62*k)*path.x;
    float rise=(.27+.55*k)*path.y;
    float v=.61+(d+rise-.066*k)*2.45+.028*sin(12.*x+k);
    if(v<.29 || v>.73) continue;
    vec4 c=texture(cloudMap,vec2(x,v));
    float opening=smoothstep(.37,.81,s.x)+.26*bell((s.x-.315)*9.);
    float alpha=c.a*smoothstep(.29,.45,v)*(1.-smoothstep(.62,.73,v));
    float light=smoothstep(.42,.78,c.r);
    vec3 bank=mix(vec3(.047,.065,.216),rim*.52,light)+c.rgb*vec3(.04,.045,.12);
    float scattering=min(1.,length(path.zw)*3.5);
    {
      vec3 accent=mix(vec3(.27,.72,1.),vec3(1.,.64,.79),rose);
      bank+=accent*scattering*(.056+.32*light*light);
      opening+=.52*scattering*bell((s.x-.59)*4.);
    }
    sky=mix(sky,bank,min(.94,alpha*opening*(.32+.35*k+.18*scattering)));
  }
  return sky;
}
void main(){
  vec2 screen=vec2(uv.x,1.-uv.y);
  vec2 local=(screen-anchor)*size/span;
  float ar=size.x/size.y;
  vec2 win=min(vec2(1.),vec2(ar*9./16.,16./(9.*ar)));
  vec2 st=(screen-.5)*win*.926+vec2(.5+.18*(1.-win.x),.5+.075*(1.-win.y));
  st+=win*(.020*eyeShift.xy-1.75*gaze+vec2(.0034*sin(t*.097),.003*cos(t*.13)));
  vec2 drift=vec2(.003*sin(t*.083),.002*cos(t*.13))-gaze*vec2(2.,-2.);
  vec2 space=(uv-.5)*(.942-.052*eyeShift.z)+.5+vec2(eyeShift.x,-eyeShift.y)*.023*span/size;
  vec3 body=texture(field,1.-abs(1.-abs(space+drift))).rgb;
  vec3 sky=nightSky(screen,eyeShift.xy,local,t,bankTurn);
  vec3 stream=milkyWay(st,t);
  {
    // Key light moves behind the window as the line of sight crosses
    // the gas. Use the painted dust lanes to shape the passing light.
    vec2 direction=normalize(path.zw+vec2(.00001,.0));
    float travel=dot(local,direction);
    float strength=smoothstep(.015,.245,length(path.zw));
    float scattering=bell(3.2*(travel+.21));
    vec3 lit=max(sky-vec3(.115,.108,.16),vec3(0.));
    sky+=strength*(scattering*.50*lit+.36*stream);
  }
  sky+=stream*(.09+.25*smoothstep(.21,.5,screen.x));
  sky=celGrade(sky,body);
  // The rose-lit near bank stays in front of the drifting mist. Use its
  // own painted edge, which also keeps the occlusion aligned on camera turns.
  float edge=smoothstep(.023,.086,sky.r-sky.g+.049*sky.b);
  float nearBank=smoothstep(.6,.711,st.x)*(1.-smoothstep(.828,.919,st.x));
  float front=nearBank*smoothstep(.66,.719,st.y)*smoothstep(.115,.305,sky.r);
  float rim=front*edge;
  vec3 mist=stratus(sky,screen,t);
  pixel=vec4(mix(mist,sky,min(1.,.52*front+.61*rim)),rim);

}
