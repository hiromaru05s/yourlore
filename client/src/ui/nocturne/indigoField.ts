import { lettering } from './flash/type';
import { view, visions } from './flash/camera';

// Two passes. Bake the fine structure of the far sky only when the viewport changes.
// Each frame refracts that same light through a moving fold, including the dust lanes.
const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = corner;
  gl_Position = vec4(corner * 2. - 1., 0., 1.);
}`;

const common = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec2 size, focus;
uniform float span;
float hash(vec2 p) {
  vec3 n = fract(p.xyx * vec3(.1031,.1030,.0973));
  n += dot(n,n.yzx+33.33);
  return fract((n.x+n.y)*n.z);
}
float sq(float a) { return a*a; }
float bell(float a) { return exp(-a*a); }
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
`;

const strata =
  common +
  `
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p) {
  float a=.47, f=0.;
  for(int i=0;i<8;i++) {
    f+=a*(noise(p)-.5);
    p=mat2(1.69,1.24,-1.24,1.69)*p+12.5;
    a*=.565;
  }
  return f;
}
float dust(vec2 p,float scale,float width) {
  vec2 q=p*scale;
  vec2 cell=floor(q);
  vec2 site=vec2(hash(cell+31.),hash(cell-23.))*.8+.1;
  vec2 d=fract(q)-site;
  float mag=hash(cell+13.);
  return pow(mag,9.)*exp(-dot(d,d)/sq(width));
}
void main() {
  vec2 p=turn(.41)*((vec2(uv.x,1.-uv.y)-focus)*size/span);
  // A long, broken, luminous ridge with smaller eddies along the cold edge.
  float bank=cloud(p*2.7+19.);
  vec2 w=p+vec2(.12*bank,.22*bank+.068*sin(p.x*6.4));
  float knots=cloud(w*vec2(5.,10.)-8.);
  float lace=cloud(w*vec2(9.,34.)+knots*.8);
  float y=w.y+.16*knots+.042*lace;
  float gas=bell(y*5.3)*max(.0,.63+knots*2.1+lace*1.15);
  float veil=bell((y+.035)*12.)*(.5+knots+.6*lace);
  float ash=bell((y-.032)*25.)*smoothstep(-.36,.18,lace+knots);
  float light=max(.0,.42+bank+knots*.55);
  vec3 color=vec3(.020,.030,.106)+vec3(.055,.085,.19)*light;
  color+=vec3(.029,.063,.16)*bell(y*2.8);
  color+=mix(vec3(.15,.065,.28),vec3(.025,.23,.37),
             smoothstep(-.22,.18,bank-.2*p.x))*gas;
  color+=vec3(.19,.24,.32)*veil;
  color+=vec3(.21,.30,.31)*bell(y*59.)*light*light;
  color*=1.-.58*ash;
  color+=vec3(.11,.045,.14)*bell((w.y+.28)*5.)*max(.0,.6+2.*knots+bank);
  float grain=dust(p,186.,.112)+dust(p+9.,314.,.15)+dust(p,476.,.18);
  float stars=dust(p,68.,.047)+dust(p+17.,105.,.065);
  color+=vec3(.71,.83,1.)*((.07+.3*gas+.35*veil)*grain+.77*stars);
  pixel=vec4(color,1.);
}`;

