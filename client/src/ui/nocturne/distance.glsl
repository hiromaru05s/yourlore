// Unlike the window crystal, a floating flake can only resolve a couple
// of large planes. Shade with the actual colour of the air behind it.
uniform sampler2D skyPlate;
uniform vec2 plateSize;
vec4 farCrystal(vec3 n,vec3 ray,float d,float side){
  vec2 st=gl_FragCoord.xy/plateSize;
  float near=smoothstep(.014,.162,position.z);
  float mid=smoothstep(.006,.065,position.z);
  float phase=air.x*.14+style.z*5.93;
  vec2 p=local;
  vec2 v=vec2(.11,-.22)*n.xy+vec2(-.075,.093)*ray.xy;
  vec3 airLight=texture(skyPlate,st).rgb;
  vec3 env=texture(skyPlate,clamp(st+v,.001,.999)).rgb;
  vec3 flank=texture(skyPlate,clamp(st+vec2(.052,.075),.001,.999)).rgb;
  float rose=smoothstep(.66,.95,st.x)*(1.-smoothstep(.55,.92,st.y));
  float dusk=smoothstep(.007,.22,airLight.r-airLight.g+.11*env.r);
  float warm=clamp(.52*rose+.52*dusk,0.,1.);
  // The pigment coordinate lives on the rotating rock, not the screen.
  vec2 q=vec2(p.x+.39*p.y,p.y-.19*p.x);
  vec3 paint=texture(vein,q*vec2(.26,.58)+vec2(.53,.46)+style.z*.49).rgb;
  float brush=paint.g-.36;
  float vLight=dot(n,normalize(vec3(.36,-.78,-.55)));
  float facet=dot(q,vec2(.24,.89))+.156*ray.x+.17*brush;
  float width=clamp(fwidth(facet)*.77,.014,.25);
  float cut=aa(facet-.084+.116*vLight,width);
  float split=aa(-facet-.32+.13*q.x+.12*brush,width);
  float bevel=step(.5,side)*(1.-step(2.5,side));
  float seam=aa(.067+.14*q.y+.052*brush-d,max(.03,.85*fwidth(d)))*(1.-bevel);
  float key=smoothstep(-.41,.5,vLight+.28*ray.x);
  float glint=smoothstep(.24,.87,.44*ray.y+.47*ray.x+.34*sin(phase)+.17*q.x+brush*.33);
  vec3 hue=mix(vec3(.32,.59,.98),vec3(.89,.55,.88),warm);
  vec3 pigment=mix(vec3(.069,.085,.247),vec3(.16,.126,.316),warm);
  pigment+=vec3(.072,.09,.14)*(cut+.50*key-.38*split+.44*brush);
  pigment+=hue*(.06+.17*cut+.067*split)*key;
  pigment=mix(pigment,env*vec3(.72,.81,.99)+.09*hue,.23+.23*cut);
  vec3 lit=mix(flank*.54+.16*hue,hue*.84+.16*env,key);
  pigment=mix(pigment,lit,bevel*(.18+.55*key)+seam*.14*near);
  float flash=glint*(.38*bevel+.32*seam+.13*split)*mid;
  pigment+=mix(hue,vec3(.977,.906,.97),.59)*flash;
  // Break the main facet into a sunward wedge and a shaded heel.
  float cleft=q.x-.62*q.y+.11*brush+.28*ray.y;
  float plane=aa(cleft-.16,width)*aa(.55-.46*q.y-cleft,width);
  float fissure=aa(brush+.13*q.x-.18,width+.035);
  float lip=aa(.21+.14*q.y+.08*brush-d,max(.045,.72*fwidth(d)));
  float spark=smoothstep(-.62,.48,ray.x-.38*ray.y+sin(phase)*.61);
  pigment+=hue*(.075*plane+.106*lip*spark+.29*plane*fissure+.16*bevel*spark)*mid;
  pigment+=.064*max(env,flank)*mid;
  pigment*=.75+.38*style.y;
  // Forward scatter obscures small dark cuts against the lit banks.
  float haze=.175*(1.-near)+.08;
  pigment=mix(pigment,airLight*.86+vec3(.016,.026,.087),haze);
  pigment=mix(pigment,pigment*.66+vec3(.018,.019,.055),1.-smoothstep(.15,.455,st.x));
  float opacity=.46+.145*mid+.19*near+.13*style.y;
  return vec4(pigment,opacity*visibility);
}
