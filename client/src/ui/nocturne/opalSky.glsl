uniform sampler2D firmament;
// One environment painting in a screen-independent camera gate. Project a
// different crop for portrait while keeping the dawn on the outgoing edge.
vec3 nightSky(vec2 screen,vec2 eye,vec2 local,float t,float turn){
  float ar=size.x/size.y;
  vec2 win=min(vec2(1.),vec2(ar*9./16.,16./(9.*ar)));
  vec2 center=vec2(.5+.18*(1.-win.x),.5+.075*(1.-win.y));
  vec2 st=(screen-.5)*win*.926+center;
  st+=win*(.020*eye-1.75*gaze+vec2(.0034*sin(t*.097),.003*cos(t*.13)));
  vec3 sky=texture(firmament,st).rgb;
  // Colour script: keep the indigo behind the type, let rose and turquoise
  // wrap around the dark side of the crystal.
  float lum=dot(sky,vec3(.22,.67,.11));
  float border=smoothstep(.16,.54,screen.x);
  float clear=mix(.53,1.,border);
  float wake=bell((st.y-.65+.53*(st.x-.59)) * 5.7);
  float wave=bell((st.x-.54-.50*sin(t*.38)+st.y*.15)*6.);
  vec3 dusk=mix(vec3(.37,.55,.94),vec3(1.,.68,.73),smoothstep(.69,.87,st.x));
  sky=sky*(.87+.14*border)+sky*dusk*wake*wave*.16;
  float altitude=1.-smoothstep(.10,.98,screen.y);
  float beams=dot(st-vec2(.86,.53),vec2(.57,.83));
  float shade=.5+.5*sin(t*.16);
  float streak=bell(11.*(beams+.09*shade))+.44*bell(63.*(beams-.135+.04*shade));
  sky+=vec3(.60,.78,1.)*streak*.085*(.2+altitude);
  vec3 soft=textureLod(firmament,st,4.8).rgb;
  sky+=max(soft-.42,vec3(0.))*vec3(.21,.27,.36);
  // The picture window occludes the sky, with a scattering penumbra.
  float d=length(local*vec2(.96,1.09));
  float light=bell((d-.271)*9.2);
  vec3 energy=mix(vec3(.15,.66,1.),vec3(1.,.54,.33),smoothstep(-.12,.24,local.x-local.y*.46));
  sky*=1.-.31*bell((d-.262)*11.8);
  sky+=energy*light*(.11+.10*turn);
  float edge=bell((d-.30)*5.);
  sky=mix(sky,sky*vec3(.5,.65,.81)+vec3(.005,.023,.062),.24*edge);
  float cloud=smoothstep(.34,.94,lum);
  sky*=1.-cloud*.28*(1.-border);
  // A warm bank of clouds behind the right shoulder should never go
  // dead white beneath the passing lettering.
  sky*=1.-.145*smoothstep(.71,.92,screen.x)*bell((screen.y-.44)*6.);
  sky+=vec3(.99,.47,.15)*bell(length((st-vec2(.873,.521))*vec2(1.35,1.))*7.7)*.092;
  // Filaments travel in depth along the stream of mana. They are analytic
  // contours with their own phases, baked behind the near shards and HUD.
  vec2 z=st;
  float river=.727-.087*(z.x-.52)+.046*sin(7.8*z.x-1.64)-2.60*pow(max(.0,z.x-.47),2.);
  float lane=z.y-river;
  float px=max(.00056,.72/size.y);
  float luster=0.;
  for(int j=0;j<3;j++){
    float i=float(j);

    float q=fract(t*(.068+.009*i)+i*.372)*1.12-.14;
    float dist=z.x-q;
    float curve=lane-.052*(i-1.)-.027*sin(z.x*13.1+t*.21+i*2.22);
    float lengthwise=bell(dist*(7.2+4.*i));
    float stroke=1.-smoothstep(.0,px*2.4,abs(curve));
    luster+=lengthwise*(.46*stroke+.12*bell(curve*104.))*(.8+.25*i);
  }
  sky+=vec3(.49,.86,1.)*luster*(.52+.49*wave);
  return sky*clear;
}