const refraction =
  common +
  `
uniform sampler2D field, past, present, typeSheet;
uniform vec4 portal, camera;
uniform vec2 anchor, gaze; // pointer displacement in short-span units
uniform vec3 optics; // focal blur, type highlight, accumulated extra travel
uniform vec4 across; // radius, iris, energy, previous wide shot
uniform vec3 planes; // incoming scale, outgoing scale, coverage
uniform vec4 runs; // previous row, pitch, current row, pitch
uniform float clockRate, direction;
// The bend is evaluated per fragment, so an entire letter turns away
// continuously at the limb. Width, baseline and speed share the same depth.
float sampleRun(vec2 row, float phase, float y, bool outline, float lod){
  if(row.x>4.)return 0.;
  vec2 pos=vec2(phase/row.y,(row.x+.5+y*110./128.)*.2);
  vec2 ink=textureLod(typeSheet,pos,lod).rg;
  return outline?ink.g:ink.r;
}
float lineInk(vec2 run, float x, float y, float time, float lod) {
  float row=round(y/1.23);
  float v=y-row*1.23;
  if(abs(row)>1. || abs(v)>.55)return 0.;
  bool outline=row==0.;
  float phase=(x+.61*atan(x*.96))/.335*1.26;
  phase+=time*(outline?-.39:row<0.?.32:.27)+row*2.34;
  return sampleRun(run,phase,v,outline,lod)*(outline?.92:.52);
}
vec3 orbitType(vec2 local, float dist, float time, vec2 screen){
  if(portal.x>.31 || dist<0.)return vec3(0.);
  bool portrait=size.x<size.y;
  float band=portrait?.192:.22;
  // Compress the letters tangentially at the limb, as if behind curved glass.
  float lensFalloff=bell(dist*8.6);
  local-=gaze*7.;
  local*=1.+(.072+.042*optics.x)*lensFalloff;
  vec2 plane=turn(portrait?1.13:.155)*local/band;
  float x=plane.x;
  float back=exp(-.41*x*x);
  float height=.335*(1.-.285*back);
  float y=(plane.y+.46*back)/height;
  if(abs(y)>1.91)return vec3(0.);
  float lod=max(0.,log2(220./(height*band*span*camera.z)));
  // The old set exits opposite the incoming edge. The center line keeps
  // moving in reverse along the same curved surface throughout the swap.
  float a=min(1.,across.y*1.58);
  float offset=direction*1.32;
  float value=lineInk(runs.zw,x,y+offset*pow(1.-a,2.6),time,lod);
  if(a<1.){
    float old=lineInk(runs.xy,x,y-offset*a*a,time,lod);
    value=mix(old,value,smoothstep(.04,.6,a));
  }
  value*=1.-smoothstep(1.72,1.91,abs(y));
  float fade=smoothstep(.004,.078,dist)*(1.-smoothstep(.0,.31,portal.x));
  fade*=smoothstep(portrait?.47:.205,portrait?.61:.395,screen.x);
  fade*=1.-smoothstep(3.5,5.7,abs(x));
  if(portrait)fade*=smoothstep(.282,.356,screen.y)*(1.-smoothstep(.74,.82,screen.y));
  float sheen=bell((abs(x)-1.55)*1.4);
  vec3 tint=mix(vec3(.22,.77,1.),vec3(.46,.94,1.),sheen);
  return tint*value*fade*(.84+.16*sheen)*(.70+.40*optics.y);

}

uniform float wide;
uniform vec2 room;
vec3 memoryColor(sampler2D scene,vec2 ray,float group,float place){
  // Reserve the outer seats on both sides of the council.
  vec2 xy=ray*mix(vec2(.434,.475),vec2(.465,.47),group);
  xy.x+=group*.042*pow(abs(ray.x),3.)*sign(ray.x);
  xy+=vec2(.5,.505);
  if(place>.5){
    // The cashier, archive desk and practice posts are on the western
    // half of each room. Keep them beside the character.
    float center=place<1.5?.383:place<2.5?.455:place<3.5?.393:.328;
    xy=ray*vec2(.39,.395)+vec2(center,.49);
    if(place>3.5)xy.y-=.068;
    if(size.x<size.y)xy=ray*vec2(.432,.438)+vec2(.544,.495);
  }
  vec3 art=texture(scene,clamp(xy,.001,.999),optics.x*3.35).rgb;
  art=mix(art,vec3(dot(art,vec3(.2126,.7152,.0722))),place>.5?.28:.11);
  return art;
}

uniform float t;
void main(){
  vec2 screen=vec2(uv.x,1.-uv.y);
  vec2 local=(screen-camera.xy)*size/span;
  vec2 p=turn(-camera.w)*local/camera.z;
  vec2 skyUV=vec2(focus.x,1.-focus.y)+p*span/size*vec2(1.,-1.);
  float openAmount=portal.x;
  skyUV+=(camera.xy-anchor)*vec2(1.,-1.)*(1.-openAmount)/camera.z;
  skyUV-=gaze*vec2(1.,-1.)*2.5*span/size;
  float breath=sin(.64*t);
  float a=.41+.039*sin(t*.24);
  vec2 q=turn(a)*p;
  q.y+=.003*sin(q.x*11.+t*.44);
  float d=length(q);
  float r=across.x;
  float bend=exp(-sq(d/(.205+.69*r)));
  float angle=bend*(1.07+.34*sin(t*.38))+.05*sin(59.*d-t)*bend;
  vec2 source=turn(angle)*q*(1.-1.22*r*r/(d*d+.39*r*r)*bend);
  vec2 offset=turn(-a)*(source-q)*span/size;
  vec2 sampleAt=skyUV+offset*vec2(1.,-1.)+vec2(.003*sin(t*.083),.002*cos(t*.13));
  vec3 color=texture(field,sampleAt).rgb;
  // Reflected images stretch into two unequal cusps at grazing incidence.
  float x=q.x;
  float side=clamp(x/(d+.0001),-1.,1.);
  float rim=r*(1.+.016*sin(4.*side+t*.46)-.034*optics.x);
  float depth=length(q*vec2(.959,1.055));
  float dist=depth-rim;
  vec3 letters=orbitType((screen-anchor)*size/(span*camera.z),dist,t*clockRate+optics.z,screen);
  color=color*(1.-letters.b*.73)+letters;
  vec2 reflection=q-turn(a)*gaze*16.;
  float edge=.5+.5*cos(6.*reflection.x/max(.001,length(reflection))+t*.7+reflection.y*21.);
  float inside=1.-smoothstep(-.04,.001,dist);
  color=mix(color,vec3(.026,.044,.15)+.37*texture(field,.5+source*3.).rgb,inside*.94);
  // Only the illustration moves through focus. The entrance for the
  // four rooms keeps the original light passing along the rim.
  float u=clamp(depth/rim,0.,1.);
  float energy=direction==0.?across.z:0.;
  float wave=(q.x-.24*q.y)/r-mix(-1.56,1.56,across.y);
  if(dist<.003){
    vec2 ray=local/(camera.z*r);
    ray*=1.+.032*pow(u,5.);
    ray+=portal.yz*.012;
    ray-=gaze*10./(camera.z*r);
    vec3 scene;
    if(direction!=0.){
      // A single surface contracts through focus. Only one plate is sampled
      // even at peak distortion, so silhouettes can never double up.
      float iris=optics.x;
      float facet=abs(dot(ray,vec2(.86,.51)));
      ray*=1.+iris*(.19*sq(u)-.075+.085*facet);
      ray.y+=direction*.042*iris*(1.-sq(u))*(planes.z*2.-1.);
      scene=planes.z<.5 ? memoryColor(past,ray/planes.y,across.w,room.x)
                        : memoryColor(present,ray/planes.x,wide,room.y);
      // The highlight narrows as the surface comes back into focus.
      float band=dot(ray,vec2(.84,.54))+direction*(.46-across.y*1.6);
      float cut=bell(9.*band)+.36*bell(35.*(band-.15));
      scene=mix(scene,vec3(.10,.23,.47),iris*(.15+.28*sq(u)));
      scene+=vec3(.13,.27,.34)*iris*(.19+cut*(.22+sq(u)));
    }else{
      scene=memoryColor(present,ray/planes.x,wide,room.y);
      if(planes.z<1.){
        vec3 old=memoryColor(past,ray/planes.y,across.w,room.x);
        scene=mix(scene,old,smoothstep(-.47,.47,wave));
      }
    }
    // The moving surface catches the inside bevel as it comes into focus.
    float glint=abs(direction)*bell((across.y-.53)*5.)*bell((u-.91)*19.);
    scene+=vec3(.09,.21,.29)*glint*edge;
    float glass=smoothstep(.74,1.,u);
    scene*=mix(vec3(.99,1.,1.02),vec3(.25,.42,.78),glass);
    float wall=smoothstep(.58,1.,openAmount);
    float label=(1.-smoothstep(.101,.17,screen.x))*(size.x<size.y?.45:1.);
    float rail=smoothstep(.285,.435,screen.x);
    float shadow=.058+.53*label+.18*rail+.19*smoothstep(.26,.46,abs(screen.y-.5));
    scene=mix(scene,vec3(.018,.038,.095)+scene*vec3(.87,.90,.96)*(1.-min(.88,shadow)),wall);
    float reveal=1.-smoothstep(.912,1.,u);
    color=mix(color,scene,reveal*mix(.935,.82,openAmount));
    color+=energy*vec3(.42,.76,1.)*(.13*bell(wave*4.)+.12*bell(wave*48.))*(1.-u*.41);
    color+=vec3(.55,.85,1.)*energy*bell(wave*8.)*bell((dist+.003)*88.);
    color+=vec3(.14,.44,.72)*portal.w*bell((dist+.028)*75.);
  }
  // The long arc has to hold its value at the outer edge of the HUD.
  float arc=bell((dist-.001)*390.);
  color+=vec3(.25,.59,1.)*openAmount*(.62*arc+.28*bell(dist*56.));
  color+=vec3(.76,.96,1.)*openAmount*.56*bell(dist*1080.);
  vec3 ice=mix(vec3(.36,.38,1.),vec3(.26,.8,1.),.5+.5*sin(17.*x+t*.35));
  float sheen=(.215+.67*edge)*(1.+portal.w*1.14+energy*.48);
  color+=ice*sheen*(.4*bell(dist*73.)+.71*bell(dist*485.));
  color+=vec3(.63,.76,1.)*edge*edge*bell((dist+.001)*990.);
  color+=ice*.32*bell((dist-.011)*560.)*sq(1.-edge);
  float strand=dist-.024-.013*sin(7.*side-t*.46+q.y*12.);
  color+=ice*edge*(.19*bell(strand*860.)+.075*bell(strand*125.));
  color+=vec3(.53,.38,.85)*(.14+.16*edge)*bell((strand+.045)*510.);
  color+=ice*.38*bell((dist+.009)*1240.)*edge;
  // The near and far banks of the same stream cross in front of the glass.
  float y=q.y-.008*sin(12.*x-t*.32)-.022*bell(x*8.);
  float scale=bell(x*3.65);
  float flow=.52+.48*sin(19.*x-t*1.3);
  float trail=0.;
  for(int i=0;i<5;i++){
    float k=float(i);
    float f=y+(.004+.004*k)*sin(13.*x+.53*k-t*(.43+.029*k))-.004*k;
    trail+=bell(f*(680.-90.*k))*(.62-.09*k)*(.65+.35*cos(x*36.+k-t));
  }
  scale*=mix(.038,1.,smoothstep(.64,1.08,depth/rim))*(1.-.42*openAmount);
  color+=ice*scale*(.26*bell(y*22.)+.34*bell(y*93.)+trail);
  color+=vec3(.73,.86,1.)*scale*flow*bell(y*840.);
  color+=vec3(.38,.54,1.)*bell(length(vec2(x-r*.98,y)*vec2(.75,1.5))*27.)*(.32+.15*breath);
  color+=vec3((hash(gl_FragCoord.xy)-.5)*.012);
  // Reserve local contrast for match labels without closing the sky.
  float menu=(1.-smoothstep(.135,.196,screen.x))*smoothstep(.18,.34,screen.y)*(1.-smoothstep(.57,.75,screen.y));
  color*=1.-menu*openAmount*(size.x<size.y?.15:.45);
  pixel=vec4(color,1.);
}`;

