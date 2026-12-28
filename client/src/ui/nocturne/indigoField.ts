import { view } from './flash/camera'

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
uniform sampler2D field, library;
uniform vec4 camera; // focus, zoom and camera roll
uniform vec4 portal; // opening, pointer x/y, reflected light
uniform float t;
void main(){
  vec2 screen=vec2(uv.x,1.-uv.y);
  vec2 local=(screen-camera.xy)*size/span;
  vec2 p=turn(-camera.w)*local/camera.z;
  vec2 skyUV=vec2(focus.x,1.-focus.y)+p*span/size*vec2(1.,-1.);
  float openAmount=portal.x;
  float breath=sin(.64*t);
  float a=.41+.039*sin(t*.24);
  vec2 q=turn(a)*p;
  q.y+=.009*sin(q.x*11.+t*.44);
  float d=length(q);
  float r=.083+.007*breath+.138*openAmount;
  float bend=exp(-sq(d/.258));
  float angle=bend*(1.07+.34*sin(t*.38))+.05*sin(59.*d-t)*bend;
  vec2 source=turn(angle)*q*(1.-1.22*r*r/(d*d+.39*r*r)*bend);
  vec2 offset=turn(-a)*(source-q)*span/size;
  vec2 sampleAt=skyUV+offset*vec2(1.,-1.)+vec2(.003*sin(t*.083),.002*cos(t*.13));
  vec3 color=texture(field,sampleAt).rgb;
  // Reflected images stretch into two unequal cusps at grazing incidence.
  float x=q.x;
  float side=clamp(x/(d+.0001),-1.,1.);
  float rim=r*(1.+.047*sin(4.*side+t*.46));
  float depth=length(q*vec2(.89,1.22));
  float dist=depth-rim;
  float edge=.5+.5*cos(6.*side+t*.7+q.y*21.);
  float inside=1.-smoothstep(-.04,.001,dist);
  color=mix(color,vec3(.026,.044,.15)+.37*texture(field,.5+source*3.).rgb,inside*.94);
  // The library is inside the existing refraction, below its rim and light stream.
  // Keep shelves close to vertical while the foreground banks around them.
  if(openAmount>0. && dist<.002){
    float u=clamp(depth/rim,0.,1.);
    vec2 viewRay=turn(-camera.w*.19)*local/(camera.z*r);
    viewRay*=1.+.16*pow(u,5.);
    viewRay+=portal.yz*.052;
    vec2 bookUV=vec2(.496,.435)+viewRay*vec2(.216,.38);
    vec3 stacks=texture(library,bookUV).rgb;
    float glass=smoothstep(.55,1.,u);
    stacks*=mix(vec3(1.03,1.07,1.15),vec3(.48,.63,.98),glass);
    float reveal=1.-smoothstep(-.036,0.,dist+(1.-openAmount)*.075);
    color=mix(color,stacks,openAmount*reveal);
    color+=vec3(.14,.44,.72)*portal.w*bell((dist+.028)*75.);
  }
  vec3 ice=mix(vec3(.36,.38,1.),vec3(.26,.8,1.),.5+.5*sin(17.*x+t*.35));
  float sheen=(.065+.66*edge)*(1.+portal.w*1.45);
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
  scale*=1.-.43*openAmount;
  color+=ice*scale*(.26*bell(y*22.)+.34*bell(y*93.)+trail);
  color+=vec3(.73,.86,1.)*scale*flow*bell(y*840.);
  color+=vec3(.38,.54,1.)*bell(length(vec2(x-.096,y)*vec2(.75,1.5))*27.)*(.32+.15*breath);
  color+=vec3((hash(gl_FragCoord.xy)-.5)*.012);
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
  const books = gl.createTexture();
  const source = new Image();
  function dispose() {
    gl.deleteFramebuffer(target);
    source.onload=null;
    gl.deleteTexture(books);
    gl.deleteTexture(texture);
    gl.deleteProgram(bake);
    gl.deleteProgram(lens);
  }
  if (!bake || !lens || !texture || !target || !books) {
    dispose();
    return;
  }
  const time = gl.getUniformLocation(lens, 't');
  const camera=gl.getUniformLocation(lens,'camera')
  const portal=gl.getUniformLocation(lens,'portal')
  gl.useProgram(lens);
  gl.uniform1i(gl.getUniformLocation(lens,'library'),1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,books);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([12,27,68,255]));
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
  source.onload=()=>{
    if(gl.isContextLost())return
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    view.refresh?.();
  }
  source.src='/art/lounge/v1/library.webp'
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
      gl.uniform4f(camera,view.x,view.y,view.zoom,view.angle);
      gl.uniform4f(portal,view.amount,view.dx,view.dy,view.light);
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
