import climate from './weather.glsl?raw';
import ocean from './sea.glsl?raw';
import {windTile} from './wind';
import opalSky from './opalSky.glsl?raw';
import celSky from './celSky.glsl?raw';
import { riftGlass, glassShaders } from './riftGlass';
import { lettering } from './flash/type';
import { flightDistance } from './riftFracture';
import { echoArt } from './riftPath';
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
${celSky}
void main() {
  vec2 p=turn(.41)*((vec2(uv.x,1.-uv.y)-focus)*size/span);
  // A long, broken, luminous ridge with smaller eddies along the cold edge.
  float bank=cloud(p*2.7+19.);
  vec2 w=p+vec2(.12*bank,.22*bank+.068*sin(p.x*6.4));
  float knots=cloud(w*vec2(5.,10.)-8.);
  float lace=cloud(w*vec2(9.,34.)+knots*.8);
  float y=w.y+.16*knots+.042*lace;
  float grain=dust(p,186.,.112)+dust(p+9.,314.,.15)+dust(p,476.,.18);
  float stars=dust(p,68.,.047)+dust(p+17.,105.,.065);
  vec3 color=celSky(p,bank,knots,lace,y,stars,grain);
  pixel=vec4(color,1.);
}`;

// Roll the sea with the existing composition. Both shaders use the same
// camera, so the distance to the horizon and the reflected sky stay in sync.
const framing = `
uniform float seaLevel;
uniform vec4 path; // Near-cloud translation and wake velocity in short spans.

float tilt(){return .199*clamp(size.x/size.y,.55,2.13);}
float skyline(float x){return seaLevel-(x-.5)*tilt();}
vec3 celGrade(vec3 color,vec3 body){
  float v=dot(color,vec3(.25,.63,.12));
  float area=.05+.077*smoothstep(.077,.092,v)+.125*smoothstep(.175,.19,v)+.158*smoothstep(.305,.327,v)+.208*smoothstep(.485,.505,v)+.18*smoothstep(.71,.725,v);
  vec3 grouped=color*mix(1.,area/max(v,.062),.58);
  return mix(grouped,body,.29)+vec3(.012,.002,.044);
}
`;
const weather = common + framing + 'uniform vec2 gaze;\n' + opalSky + climate;
const refraction =
  common +
  `
uniform sampler2D typeSheet, distant, nearMist;
uniform vec4 portal, camera;
uniform vec2 anchor, gaze; // pointer displacement in short-span units
uniform vec3 optics; // focal blur, type highlight, accumulated extra travel
uniform vec4 across; // aperture, text progress, turn intensity, previous wide shot

