uniform sampler2D heavens, flowMap;
// A shelf of nearby cloud passes across the foot of the sea. It is
// projected independently and can occlude the blue and rose reflections.
vec3 passingCloud(vec3 bottom,vec2 s,float t,vec4 follow){
  float ar=size.x/size.y;
  float x=(s.x-.5)*ar;
  float trail=clamp(length(follow.zw)*3.2,0.,1.);
  float yaw=follow.x+.17*follow.z;
  float lift=follow.y+.14*follow.w;
  vec2 a=vec2(x,s.y-.97);
  vec2 p=turn(.188)*(a+vec2(yaw,lift));
  vec2 coord=vec2(p.x*.594+.689+.0085*t,.429+p.y*1.79);
  if(coord.y<.29 || coord.y>.717)return bottom;
  vec4 ink=texture(nearMist,coord);
  float front=smoothstep(.28,.54,s.x)*smoothstep(.54,.82,s.y);
  float bank=ink.a*front*smoothstep(.299,.344,coord.y)*(1.-smoothstep(.505,.682,coord.y));
  float glow=smoothstep(.415,.86,ink.r);
  float side=smoothstep(.49,.85,s.x);
  vec3 light=mix(vec3(.30,.62,.99),vec3(1.,.58,.747),side);
  vec3 shade=mix(vec3(.040,.068,.207),vec3(.19,.15,.348),side);
  vec3 body=shade+ink.rgb*vec3(.143,.15,.24)+
    light*(.17*glow+.24*smoothstep(.68,.79,ink.r)+.23*glow*trail);
  return mix(bottom,body,bank*(.29+.56*trail));
}

vec3 ocean(vec2 s, float time, vec2 eye){
  float down=s.y-skyline(s.x);
  float z=max(.0005,min(1.24,down/.273));
  // Project the view ray onto the horizontal plane. One field of long
  // travelling swells carries the short wind waves at a second bearing.
  float reach=1./(.255+.745*z);
  float ar=size.x/size.y;
  float x=(s.x-.5)*ar-down*tilt()/ar;
  vec2 world=vec2(x*reach*1.33,reach*.83);
  world+=vec2(eye.x*.022-gaze.x,eye.y*.006);
  // Translate the observer on the water plane. No change in focal length.
  world+=path.xy*vec2(1.1,.48);
  float dist=1.-smoothstep(.0,.63,z);
  float horizon=bell(z*21.);
  float day=ar<1.?.805:.875;
  float path=s.x-day-.115*down;
  float afterglow=bell(path*6.1);
  // Four wave trains with different bearings. Deep-water dispersion
  // separates the longer swell from the wind-driven capillaries.
  vec4 swell=texture(flowMap,world*vec2(.77,.62)+vec2(.009,.054)*time);
  vec4 wind=texture(flowMap,world*vec2(1.52,1.78)+vec2(-.018,.074)*time+.12*swell.rg);
  vec4 froth=texture(flowMap,world*vec2(2.86,2.35)+.14*wind.bg+vec2(.019,.085)*time);
  vec4 phase=world.x*vec4(7.6,-17.3,27.,-46.) +
    world.y*vec4(15.,29.,53.,94.) + time*vec4(1.24,1.78,2.36,3.23) +
    vec4(swell.r,swell.b,wind.g,wind.a)*3.3;
  vec4 atten=1.-smoothstep(vec4(.82),vec4(2.76),abs(dFdy(phase)));
  vec4 w=sin(phase)*atten;
  vec4 slopeWave=cos(phase)*atten;
  float height=dot(w,vec4(.31,.17,.110,.064))+
    .17*(swell.r-.5)+.41*(wind.g-.5)+.37*(froth.a-.5);
  float normal=dot(slopeWave,vec4(.34,.26,.18,.12))+.53*(wind.r-.50);
  float sideways=dot(slopeWave,vec4(.16,-.18,.11,-.095))+.57*(froth.r-.5);
  vec2 slope=vec2(sideways*.127,normal*.142)*(.33+.67*z);
  // Read this frame's sky from the same world-space horizon. A moving
  // highlight splits across the facets instead of sliding over the water.
  float back=down*(1.26+.38*height);
  float rx=s.x-(down+back)*tilt()/(ar*ar+sq(tilt()))+slope.x;
  vec2 reflection=vec2(rx,skyline(rx)-max(.0025,back-slope.y));
  vec3 mirrored=textureLod(heavens,vec2(reflection.x,1.-reflection.y),0.).rgb;
  vec3 ink=vec3(.018,.054,.184),blue=vec3(.07,.21,.483);
  vec3 deep=mix(blue,ink,smoothstep(.0,.93,z));
  vec3 tint=mix(vec3(.105,.43,.73),vec3(.32,.235,.647),smoothstep(.30,.96,s.x));
  vec3 sea=mix(deep,mirrored*vec3(.79,.83,1.05),.405+.21*dist);
  float fw=clamp(.57*fwidth(height),.011,.18);
  float shelf=smoothstep(.03-fw,.03+fw,height);
  float cap=smoothstep(.339-fw,.339+fw,height);
  float lee=1.-smoothstep(-.24-fw,-.24+fw,height);
  sea=mix(sea,ink,lee*.46);
  sea+=tint*(.15*shelf+.31*cap)*(.57+.43*z);
  float crest=1.-smoothstep(.013,.013+fw,abs(height-.34));
  float cut=smoothstep(.53,.62,froth.r+.23*swell.r);
  vec3 cyan=vec3(.31,.90,1.);
  sea+=cyan*(.51*crest*cut+.245*cap*cut);
  // Break up the two roads of light by the slope of the moving surface.
  float dx=path+sideways*(.048+.12*z);
  float line=bell(dx/(.042+.084*z));
  float shade=bell((s.x-.476+.118*sideways)/(.058+.08*z));
  float glow=bell(normal*3.82)*.71+.24*cap;
  float blaze=smoothstep(.04,.28,wind.g-.27*height-.37);
  float glitter=smoothstep(.39,.52,froth.a+.22*swell.a-.17);
  sea+=vec3(.83,.32,.32)*afterglow*(.29+.23*glow);
  sea+=vec3(1.,.615,.38)*line*(.085+.78*glow+.265*glitter);
  sea+=vec3(.33,.734,1.)*shade*(.08+.61*glow+.18*glitter);
  float sunlit=smoothstep(.06,.135,glow*line-.038);
  float hits=smoothstep(.33-fw,.33+fw,glow*(line+.57*shade))*glitter;
  sea+=vec3(1.,.934,.795)*hits*(.70+.21*blaze);
  sea+=vec3(.95,.78,.64)*.12*sunlit;
  // Thin grazing streaks near the vanishing line and a few bright peaks.
  vec3 mist=mix(vec3(.37,.705,1.),vec3(1.,.66,.58),smoothstep(.48,.82,s.x));
  sea=mix(sea,mist+vec3(.46,.36,.19)*line,.17*horizon);
  sea+=mist*.062*bell(down*670.);
  // A few travelling crests catch pale blue light where two trains converge.
  float shoal=smoothstep(.23,.254,swell.b-.12*wind.a-.25);
  float comb=smoothstep(.11,.31,z)*shoal*(1.-smoothstep(.010,.022+fw,abs(height-.224)));
  sea+=vec3(.33,.829,1.)*comb*(.12+.76*cut);
  // Silver glints ride illuminated ridges, never the troughs.
  float locus=abs(height-.277);
  float slip=smoothstep(.57,.71,wind.r*.51+froth.b*.49);
  float star=slip*(1.-smoothstep(.009,.018+fw,locus))*smoothstep(.04,.18,z);
  sea+=mix(vec3(.48,.84,1.),vec3(1.,.87,.66),afterglow)*star*.79;
  float peak=smoothstep(.033,.14,z)*smoothstep(.55,.77,froth.a);
  sea+=vec3(.57,.91,1.)*cap*peak*.61;
  sea=mix(sea, sea*vec3(.77,.91,1.)+vec3(.014,.015,.096),.38);
  vec3 excess=max(sea-.76,vec3(0.));
  sea=min(sea,vec3(.76))+.31*excess/(.31+excess);
  float skies=mix(.54,1.,smoothstep(.14,.36,s.x));
  float dock=bell((s.x-.5)*6.3)*smoothstep(.41,.91,z);
  // Leave the UI over low values, even when a full crest rolls beneath it.
  float underHud=ar<1.?smoothstep(.05,.18,z)*.25:.0;
  sea*=skies*(1.-.58*dock)*(1.-underHud);
  return sea;
}

