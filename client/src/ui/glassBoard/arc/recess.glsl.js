export default `// Surface-independent contact pass. All lengths are in the 1670 x 942 board.
uniform sampler2D ground, pale, dark, damage, silhouette;
uniform float depth, ivoryMask, transparency, playing;
uniform vec4 ivoryFit, onyxFit;
float aperture(vec2 p){
 vec2 dim=vec2(1744.,446.);
 vec2 q=clamp(p,-dim*.5+.5,dim*.5-.5);
 return (texture(silhouette,q/dim+.5).r*255.-128.)*.5+length(p-q);
}
vec3 sampleRock(vec2 p){
 return texture(ground,clamp(p*vec2(1.,-1.)/size+.5,.0001,.9999)).rgb;
}
void main(){
 float scale=min(size.x/1670.,size.y/942.);
 vec2 pos=(uv-.5)*size/scale;
 vec3 bg=sampleRock(pos*scale);
 float lane=playing*(1.-smoothstep(71.,102.,abs(pos.y)))*(1.-smoothstep(790.,940.,abs(pos.x)));
 bg=mix(bg,vec3(.01,.043,.096),lane*.365);
 float side=sign(pos.y);
 bool isWhite=side>0. ? mod(ivoryMask,2.)>.5 : ivoryMask>=2.;
 vec4 fit=isWhite?ivoryFit:onyxFit;
 vec2 bounds=vec2(808.,159.);
 vec2 p=(pos-vec2(fit.x,side*(fit.y+fit.w*bounds.y)))/fit.zw;
 vec2 local=p*vec2(1.,side);
 float sd=aperture(local);
 float aa=.68/scale;
 vec2 st=p/(bounds*2.)+.5;
 if(side<0.)st.y=1.-st.y;
 vec3 plate=isWhite?texture(pale,st).rgb:texture(dark,st).rgb;
 float panel=smoothstep(84.,107.,p.x+808.)*smoothstep(121.,147.,808.-p.x)*smoothstep(24.,36.,159.-abs(p.y));
 plate=mix(plate,bg,panel*transparency);
 vec3 flatColor=mix(plate,bg,smoothstep(-aa,aa,sd));
 if(depth==0.||sd < -46.||sd > 185.){pixel=vec4(flatColor,1.);return;}
 vec2 slope=vec2(aperture(local+vec2(1.,0.))-aperture(local-vec2(1.,0.)),
                 aperture(local+vec2(0.,1.))-aperture(local-vec2(0.,1.)));
 vec2 normal=normalize(slope+vec2(.0001))*vec2(1.,side);
 vec2 lip=pos-normal*sd*fit.zw;
 vec3 relief=texture(damage,pos/vec2(2048.,4096./3.)+.5).rgb;
 float cut=relief.b,shard=relief.g;
 float rough=n(pos*.29)+.65*n(pos*.83);
 float chip=n(pos*.062)*.64+n(pos*.124)*.41+rough*.21;
 float mass=n(lip*.014)+.43*n(lip*.037);
 float remnant=smoothstep(-.18,.29,mass);
 float clearance=smoothstep(654.,709.,p.x);
 float corner=smoothstep(723.,798.,abs(p.x))*smoothstep(92.,150.,abs(p.y));
 // Exposed areas vary along the perimeter, with the heaviest breakage
 // on the loaded corners. The stone covers part of the metal, in patches.
 float pressure=clamp(.12+remnant*.81+corner*.54,.0,1.2);
 float fracture=chip*(3.+pressure*9.)+rough*1.15;
 float damageLevel=mix(1.,.18,clearance);
 float floorLine=pressure*pressure*13.5-8.5;
 float buried=mix(-4.8,floorLine+fracture,damageLevel)*depth;
 float drop=depth*mix(5.1,4.6+5.5*max(0.,-normal.y)+3.*remnant,damageLevel);
 float edge=sd+buried;
 float base=max(sd,edge+drop*(.87+.16*chip));
 // The relief texture contains only the portion that has actually cracked.
 float fissure=cut;
 float hot=smoothstep(.088,.35,bg.r-bg.g);
 float warmth=hot*smoothstep(.23,.84,bg.r);
 vec3 molten=vec3(1.,.243,.042)*warmth;
 // Branches open into the same bedrock. Keep the flame's phase and stone
 // veins in the new faces by sampling the scene before any field is drawn.
 float facet=relief.r-.502;
 vec3 stone=bg*clamp(1.+facet*(facet<0.?1.64:.91),.10,1.5);
 stone+=vec3(.16,.145,.127)*max(0.,relief.r-.55);
 stone+=molten*cut*(.57+warmth*.42);

 if(sd>34.){pixel=vec4(stone,1.);return;}
 float light=dot(normal,normalize(vec2(-.48,-.88)));
 float crest=bell((edge-1.5)*.55);
 float distanceIn=max(0.,-edge);
 float face=clamp(1.-distanceIn/max(.1,drop),0.,1.);
 float chips=.28*rough+.3*chip;
 vec3 rock=stone*(.24+.45*face+.13*light+chips);
 rock+=molten*(.14+.48*face)*(.6+fissure);
 rock+=stone*.21*bell((edge+2.-chip)*.63);
 rock*=.47+.53*smoothstep(.0,4.,base);
 stone*=1.-.27*depth*bell((edge-1.)*.14);
 stone+=sqrt(depth)*crest*(.48+.56*light+chip)*(.12+.34*bg);
 vec3 crust=mix(rock,stone,smoothstep(-aa,aa,edge));
 vec3 neighbor=sampleRock((lip+normal*6.)*scale);
 float amber=smoothstep(.14,.52,neighbor.r-neighbor.g);
 // Shadow is projected inwards from the broken floor, never below the board.
 // Project the broader shadow from the average lip height. Fine chips
 // contribute only to the short contact shadow at the seam.
 float averageLine=mix(-4.8,floorLine,damageLevel)*depth;
 float inset=max(0.,-max(sd,sd+averageLine+drop*.86))/mix(.43,1.,depth);
 float occlusion=.49*exp(min(base,0.)/2.9)+.29*exp(-inset/10.);
 float castShade=(.065+.185*max(0.,light))*(1.-smoothstep(0.,21.+pressure*6.,inset));
 occlusion*=1.-clearance*.48;
 castShade*=1.-clearance*.84;
 plate*=1.-min(.87,sqrt(depth)*occlusion+depth*castShade);
 plate+=neighbor*(.052+.23*amber)*depth*exp(-inset/12.);
 plate+=vec3(.13,.025,.005)*amber*depth*exp(-inset/17.);
 vec3 result=mix(plate,crust,smoothstep(-aa,aa,base));
 // Fallen fragments and their contact shadows cross the material boundary.
 float reach=mix(.13,1.,depth);
 float chipsMask=(1.-smoothstep(13.-clearance*12.,23.-clearance*19.,-sd/reach));
 result*=1.-chipsMask*.66*min(1.,shard*5.)*(1.-smoothstep(.18,.61,shard));
 vec3 fragments=bg*(.20+relief.r*1.62)+vec3(.063,.059,.058)*relief.r;
 result=mix(result,fragments,smoothstep(.22,.88,shard)*chipsMask);
 pixel=vec4(result,1.);
}
`