uniform vec4 rowInk; // three row scales and a filled-letter highlight
uniform float typeEnter;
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
float lineInk(vec2 run, float x, float y, float time, float lod, vec4 ink) {
  // Move each boundary into the gap between the two scaled baselines.
  float row=y<-.615+.25*(ink.x-ink.y)?-1.:y>.615+.25*(ink.y-ink.z)?1.:0.;
  bool outline=row==0.;
  float k=outline?ink.y:row<0.?ink.x:ink.z;
  float v=(y-row*1.23)/k;
  if(abs(v)>.55)return 0.;
  // Scale about the visible shoulders rather than sweeping the entire
  // repeat sideways from a pivot hidden behind the crystal.
  float arc=x+.61*atan(x*.96);
  float pivot=1.65*clamp(x,-1.,1.);
  float phase=(pivot+(arc-pivot)/k)/.335*1.26;
  phase+=time*(outline?-.39:row<0.?.32:.27)+row*2.34;
  return sampleRun(run,phase,v,outline,lod-log2(k))*(outline?.92:.52+.20*ink.w);
}
vec3 orbitType(vec2 local, float dist, float time, vec2 screen){
  if(portal.x>.31)return vec3(0.);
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
  if(abs(y)>2.1)return vec3(0.);
  float lod=max(0.,log2(220./(height*band*span*camera.z)));
  // Clear the space between views. Rows resolve in the wake of the glass.
  float u=across.y;
  float exitInk=1.-smoothstep(0.,.19,u);
  float enter=typeEnter;
  float value=lineInk(runs.zw,x,y+direction*.54*(1.-enter),time,lod,rowInk)*enter;
  if(exitInk>0.)value+=lineInk(runs.xy,x,y-direction*.44*(1.-exitInk),time,lod,vec4(1.,1.,1.,0.))*exitInk;
  float edge=1.23+.49*max(1.,y<0.?rowInk.x:rowInk.z);
  value*=1.-smoothstep(edge,edge+.19,abs(y));
  float fade=smoothstep(-.035,.087,dist)*(1.-smoothstep(.0,.31,portal.x));
  fade*=smoothstep(portrait?.47:.205,portrait?.61:.395,screen.x);
  fade*=1.-smoothstep(3.5,5.7,abs(x));
  if(portrait)fade*=smoothstep(.282,.356,screen.y)*(1.-smoothstep(.74,.82,screen.y));
  float sheen=bell((abs(x)-1.55)*1.4);
  vec3 tint=mix(vec3(.34,.54,1.),vec3(.46,.84,1.),sheen);
  return tint*value*fade*(.84+.16*sheen)*(.70+.40*optics.y);

}