// Let the water emerge below the star stream. The back-lit cloud peaks
// in the original composition pass in front of the water at lower right.
vec3 seaThroughClouds(vec3 above,float occlusion,vec2 s,float time,vec2 eye,float depth){
  vec3 water=ocean(s,time,eye);
  float warm=smoothstep(.62,.88,s.x);
  float lane=bell((s.x-.51)*5.)+.93*bell((s.x-.92)*6.);
  // Trace the lower-right cumulus silhouette in the same camera space
  // as the source painting, including parallax and portrait cropping.
  float ar=size.x/size.y;
  vec2 win=min(vec2(1.),vec2(ar*9./16.,16./(9.*ar)));
  vec2 st=(s-.5)*win*.926+vec2(.5+.18*(1.-win.x),.5+.075*(1.-win.y));
  st+=win*(.020*eye-1.75*gaze+vec2(.0034*sin(time*.097),.003*cos(time*.13)));
  float x=st.x;
  float lip=1.021-.42*(x-.51)-.215*bell((x-.774)*13.)-.031*bell((x-.726)*38.)+.052*bell((x-.939)*18.);
  float roll=textureLod(flowMap,vec2(2.*x+time*.018,st.y*4.-time*.005),1.).b;
  lip+=.042*(roll-.5);
  float pearl=smoothstep(.04,.15,above.r-above.g+.054*above.b);
  float mask=smoothstep(lip-.035-.044*pearl,lip+.034-.044*pearl,st.y);
  float cloud=mask*smoothstep(.60,.704,x)*smoothstep(.54,1.32,ar);
  cloud=max(cloud,occlusion);
  float fog=smoothstep(.008,.085,depth)*smoothstep(.18,.433,s.x);
  float view=fog*(1.-cloud)*min(1.,.72+.38*lane);
  vec3 dusk=water*mix(vec3(.58,.67,.84),vec3(.48,.44,.66),warm);
  return mix(above,dusk+above*.08,view);
}
