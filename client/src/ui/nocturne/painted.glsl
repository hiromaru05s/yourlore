uniform sampler2D vein, firmament;
uniform vec3 position;
float aa(float x,float width) { return smoothstep(-width,width,x); }
float stripe(float d,float halfWidth,float width){return 1.-aa(abs(d)-halfWidth,width);}
vec3 opMemory(vec2 p, float cut,vec3 n,float margin,float radius){
  vec2 pos=p;
  // The record lies behind the polished surface.
  pos+=.105*n.xy*(1.-step(.5,cut));
  if(cut>.5)pos=pos*(.89+.06*margin)-n.xy*.073;
  vec2 uv=pos*vec2(style.w==3.?.454:.42,.412)/style.z+vec2(.5);
  if(style.w==3.)uv.x+=.025*pos.x*pos.x*pos.x;
  if(style.w>=5.)uv+=vec2(-.086,-.012);
  if(windowUV.z>0.)uv=windowUV.xy+pos*windowUV.z*vec2(1.,float(textureSize(art,0).x)/float(textureSize(art,0).y));
  // Dispersion is confined to the very last millimetres of the face.
  vec3 pigment=texture(art,uv).rgb;
  vec2 fringe=(.0021*radius+.010*step(.5,cut))*(p+.57*n.xy);
  pigment.rb=vec2(texture(art,uv+fringe).r,texture(art,uv-fringe).b);
  float y=dot(pigment,vec3(.24,.66,.10));
  float zones=.11+.19*smoothstep(.20,.248,y)+.18*smoothstep(.38,.43,y)+.21*smoothstep(.55,.62,y)+.18*smoothstep(.75,.805,y);
  vec3 dye=mix(vec3(y),pigment,1.11)+.19*(zones-y);
  float sun=smoothstep(.16,.78,y);
  dye*=mix(vec3(.67,.77,1.03),vec3(1.02,1.00,.96),sun);
  dye+=vec3(.032,.046,.108)*(1.-sun);
  return dye;
}
// The large planes are the drawing. Only the lit face of a narrow
// reflection can reveal a mineral inclusion. No full-face sheen.
vec3 paintedGlass(vec3 n,vec3 ray,vec2 screen,float d,float side){
  vec2 p=local;
  float time=air.x;
  float px=clamp(max(length(dFdx(p)),length(dFdy(p))),.0006,.1);
  float w=max(fwidth(d)*.63,.0006);
  float nearFace=clamp(style.x*1.48,0.,1.);
  bool record=style.w>=0.;
  bool primary=record && style.w<9.;
  float dx=dot(p,vec2(.84,.54));
  float dy=dot(p,vec2(-.54,.84));
  float sway=.38*ray.x-.19*ray.y+.068*sin(.68*time);
  float a=dx+sway;
  float light=dot(n,normalize(vec3(.65,-.35,-.68)));
  float cold=aa(.2+.53*p.y-.46*p.x-.14*n.x,.07);
  float hit=aa(dot(ray.xy,vec2(.67,-.69))-.076+.12*p.y,.04);
  vec3 ink=vec3(.035,.054,.186);
  vec3 cobalt=vec3(.12,.245,.635);
  vec3 indigo=vec3(.172,.14,.442);
  vec3 sky=vec3(.303,.612,.986);
  vec3 ice=vec3(.40,.947,1.);
  vec3 lilac=vec3(.686,.559,.998);
  vec3 milk=vec3(.93,1.,1.);
  vec3 opaline=mix(lilac,ice,cold);
  float k=aa(.08-light+.18*ray.y,.035);
  float rim=1.-aa(d/w-(primary?1.92:.95),.73);
  float pen=1.-aa(d/w-(primary?3.93:1.84),.81);
  float lit=aa(.47+cos(dx*3.8+dy*2.7+.50*time+.94*ray.z)-.35*k,.13);
  vec3 color;
  if(side<.5){
    // The two inner shadow shapes meet in an asymmetric cut before the image.
    float right=aa(.009+.229*p.x-.06*p.y-d,w);
    float lower=aa(.035+.179*p.y-.069*p.x-d,w);
    float left=aa(.044-.118*p.x+.050*p.y-d,w);
    float facet=max(max(right,lower),left);
    float sliver=aa(.035+.09*p.y+.037*p.x-d,w);
    float bevel=aa(.02-.092*p.y+.061*p.x-d,w);
    float depth=aa(.31-.25*p.y-d,w);
    color=mix(ink,indigo,hit);
    color=mix(color,cobalt,.57*aa(a+.25-.09*p.y,px));
    color=mix(color,vec3(.34,.26,.674),.62*depth);
    if(record){
      vec3 original=opMemory(p,side,vec3(0.),d,0.);
      float y=dot(original,vec3(.24,.66,.10));
      vec3 pigment=mix(vec3(y),original,1.09);
      float band=.11+.19*aa(y-.22,.015)+.21*aa(y-.42,.022)+.23*aa(y-.62,.027)+.18*aa(y-.82,.03);
      pigment+=.22*(band-y);
      vec3 artColor=mix(pigment*vec3(.93,.965,1.05),pigment,smoothstep(.30,.64,y));
      color=mix(color,artColor,.922*nearFace);
    }
    vec3 shadow=mix(indigo,cobalt,cold);
    color=mix(color,color*vec3(.57,.58,.80)+shadow*.42,facet);
    color=mix(color,sky,.36*left+.22*lower);
    color=mix(color,lilac,.51*bevel);
    color=mix(color,opaline,.52*sliver);
    float lowerPlane=aa(.118+.147*p.y-.109*p.x-d,w);
    float glint=aa(.04+.11*p.y+.027*p.x-d,w);
    float window=1.-aa(d-.33,w);
    // The front is protected: hard foreshortened slashes terminate before the faces.
    float body=aa(a+.79+.17*dy,px)*aa(-.555-a-.02*dy,px)*aa(-.075-dy,.014);
    float fine=stripe(a+.48+.073*dy,.017,.65*px)*aa(-.26-dy,px);
    float wing=aa(a-.51+.213*dy,px)*aa(.718-a-.066*dy,px)*aa(dy-.12,px);
    float part=stripe(a-.405+.124*dy,.012,px)*aa(dy-.35,px);
    float mask=style.w==1.?smoothstep(.55,.798,length(p*vec2(.95,1.16))):1.;
    color=mix(color,milk,(body*.31+fine*.57+wing*.28+part*.55)*mask);
    color=mix(color,mix(sky,ice,glint),.33*lowerPlane*window);
    color=mix(color,ice,.34*glint);
    // Two clipped shafts catch the edge as it rotates.
    float shaft=a+.82*sin(time*.526+ray.x*.64)-.12*dy;
    float catchA=stripe(shaft,.079+.038*dy,px)*facet;
    float catchB=stripe(shaft-.133,.012,px)*facet;
    float ridge=stripe(d-.048-.069*p.y-.032*p.x,.0039,w)*aa(.72-abs(a),px);
    vec3 mineral=texture(vein,p*.412+.5+.033*n.xy).rgb;
    float fleck=aa(mineral.g-.46,.027)*sliver;
    float spark=aa(mineral.r-.43,.01)*bevel;
    color=mix(color,milk,.56*catchA+.78*catchB);
    color=mix(color,vec3(1.,.823,.56),.79*spark);
    color=mix(color,milk,min(1.,.38*fleck+.96*ridge));
    // A cast edge breaks up the long blue plane near the foot.
    float slash=aa(-.053-dx-.42*dy,px)*aa(d-.026,w);
    float stepLight=aa(.09+.15*dx-.08*dy-d,w);
    color=mix(color,indigo,.42*glint*slash);
    color=mix(color,sky,.28*stepLight*aa(a+.13,px));
    float tip=aa(d-.014,w)*aa(.072-d+.071*dx,w);
    float thin=stripe(d-.030-.031*dx,.004,w)*aa(-.067-a,px);
    float peak=aa(-.22+sin(6.1*dx-3.*dy-time*.61),.092);
    color=mix(color,milk,.41*peak*tip+.63*thin);
    color=mix(color,ink,(.49+.39*float(primary))*pen);
    color=mix(color,mix(sky,milk,lit),rim*.92);
  }else{
    // Three cel values, plus a warm glancing light at the sun-facing cut.
    float turn=side<1.5?light:-light;
    float split=a+.33*n.y-.21*n.x-.38*d;
    color=mix(ink,indigo,aa(turn+.36,.03));
    color=mix(color,mix(lilac,sky,cold),aa(turn-.13,.034));
    color=mix(color,opaline,aa(turn-.58,.027));
    color=mix(color,ink,.32*aa(.095-d-.21*a,w));
    float shade=aa(.35-abs(split+.06),px);
    color=mix(color,ink,.45*shade);
    color=mix(color,opaline,.82*stripe(split-.42,.122,px));
    color=mix(color,milk,.85*stripe(split-.215,.023,px));
    color=mix(color,ice,.65*stripe(split+.32,.044,px));
    color=mix(color,ink,.89*aa(d/w-1./w+2.6,.9));
    color=mix(color,mix(milk,vec3(1.,.83,.48),hit),stripe(d-.18,.039,w)*lit*.76);
    float tilt=aa(split+.17+.28*d,px);
    color=mix(color,cobalt,.39*tilt);
    color=mix(color,sky,.28*aa(.34-d,w)*aa(.68-abs(split),px));
    color=mix(color,ink,pen*.57);
    color=mix(color,mix(sky,milk,lit),rim*.96);
  }
  float exposure=style.y;
  if(!record){
    vec3 at=textureLod(firmament,vec2(screen.x,1.-screen.y),2.8).rgb;
    float wash=smoothstep(.19,.66,at.g);
    vec3 violet=vec3(.37,.33,.76);
    vec3 secondary=mix(violet,sky,hit)*(.33+.19*aa(a-.08,px)+.35*lit);
    color=mix(color*.75,secondary,.37+.23*pen);
    color=mix(color,at*.72+vec3(.055,.07,.20),.33);
    color=mix(color,opaline,.51*rim*lit);
    color+=.095*sky*wash;
    color+=at*(.12+.13*wash)+ice*rim*.17;
    exposure=.20+.61*exposure;
  }else if(!primary)color=mix(color,cobalt,.09);
  return color*clamp(exposure,.02,1.07)*mix(.41,1.,smoothstep(.17,.405,screen.x));
}