${framing}
${ocean}
uniform float t;
uniform vec3 eyeShift;
uniform float arrival;
void main(){
  vec2 screen=vec2(uv.x,1.-uv.y);
  vec2 local=(screen-anchor)*size/span;
  float dist=length(local)-across.x*.82;
  vec3 letters=orbitType(local/camera.z,dist,t*clockRate+optics.z,screen)*smoothstep(.64,.96,arrival);
  vec4 above=texture(heavens,uv);
  float depth=screen.y-skyline(screen.x);
  vec3 color=above.rgb;
  if(depth>0.)color=seaThroughClouds(above.rgb,above.a,screen,t,eyeShift.xy,depth);
  float l=dot(color,vec3(.24,.66,.10));
  color*=1.-letters.b*.46;
  color+=letters*vec3(1.58,1.34,1.16)*(.68-.36*l);
  {
    // Resolve only the distance plane. This footprint also stabilises
    // sub-pixel cuts on the silhouettes as the prisms turn.
    vec2 px=vec2(1.)/size;
    vec2 a=px*vec2(.64,.35);
    vec2 b=px*vec2(-.35,.64);
    vec4 rock=texture(distant,uv)*.29+.1775*(texture(distant,uv+a)+texture(distant,uv-a)
        +texture(distant,uv+b)+texture(distant,uv-b));
    color=color*(1.-rock.a)+rock.rgb;
  }
  color=passingCloud(color,screen,t,path);
  color+=vec3(.13,.09,.2)*portal.w;
  pixel=vec4(color+vec3((hash(gl_FragCoord.xy)-.5)*.009),1.);
}`;

function program(gl: WebGL2RenderingContext, fragment: string, vert = vertex) {
  const p = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  return p;
}

export async function indigoField(gl: WebGL2RenderingContext, login = false) {
  // Submit all links together. A synchronous LINK_STATUS or uniform lookup
  // before completion can stall the parent document's loading animation.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const bake = program(gl, strata);
  const lens = program(gl, refraction);
  const prism = program(gl, glassShaders.fragment, glassShaders.vertex);
  const sky = program(gl,weather);
  const programs = [bake, lens, prism, sky];
  if (parallel) {
    while (!gl.isContextLost() && programs.some(p => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) {
      await new Promise(requestAnimationFrame);
    }
  }
  if (gl.isContextLost() || programs.some(p => !gl.getProgramParameter(p, gl.LINK_STATUS))) {
    for (const p of programs) {
      if (!gl.isContextLost()) console.warn('HOME sky',gl.getProgramInfoLog(p),gl.getAttachedShaders(p)?.map(s=>gl.getShaderInfoLog(s)).join(' '));
      gl.deleteProgram(p);
    }
    return;
  }
  const bank = gl.createTexture();
  const wind=gl.createTexture();
  const skyColor=gl.createTexture();
  const hazeColor=gl.createTexture();
  const hazeTarget=gl.createFramebuffer();
  const reflectionTarget=gl.createFramebuffer();
  const environment = gl.createTexture();
  const inclusion = gl.createTexture();
  if (!hazeColor || !hazeTarget || !environment || !inclusion || !bank || !wind || !skyColor || !reflectionTarget) {
    gl.deleteFramebuffer(hazeTarget);
    gl.deleteTexture(hazeColor);
    gl.deleteFramebuffer(reflectionTarget);
    for(const tex of [bank,wind,skyColor])gl.deleteTexture(tex);
    gl.deleteTexture(environment); gl.deleteTexture(inclusion);
    for(const p of programs) gl.deleteProgram(p);
    return;
  }
  const skyLoc=(s:string)=>gl.getUniformLocation(sky,s);
  const pathSky=skyLoc('path'), pathSea=gl.getUniformLocation(lens,'path');
  const skyTime=skyLoc('t'), skyView=skyLoc('eyeShift'), skyCenter=skyLoc('anchor'), skyGaze=skyLoc('gaze');
  const skyEdge=skyLoc('seaLevel'), seaEdge=gl.getUniformLocation(lens,'seaLevel');
  const skyTurn=skyLoc('bankTurn');
  windTile(gl,wind);
  gl.useProgram(sky);
  gl.uniform1i(skyLoc('field'),0);
  gl.uniform1i(skyLoc('cloudMap'),7);
  gl.uniform1i(skyLoc('firmament'),5);
  gl.uniform1i(skyLoc('flowMap'),9);
  gl.useProgram(lens);
  gl.uniform1i(gl.getUniformLocation(lens,'heavens'),8);
  gl.uniform1i(gl.getUniformLocation(lens,'distant'),10);
  gl.uniform1i(gl.getUniformLocation(lens,'nearMist'),7);
  gl.uniform1i(gl.getUniformLocation(lens,'flowMap'),9);
  gl.useProgram(prism);
  gl.uniform1i(gl.getUniformLocation(prism,'firmament'),5);
  gl.uniform1i(gl.getUniformLocation(prism,'vein'),6);
  const glass = riftGlass(gl, prism);
  const painted = gl.createTexture();
  const target = gl.createFramebuffer();
  const typeSheet = gl.createTexture();
  const sources = [...visions, ...echoArt];
  let disposed = false;
  const scenes = sources.map((src, i) => {
    const image = new Image();
    image.decoding = 'async';
    image.fetchPriority = i === 0 ? 'high' : 'low';
    // Login never leaves the ranked facet. Preserve shader texture indices,
    // but skip the other rooms and their echoes until HOME actually opens.
    if (!login || i === 0 || i === visions.length || i === visions.length + 1) image.src = src;
    return { tex: gl.createTexture(), image };
  });
  function dispose() {
    disposed = true;
    glass?.dispose();
    gl.deleteFramebuffer(target);
    for (const { tex } of scenes) {
      gl.deleteTexture(tex);
    }
    gl.deleteFramebuffer(hazeTarget);
    gl.deleteTexture(hazeColor);
    gl.deleteFramebuffer(reflectionTarget);
    gl.deleteTexture(bank);
    gl.deleteTexture(skyColor);
    gl.deleteTexture(wind);
    gl.deleteProgram(sky);
    gl.deleteTexture(environment);
    gl.deleteTexture(inclusion);
    gl.deleteTexture(typeSheet);
    gl.deleteTexture(painted);
    gl.deleteProgram(bake);
    gl.deleteProgram(lens);
  }
  if (!painted || !glass || !bake || !lens || !target || !typeSheet || scenes.some((s) => !s.tex)) {
    dispose();
    return;
  }
  const eyeShift=gl.getUniformLocation(lens,'eyeShift');
  const arrival = gl.getUniformLocation(lens, 'arrival');
  const time = gl.getUniformLocation(lens, 't');
  const camera = gl.getUniformLocation(lens, 'camera');
  const portal = gl.getUniformLocation(lens, 'portal');
  gl.useProgram(lens);
  const across = gl.getUniformLocation(lens, 'across');
  const optics = gl.getUniformLocation(lens, 'optics');
  const gaze = gl.getUniformLocation(lens, 'gaze');
  const anchor = gl.getUniformLocation(lens, 'anchor');
  const runs = gl.getUniformLocation(lens, 'runs');
  const rowInk = gl.getUniformLocation(lens, 'rowInk');
  const typeEnter = gl.getUniformLocation(lens, 'typeEnter');
  const direction = gl.getUniformLocation(lens, 'direction');
  const { tile, pitches } = lettering();
  gl.uniform1f(gl.getUniformLocation(lens, 'clockRate'), document.body.dataset.slow === 'true' ? 0.25 : 1);
  gl.uniform1i(gl.getUniformLocation(lens, 'typeSheet'), 3);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, typeSheet);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tile);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  scenes.forEach(({ tex }) => {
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
  });
  // Decode off the render path. Never submit a batch of full plates and
  // their mip chains in a single frame during the logo disintegration.
  async function upload() {
    const queue = [scenes[0], ...scenes.slice(visions.length, visions.length + 2),
      ...scenes.slice(1, visions.length), ...scenes.slice(visions.length + 2)];
    for (const { tex, image } of queue) {
      if (disposed || gl.isContextLost()) return;
      if (!image.src) continue;
      let bitmap: ImageBitmap | undefined;
      try {
        await image.decode();
        const span = Math.min(innerWidth, innerHeight) * devicePixelRatio;
        const width = Math.min(image.naturalWidth, Math.max(1536, Math.ceil(span * 1.45)));
        if (typeof createImageBitmap === 'function') {
          bitmap = await createImageBitmap(image, { resizeWidth: width, resizeQuality: 'medium' })
            .catch(() => undefined);
        }
        await new Promise(requestAnimationFrame);
        if (disposed || gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap ?? image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.activeTexture(gl.TEXTURE0);
        view.refresh?.();
      } catch {
        // Keep the approved login still if the central facet failed to load.
        if (login && image === scenes[0].image) {
          dispose();
          throw new Error("Login facet unavailable");
        }
        // The neutral backing remains usable if another plate is unavailable.
      } finally {
        bitmap?.close();
      }
    }
  }
  async function loadSurface(texture:WebGLTexture,unit:number,name:string) {
    const tile = new Image();
    tile.src = '/art/home/opal/'+name+'.webp';
    tile.fetchPriority = 'high';
    await tile.decode();
    if (gl.isContextLost() || disposed) return;
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile);
    for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,axis,gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  }
  try {
    await Promise.all([loadSurface(environment,5,'sky'),loadSurface(inclusion,6,'vein'),loadSurface(bank,7,'cloudbank')]);
  } catch(e) {
    dispose();
    throw e;
  }
  // The world-space track drives the hero. Two damped followers carry
  // different depths of atmosphere, including reversals during a skip.
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const rate=document.body.dataset.slow==='true' ? .25 : 1;
  let prevT=-1;
  const far=[0,0], lee=[0,0];
  // Behind the form, replace the still only once its actual artwork is ready.
  if (login) await upload();
  else void upload();
  gl.activeTexture(gl.TEXTURE0);
  {
    gl.bindTexture(gl.TEXTURE_2D, painted);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  return {
    dispose,
    launch: glass.launch,
    resize(x: number, y: number, span: number) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      for (const p of [sky, lens, bake]) {
        gl.useProgram(p);
        gl.uniform2f(gl.getUniformLocation(p, 'size'), w, h);
        gl.uniform2f(gl.getUniformLocation(p, 'focus'), x, y);
        gl.uniform1f(gl.getUniformLocation(p, 'span'), span * w);
      }
      gl.viewport(0, 0, w, h);
      gl.activeTexture(gl.TEXTURE10);
      gl.bindTexture(gl.TEXTURE_2D,hazeColor);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,hazeTarget);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,hazeColor,0);
      gl.activeTexture(gl.TEXTURE8);
      gl.bindTexture(gl.TEXTURE_2D,skyColor);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,reflectionTarget);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,skyColor,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE0);
      {
        gl.bindTexture(gl.TEXTURE_2D,painted);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, painted, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.useProgram(lens);
    },
    draw(t: number) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, painted);
      gl.useProgram(lens);
      const pose=glass.track(t);
      const dt=(t-prevT)*rate;
      const snap=prevT<0 || reduced.matches;
      prevT=t;
      for(let i=0;i<2;i++){
        const dst=i===0?pose[0]:pose[1]+.023;
        far[i]+=(dst-far[i])*(snap?1:1-Math.exp(-dt/.107));
        lee[i]+=(dst-lee[i])*(snap?1:1-Math.exp(-dt/.045));
      }
      const path:[number,number,number,number]=
        [lee[0]*.093,.115*Math.tanh(lee[1]*.82),lee[0]-far[0],lee[1]-far[1]];
      const eye:[number,number,number]=
        [1.25*Math.tanh(far[0]*1.06),1.13*Math.tanh(far[1]*.89),-.1216];
      {
        const aspect=gl.drawingBufferWidth/gl.drawingBufferHeight;
        const horizon=.695+.106*Math.min(1,Math.max(0,(aspect-.59)/.86));
        gl.useProgram(sky);
        gl.bindFramebuffer(gl.FRAMEBUFFER,reflectionTarget);
        gl.uniform4f(pathSky,...path);
        gl.uniform1f(skyEdge,horizon);
        gl.uniform1f(skyTime,t);
        gl.uniform1f(skyTurn,Math.abs(view.direction)*view.shift);
        gl.uniform3f(skyView,...eye);
        gl.uniform2f(skyCenter,view.anchorX,view.anchorY);
        gl.uniform2f(skyGaze,view.lookX,view.lookY);
        gl.drawArrays(gl.TRIANGLES,0,3);
        {
          gl.bindFramebuffer(gl.FRAMEBUFFER,hazeTarget);
          gl.clearColor(0,0,0,0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(prism);
          glass.draw(t,scenes,true);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.useProgram(lens);
        gl.uniform4f(pathSea,...path);
        gl.uniform1f(seaEdge,horizon);
      }
      const opening = glass.progress();
      gl.uniform1f(arrival, opening);
      gl.uniform3f(eyeShift,eye[0],eye[1],eye[2] - 0.27 * (flightDistance(1) - flightDistance(opening)));
      gl.uniform2f(gaze, view.lookX, view.lookY);
      gl.uniform3f(optics, view.defocus, view.typePulse, view.typeOffset);
      gl.uniform1f(direction, view.direction);
      gl.uniform1f(typeEnter, view.typeEnter);
      gl.uniform4f(rowInk, view.rowScale[0], view.rowScale[1], view.rowScale[2], view.solidLight);
      gl.uniform2f(anchor, view.anchorX, view.anchorY);
      gl.uniform4f(runs, view.previous, pitches[view.previous] ?? 1, view.index, pitches[view.index] ?? 1);
      gl.uniform4f(across, view.radius, view.progress, view.shift, Number(view.previous === 3));
      gl.uniform4f(camera, view.x, view.y, view.zoom, view.angle);
      gl.uniform4f(portal, view.amount, view.dx, view.dy, view.light);
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(prism);
      glass.draw(t, scenes);
      gl.useProgram(lens);
    },
  };
}
