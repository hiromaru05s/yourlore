// B06. Sample the real HOME crop through two moving banks of dawn mist.
const fragment = `#version 300 es
precision highp float;
uniform sampler2D hero;
uniform sampler2D sky;
uniform vec4 crop;
uniform vec2 size;
uniform float t;
in vec2 uv;
out vec4 pixel;
float s(float a,float b){return smoothstep(a,b,t);}
float hash(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float cloud(vec2 p){
 mat2 m=mat2(1.66,1.21,-1.21,1.66);
 float n=.0;
 for(int i=0;i<5;i++){n+=noise(p)*(.51*exp2(-float(i)));p=m*p+8.5;}
 return n;
}
vec2 fit(vec2 pos){return (pos*size-crop.xy)/crop.zw;}
const vec3 navy=vec3(.022,.055,.112);
float sq(float a){return a*a;}
vec3 picture(vec2 pos){
  vec3 base=texture(hero,pos).rgb;
  float v=smoothstep(-.005,.16,pos.x)*smoothstep(-.01,.06,pos.y)*(1.-smoothstep(.978,1.02,pos.y));
  return mix(navy,base,v);
}
vec3 lens(vec2 p,float radius){
  vec3 col=vec3(0.);
  for(int i=0;i<16;i++){
    float q=float(i)+.5;
    vec2 dir=vec2(cos(q*2.4),sin(q*2.4));
    col+=picture(p+dir*sqrt(q/16.)*radius);
  }
  return col/16.;
}
void main(){
  // The density of each fog bank depends on its distance, not on a wipe boundary.
  vec2 pp=(uv-.5)*size/min(size.x,size.y);
  float near=cloud(pp*vec2(2.9,4.5)+vec2(-.45*t,t*.55));
  float far=cloud(pp*vec2(3.9,6.4)+vec2(.18*t,t*.24)+near*.82);
  float vapor=clamp(.5*near+.64*far,0.,1.);
  vec2 p=fit((uv-.5)/(1.+.048*(1.-s(.13,.69)))+.5);
  float front=smoothstep(.09,.74,t+.26*(far-.5));
  float fog=(.28+.6*vapor)*s(.01,.35)*(1.-s(.37,.74));
  vec3 col=lens(p,.017*sq(1.-front));
  // Re-use the actual dawn colours along the sky line.
  vec3 haze=texture(sky,vec2(uv.x*.54+.23,.54+.31*vapor)).rgb;
  vec3 mist=mix(navy,vec3(.82,.887,.98),smoothstep(.1,.85,vapor));
  mist=mix(mist,haze,.33);
  col=mix(col*mix(vec3(.56,.69,.91),vec3(1.),front),mist,fog);
  float a=smoothstep(.095,.58,t+.09*(vapor-.5));
  pixel=vec4(col,a*(1.-s(.465,.728)));
}
`;

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.-1.,0,1);
  uv=vec2(p.x,1.-p.y);
}`;

function compile(gl: WebGL2RenderingContext, program: WebGLProgram, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) throw Error('Shader unavailable');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  gl.attachShader(program, shader);
  gl.deleteShader(shader);
}

/** One short-lived layer above the loader. Never wait for an optional texture or GPU. */
export function openingClouds(hero: HTMLImageElement, sky: HTMLImageElement) {
  if (!sky.naturalWidth || !hero.naturalWidth) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {antialias: false, premultipliedAlpha: false});
  if (!gl) return;
  function dispose() {
    canvas.remove();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  try {
    const program = gl.createProgram();
    if (!program) throw Error('Program unavailable');
    compile(gl, program, gl.VERTEX_SHADER, vertex);
    compile(gl, program, gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Cloud program unavailable');
    gl.useProgram(program);
    const loc = (key: string) => gl.getUniformLocation(program, key);
    for (const [index, image] of [hero, sky].entries()) {
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(loc(index ? 'sky' : 'hero'), index);
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('Texture unavailable');
    const time = loc('t'), size = loc('size'), crop = loc('crop');
    let width = 0, height = 0;
    canvas.dataset.opening = 'clouds';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483647';
    document.body.append(canvas);
    return {
      draw(t: number) {
        if (t >= .728 || gl.isContextLost()) {
          canvas.hidden = true;
          return;
        }
        if (innerWidth !== width || innerHeight !== height) {
          width = innerWidth;
          height = innerHeight;
          const dpr = Math.min(devicePixelRatio, 2, 1920 / Math.max(width, height));
          canvas.width = Math.round(width * dpr);
          canvas.height = Math.round(height * dpr);
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.uniform2f(size, width, height);
          // Match object-fit: cover, including the portrait layout and the left vignette.
          const box = hero.getBoundingClientRect();
          const [x,y] = getComputedStyle(hero).objectPosition.split(' ').map(p => parseFloat(p) / 100);
          const scale = Math.max(box.width / hero.naturalWidth, box.height / hero.naturalHeight);
          const w = hero.naturalWidth * scale, h = hero.naturalHeight * scale;
          gl.uniform4f(crop, box.x + (box.width-w)*x, box.y + (box.height-h)*y, w, h);
        }
        gl.uniform1f(time, t);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      dispose,
    };
  } catch {
    dispose();
    return;
  }
}