function program(gl: WebGL2RenderingContext, fragment: string) {
  const p = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.warn('HOME sky', gl.getProgramInfoLog(p));
    gl.deleteProgram(p);
    return null;
  }
  return p;
}

export function indigoField(gl: WebGL2RenderingContext) {
  const bake = program(gl, strata);
  const lens = program(gl, refraction);
  const texture = gl.createTexture();
  const target = gl.createFramebuffer();
  const typeSheet = gl.createTexture();
  const scenes = visions.map(() => ({ tex: gl.createTexture(), image: new Image() }));
  function dispose() {
    gl.deleteFramebuffer(target);
    for (const { image, tex } of scenes) {
      image.onload = null;
      gl.deleteTexture(tex);
    }
    gl.deleteTexture(typeSheet);
    gl.deleteTexture(texture);
    gl.deleteProgram(bake);
    gl.deleteProgram(lens);
  }
  if (!bake || !lens || !texture || !target || !typeSheet || scenes.some((s) => !s.tex)) {
    dispose();
    return;
  }
  const time = gl.getUniformLocation(lens, 't');
  const camera = gl.getUniformLocation(lens, 'camera');
  const portal = gl.getUniformLocation(lens, 'portal');
  gl.useProgram(lens);
  const across = gl.getUniformLocation(lens, 'across');
  const wide = gl.getUniformLocation(lens, 'wide');
  const room = gl.getUniformLocation(lens, 'room');
  gl.uniform1i(gl.getUniformLocation(lens, 'past'), 1);
  gl.uniform1i(gl.getUniformLocation(lens, 'present'), 2);
  const optics = gl.getUniformLocation(lens, 'optics');
  const gaze = gl.getUniformLocation(lens, 'gaze');
  const anchor = gl.getUniformLocation(lens, 'anchor');
  const runs = gl.getUniformLocation(lens, 'runs');
  const planes = gl.getUniformLocation(lens, 'planes');
  const direction = gl.getUniformLocation(lens, 'direction');
  const { tile, pitches } = lettering();
  gl.uniform1f(gl.getUniformLocation(lens, 'clockRate'), document.body.dataset.slow === 'true' ? 0.25 : 1);
  gl.uniform1i(gl.getUniformLocation(lens, 'typeSheet'), 3);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, typeSheet);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  scenes.forEach(({ tex, image }, i) => {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([12, 27, 68, 255]),
    );
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    image.onload = () => {
      if (gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      view.refresh?.();
    };
    image.src = visions[i];
  });
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  return {
    dispose,
    resize(x: number, y: number, span: number) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      for (const p of [lens, bake]) {
        gl.useProgram(p);
        gl.uniform2f(gl.getUniformLocation(p, 'size'), w, h);
        gl.uniform2f(gl.getUniformLocation(p, 'focus'), x, y);
        gl.uniform1f(gl.getUniformLocation(p, 'span'), span * w);
      }
      gl.viewport(0, 0, w, h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(lens);
    },
    draw(t: number) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, scenes[view.previous].tex);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, scenes[view.index].tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(gaze, view.lookX, view.lookY);
      gl.uniform3f(optics, view.defocus, view.typePulse, view.typeOffset);
      gl.uniform1f(direction, view.direction);
      gl.uniform2f(anchor, view.anchorX, view.anchorY);
      gl.uniform3f(planes, view.scale, view.pastScale, view.coverage);
      gl.uniform4f(runs, view.previous, pitches[view.previous] ?? 1, view.index, pitches[view.index] ?? 1);
      gl.uniform4f(across, view.radius, view.progress, view.shift, Number(view.previous === 3));
      gl.uniform2f(room, Math.max(0, view.previous - 4), Math.max(0, view.index - 4));
      gl.uniform1f(wide, Number(view.index === 3));
      gl.uniform4f(camera, view.x, view.y, view.zoom, view.angle);
      gl.uniform4f(portal, view.amount, view.dx, view.dy, view.light);
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
