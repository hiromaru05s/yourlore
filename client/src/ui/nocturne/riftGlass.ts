import distanceGlass from './distance.glsl?raw';
import paintedGlass from './painted.glsl?raw';
import { drift, flightDistance, type Fracture } from './riftFracture';
import { view } from './flash/camera';

// Local coordinates face the viewer. Every plate has two broad faces, a broken
// bevel and a thin polished edge. Winding is clockwise in screen coordinates.
import { cuts, type Point } from './riftCuts';
import { stops, travel, project, echoes, echoPose, resting, type Vec } from './riftPath';

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 surface;
uniform vec3 position, angles;
uniform vec4 style;
uniform vec2 aspect;
out vec3 N, eye;
out vec2 local, material;
mat2 turn(float a) {return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 rotatePiece(vec3 v) {
  v.yz=turn(angles.x)*v.yz;
  v.xz=turn(angles.y)*v.xz;
  v.xy=turn(angles.z)*v.xy;
  return v;
}
void main() {
  vec3 surfacePoint=point;
  if(style.w < -1.5) surfacePoint.z*=style.z;
  vec3 p=rotatePiece(surfacePoint)*position.z;
  float w=1.+p.z*.63;
  vec2 clip=position.xy*w + p.xy*aspect;
  gl_Position=vec4(clip,0.,w);
  local=point.xy;
  N=rotatePiece(normal);
  eye=vec3(clip/aspect,1.62*w);
  material=surface;
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 N, eye;
in vec2 local, material;
uniform sampler2D space, art;

uniform vec3 windowUV;
uniform float visibility;
uniform vec4 style; // image weight, edge light, image scale, subject
uniform vec3 air; // seconds, room depth, turn
uniform vec2 size, aspect;
out vec4 frag;
float sq(float x){return x*x;}
float gleam(float x){return exp(-x*x);}
${paintedGlass}
${distanceGlass}
void main(){
  vec2 screen=gl_FragCoord.xy/size;
  vec3 n=normalize(N), v=normalize(eye);
  vec3 ray=reflect(v,n);
  float fres=pow(1.-abs(dot(n,v)),3.);
  float rim=material.x, cut=material.y;
  if(style.w==-1.){
    frag=farCrystal(n,ray,rim,cut);
    return;
  }
  if(style.w>=-1.) {
    vec3 paint=paintedGlass(n,ray,screen,rim,cut);
    if(style.w>=9.){
      // Secondary image windows share the same ambient planes as the
      // debris. Preserve their picture, but remove the dark double contour.
      vec3 tint=texture(skyPlate,screen).rgb;
      vec3 surface=farCrystal(n,ray,rim,cut).rgb;
      float edgeWidth=clamp(fwidth(rim)*1.22,.043,.28);
      float face=(1.-step(.5,cut))*smoothstep(.0,edgeWidth*2.1,rim);
      float front=smoothstep(.0,.14,position.z);
      vec3 image=paint*.86+tint*.145+vec3(.041,.048,.097);
      paint=mix(surface,image,(.47+.46*front)*face);
    }
    frag=vec4(paint,visibility);
    return;
  }
  float facet=step(.1,cut);
  float phase=air.x*.105;
  vec2 r=ray.xy + vec2(.042*sin(phase),.038*cos(phase));
  vec2 displacement=.12*n.xy+.022*local*(.5+fres)+.09*facet*ray.xy;
  vec2 s=clamp(screen+displacement,.002,.998);
  vec3 back=texture(space,s).rgb;
  vec3 reflected=texture(space,fract(.5+r*.53)).rgb;
  float cold=smoothstep(-.65,.55,r.x+local.y*.4);
  vec3 tint=mix(vec3(.62,.37,1.),vec3(.28,.73,1.),cold);
  // Reflections of long apertures. Razor thin white light at grazing incidence.
  float u=dot(r,vec2(.56,.83))+.065*local.y;
  float k=dot(r,vec2(.83,-.56))+.04*local.x;
  float spec=.62*gleam((u+.47)*15.)+.92*gleam((k-.74)*30.)+.8*gleam((u-.18)*47.);
  float slit=gleam((u+.49)*145.)+.65*gleam((k-.74)*105.);
  float soft=.46*gleam((u+.45)*4.)+.43*gleam((k-.7)*7.)+.22*gleam((u-.22)*10.);
  float brightness=style.y;
  vec3 glass=back*.49+reflected*(.22+.8*fres)+tint*(.014+.15*fres+.26*soft);
  float silver=gleam((u-.34)*18.)+.75*gleam((k+.52)*28.);
  glass+=vec3(.83,.88,1.)*silver*(facet*.62+.1)*(.56+.44*cos(r.y*14.));
  glass+=tint*spec*(.23+facet*.62)+vec3(.94,.95,1.)*slit*.46;
  if(style.x>0. && cut<1.5){
    vec2 pos=local;
    // A reflection is trapped inside the broken edge, not painted on the side.
    pos*=1.-.24*facet;
    pos-=n.xy*.06*facet;
    vec2 uv=pos*vec2(style.w==3.?.454:.42,.412)/style.z+vec2(.5,.50);
    if(style.w==3.)uv.x+=.025*pos.x*pos.x*pos.x;
    if(style.w>=5.)uv+=vec2(-.086,-.012);
    if(windowUV.z>0.) uv=windowUV.xy+pos*windowUV.z*vec2(1.,float(textureSize(art,0).x)/float(textureSize(art,0).y));
    vec2 split=(n.xy+.35*pos)*(.0017+.02*facet);
    vec3 img=texture(art,uv).rgb;
    img.r=texture(art,uv+split).r;
    img.b=texture(art,uv-split).b;
    float gray=dot(img,vec3(.21,.72,.07));
    img=mix(img,vec3(gray),.12+.16*air.y);
    img=img*vec3(.97,.98,1.06)+vec3(.018,.02,.065);
    float density=style.x*(1.-.74*facet)*(.85-.26*smoothstep(.48,1.09,length(local)));
    if(style.w>=5. && windowUV.z==0.)density*=.82;
    float inside = exp(-rim*8.);
    float glancing = smoothstep(.65,1.,abs(dot(local,vec2(.82,-.48))));
    float coat = min(1.,inside*.72+glancing*.46+facet*.22);
    glass=mix(glass,img,density*(1.-coat*.86))+glass*.22;
    glass+=tint*inside*(.075+.13*facet);
    glass+=vec3(.51,.62,.96)*(.11+.11*facet)*smoothstep(-.02,.01,local.x*.56+local.y+n.x-.45)*gleam((local.x*.56+local.y+n.x-.46)*3.5);
    float streak=dot(local,vec2(.81,.51))+n.x*1.98;
    glass+=tint*.19*gleam((streak+.71)*5.)+vec3(.24,.33,.52)*.16*gleam((streak-.52)*23.);
    glass+=tint*(.06+.14*facet)*gleam((streak-.42+air.z*2.)*7.);
  }
  float edge=1.-smoothstep(0.,max(.001,1.13*fwidth(rim)),rim);
  float streak=.5+.5*sin(local.x*5.+local.y*3.+ray.z*2.+phase);
  glass+=tint*facet*(.04+.125*streak+.11*fres);
  float sun=gleam((u+.27+local.y*.4)*14.);
  glass+=vec3(.9,.96,1.)*sun*facet*.72;
  glass+=vec3(.88,.94,1.)*edge*(.22+.88*streak+spec);
  glass+=tint*exp(-rim*26.)*(.03+.11*streak);
  float falloff=smoothstep(.06,.39,screen.x);
  vec3 outputColor=glass*brightness*mix(.49,1.,falloff);
  if(style.w < -1.5){
    // At rest the face samples the exact pixel behind the seam. Turning it
    // exchanges transmitted light for the same reflected sky as HOME.
    vec2 source=windowUV.xy+local*windowUV.z*abs(aspect)*.5;
    vec3 transmitted=texture(art,source+.027*n.xy*style.z).rgb;
    outputColor=mix(transmitted,outputColor,style.z);
  }
  frag=vec4(outputColor,visibility);
}`;

function prism(points: Point[], depth: number, seed: number, bevel = 1) {
  const vertices: number[] = [];
  const ring = (f: number, z: number): Vec[] =>
    points.map(([x, y], i) => {
      const split = Math.sin(i * 137.83 + seed);
      const a = f === 1 ? 1 : f < 0.9 ? 1 - 0.013 - 0.145 * (0.5 + 0.5 * split) ** 2 : 0.965 + split * 0.028;
      const inset = 1 - (1 - a) * bevel;
      return [x * inset, y * inset, z];
    });
  const front = ring(0.875, -depth),
    edge = ring(1, -depth * 0.45),
    back = ring(0.972, depth * 0.68);
  function tri(a: Vec, b: Vec, c: Vec, kind: number, uv: Vec) {
    const [x, y, z] = b.map((q, i) => q - a[i]),
      [u, v, w] = c.map((q, i) => q - a[i]);
    const n = [y * w - z * v, z * u - x * w, x * v - y * u];
    const l = Math.hypot(...n) || 1;
    for (const [i, p] of [a, b, c].entries()) vertices.push(...p, ...n.map((q) => q / l), uv[i], kind);
  }
  points.forEach((_, i) => {
    const j = (i + 1) % points.length;
    tri([0, 0, -depth], front[i], front[j], 0, [1, 0, 0]);
    tri(front[i], edge[i], edge[j], 1, [1, 0, 0]);
    tri(front[i], edge[j], front[j], 1, [1, 0, 1]);
    tri(edge[i], back[i], back[j], 2, [0, 1, 1]);
    tri(edge[i], back[j], edge[j], 2, [0, 1, 0]);
    tri([0, 0, depth * 0.68], back[j], back[i], 3, [1, 0, 0]);
  });
  return vertices;
}
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export const glassShaders = { fragment, vertex };
export function riftGlass(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const buffer = gl.createBuffer(),
    array = gl.createVertexArray();
  if (!buffer || !array) {
    gl.deleteProgram(program);
    gl.deleteBuffer(buffer);
    gl.deleteVertexArray(array);
    return;
  }
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const size = uniform('size'),
    aspect = uniform('aspect'),
    position = uniform('position'),
    angles = uniform('angles');
  const crop = uniform('windowUV'),
    opacity = uniform('visibility');
  const style = uniform('style'),
    air = uniform('air');
  gl.useProgram(program);
  gl.uniform1i(uniform('space'), 0);
  gl.uniform1i(uniform('art'), 4);
  gl.uniform1i(uniform('skyPlate'),8);
  const plateSize=uniform('plateSize');
  let seed = 376;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pieces = cuts.map((pts, i) => prism(pts, 0.052, i));
  const field = Array.from({ length: 148 }, (_, i) => {
    const n = i < 5 ? 6 : 3 + Math.floor(rand() * 4);
    const ratio = 0.1 + rand() * 0.68;
    const shape = Array.from({ length: n }, (_, j): Point => {
      const a = ((j + 0.6 * rand()) / n) * Math.PI * 2;
      return [Math.cos(a), ratio * Math.sin(a)];
    });
    pieces.push(prism(shape, 0.036 + rand() * 0.077, i));
    const x = rand() * 1.18 - 0.09,
      y = rand() * 1.24 - 0.12;
    return {
      x,
      y,
      r: i < 8 ? 0.115 + rand() * 0.13 : i < 28 ? 0.046 + rand() * 0.08 : 0.008 + rand() ** 3 * 0.046,
      a: rand() * 6.28,
      b: rand() * 6.28,
      c: rand() * 6.28,
      speed: rand() - 0.5,
      shine: 0.21 + rand() * 0.73,
    };
  });
  let offset = 0;
  const ranges = pieces.map((p) => {
    const i = offset;
    offset += p.length / 8;
    return [i, p.length / 8];
  });
  function upload(vao: WebGLVertexArrayObject, data: WebGLBuffer, shapes: number[][]) {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, data);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shapes.flat()), gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, 32, i * 12);
    }
    gl.bindVertexArray(null);
  }
  upload(array, buffer, pieces);
  let arrival = 1;
  let shell: { mesh: Fracture; tex: WebGLTexture; vao: WebGLVertexArrayObject; data: WebGLBuffer } | undefined;
  function release() {
    arrival = 1;
    if (!shell) return;
    gl.deleteTexture(shell.tex);
    gl.deleteVertexArray(shell.vao);
    gl.deleteBuffer(shell.data);
    shell = undefined;
  }
  function launch(mesh: Fracture, sky: HTMLCanvasElement) {
    release();
    const tex = gl.createTexture(),
      vao = gl.createVertexArray(),
      data = gl.createBuffer();
    if (!tex || !vao || !data) {
      gl.deleteTexture(tex);
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(data);
      return;
    }
    shell = { mesh, tex, vao, data };
    try {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sky);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      upload(
        vao,
        data,
        mesh.shards.map((piece, i) => prism(piece.edge, Math.min(0.068, 0.0032 / piece.radius), i, 0.41)),
      );
    } catch {
      release();
      return;
    } finally {
      gl.activeTexture(gl.TEXTURE0);
    }
    arrival = 0;
    return (progress: number) => {
      if (shell?.tex !== tex) return;
      arrival = progress;
      if (progress >= 1) release();
    };
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rate = document.body.dataset.slow === 'true' ? 0.25 : 1;
  const echoStart = echoes.map(() => 0);
  let selected = 0;
  const weights = stops.map((_, i) => Number(!i));
  let camera = stops[0],
    origin = camera;
  let eye: Vec = [0, 0, 0];
  const wrap = (v: number) => v - Math.floor((v + 0.22) / 1.44) * 1.44;
  let start = -9,
    from = weights.slice();
  return {
    launch,
    progress: () => arrival,
    track(t: number) {
      if (view.index !== selected) {
        selected = view.index;
        if (echoes[selected]) echoStart[selected] = t;
        origin = camera;
        from = weights.slice();
        start = t;
      }
      if (arrival < 1) echoStart[0] = t;
      const elapsed = reduced.matches ? 1 : (t - start) * rate;
      // For mode changes use the exact frame that positions the lettering.
      const j = view.direction ? view.progress : clamp(elapsed / 0.43);
      const progress = smooth(1 - (1 - j) ** 1.45);
      camera = travel(origin, stops[selected], progress);
      // The distant sky travels less than the debris. Bound the change of
      // field of view so that the horizon stays calm even on a four-row skip.
      eye = [
        camera.x + 0.42 * Math.sin(camera.yaw),
        camera.y + 0.38 * Math.sin(camera.pitch),
        0.19 * camera.z - (camera.range - 1.38),
      ];
      const k = view.direction ? smooth(j/.81) : smooth(elapsed / 0.31);
      for (let i = 0; i < weights.length; i++) weights[i] = from[i] + (Number(i === selected) - from[i]) * k;
      return eye;
    },
    draw(t: number, scenes: { tex: WebGLTexture | null }[], far=false) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      const unit = Math.min(h, w * 1.23);
      const elapsed = reduced.matches ? 1 : (t - start) * rate;
      const p = view.amount;
      gl.useProgram(program);
      gl.bindVertexArray(array);
      gl.enable(gl.CULL_FACE);
      gl.frontFace(gl.CW);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, scenes[selected].tex);
      gl.uniform2f(size, w, h);
      gl.uniform2f(plateSize,w,h);
      gl.uniform2f(aspect, (2 * unit) / w, (-2 * unit) / h);
      gl.uniform3f(air, t, p, clamp(1 - elapsed / 0.53));
      function draw(
        i: number,
        x: number,
        y: number,
        r: number,
        a: number,
        b: number,
        c: number,
        light: number,
        ink = 0,
        zoom = 1,
        id = -1,
      ) {
        gl.uniform3f(position, x * 2 - 1, 1 - y * 2, r);
        gl.uniform3f(angles, a, b, c);
        gl.uniform4f(style, ink, light, zoom, id);
        gl.drawArrays(gl.TRIANGLES, ranges[i][0], ranges[i][1]);
      }
      gl.uniform1f(opacity, 1);
      gl.uniform3f(crop, 0, 0, 0);
      // The permanent field starts in the fracture volume and coasts into
      // its original orbits. The extra displacement and its velocity end at zero.
      const distance = flightDistance(arrival);
      const remaining = flightDistance(1) - distance;
      const settle = remaining / flightDistance(1);
      // Keep the distant debris in premultiplied colour until the lens
      // integrates its footprint. Full-resolution window art stays separate.
      if(far){
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      }
      if (far) for (let i = 0; i < field.length; i++) {
        const d = field[i],
          q = t * d.speed;
        const depth = far ? .058+Math.min(.55,d.r*2.83) : .096+Math.min(.81,d.r*3.9);
        const scale = far ? 1/(1-.12*camera.z*depth) : 1 / (1 - eye[2] * depth);
        const x =
          wrap(0.5 + (d.x - 0.5 + 0.032 * Math.sin(q * 0.21 + d.a) - (eye[0] * depth * unit) / w) * scale) +
          view.lookX * (5 + 90 * d.r);
        const y =
          wrap(0.5 + (d.y - 0.5 + 0.064 * Math.cos(q * 0.34 + d.b) - (eye[1] * depth * unit) / h) * scale) +
          view.lookY * (5 + 90 * d.r);
        const gap = Math.hypot(((x - view.x) * w) / unit, ((y - view.y) * h) / unit);
        const clear = smooth((gap - 0.29) / 0.18);
        const perspective = 1 / (1 + remaining * (0.23 + 1.9 * depth));
        const r = d.r * scale * (i < 8 ? 0.48 + 0.52 * clear : 1);
        if(far && arrival===1 && (x < -r*unit/w*1.3 || x > 1+r*unit/w*1.3 ||
           y < -r*unit/h*1.3 || y > 1+r*unit/h*1.3))continue;
        draw(
          i + stops.length,
          0.5 + (x - 0.5) * perspective,
          0.415 + (y - 0.415) * perspective,
          r * perspective,
          d.a + q * 0.23 + settle * d.speed * 8,
          d.b + q * 0.39 - camera.yaw + settle * 3.5,
          d.c + q * 0.09 + settle * d.speed * 3,
          d.shine * (0.64 + 0.68 * clear) * (1 - 0.63 * p),
          0, far?d.c:1,
        );
      }
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if(far){
        gl.disable(gl.BLEND);
        gl.frontFace(gl.CCW);
        gl.disable(gl.CULL_FACE);
        gl.bindVertexArray(null);
        return;
      }
      // Pass through the volume between the cracked surface and the
      // ranked facet. Use the actual field prisms and their reflections.
      if (arrival < 1) {
        for (const [i, d] of field.entries()) {
          const depth = 0.77 + (d.b / 6.28) * 8.18 - distance;
          if (depth <= 0.06 || depth > 4.5) continue;
          const radial = (0.28 + 1.46 * Math.abs(d.speed)) / depth;
          const x = 0.5 + Math.sin(d.c) * radial * unit / w;
          const y = 0.415 + Math.cos(d.c) * radial * unit / h;
          const r = (0.025 + d.r * 0.85) / depth;
          if (Math.abs(x - 0.5) > 0.5 + r * unit / w || Math.abs(y - 0.5) > 0.5 + r * unit / h) continue;
          gl.uniform1f(opacity, smooth((4.5 - depth) / 2.7) * smooth(arrival / 0.16));
          draw(i + stops.length, x, y, r, d.a + distance * d.speed, d.b - distance * 0.35,
            d.c + distance * 0.24, d.shine * 1.45);
        }
      }
      const approach = 1 - 1 / (1 + remaining * 0.82);
      const details = (i: number, near: boolean) => {
        const k = weights[i] * (1 - p);
        if (k < 0.01 || !echoes[i]) return;
        const age = reduced.matches ? 0 : (t - echoStart[i]) * rate;
        if (age > 19) return;
        gl.uniform1f(opacity, smooth(k) * smooth((arrival - 0.38) / 0.49));
        echoes[i].forEach((_, j) => {
          const { x: dx, y: dy, z: dz, size, tilt, pitch, roll } = echoPose(i, j, age);
          if ((dz < 0) !== near) return;
          gl.bindTexture(gl.TEXTURE_2D, scenes[stops.length + i * 2 + j].tex);
          const f = project(camera, i, dx, dy, dz);
          const x = view.x + (f.x * unit) / w + view.lookX * (7 - dz * 10);
          const y = view.y + (f.y * unit) / h + view.lookY * (7 - dz * 10);
          gl.uniform3f(crop, 0.5, i === 1 && j ? 0.5 : i === 4 || (i === 2 && !j) ? 0.44 : 0.33, i === 1 && j ? 0.25 : 0.4);
          draw(
            (i + 2 + j * 3) % cuts.length,
            x + (0.5 - x) * approach,
            y + (0.415 - y) * approach,
            size * f.scale * (w < h ? 0.78 : 1) * (1 - 0.78 * approach),
            f.pitch + pitch + 0.07 * Math.cos(t * 0.33 + i),
            f.yaw + tilt + approach * (j ? 2.5 : -2.2) + 0.08 * Math.sin(t * 0.53 + j),
            roll + 0.039 * Math.sin(t * 0.4 + i),
            (0.63 + 0.18 * Math.cos(tilt * 2)) * k,
            0.62 * k,
            1,
            i + 10,
          );
        });
      };
      const order = stops.map((_, i) => i).sort((a, b) => weights[a] - weights[b]);
      for (const i of order) {
        const face = project(camera, i),
          k = weights[i];
        // Keep the departing and arriving windows in the composition
        // even across a four-stop jump. Angles still follow the orbit.
        const span=Math.hypot(face.x,face.y);
        const bound=.162+.181*(face.x ** 2)/Math.max(.001,span ** 2);
        const bend=span>.18
          ? (.18+bound*Math.tanh((span-.18)/bound))/span : 1;
        const x = view.x + (face.x * bend * unit) / w + view.lookX * 4;
        const y = view.y + (face.y * bend * unit) / h + view.lookY * 4;
        const r = face.scale * (.81+.19*k) * view.radius * view.zoom * (w < h ? 0.98 : 1.12) * (1 + 0.36 * p);
        const a = resting[i];
        const tilt=.92*Math.tanh(face.yaw/.92);
        const rx = a[0] + face.pitch + 0.036 * Math.sin(t * 0.47 + i) + view.lookY * 28;
        const ry = a[1] + tilt + 0.054 * Math.cos(t * 0.31 + i) + view.lookX * 33;
        const rz = a[2] + 0.016 * Math.sin(0.37 * t + i) + view.angle;
        details(i, false);
        gl.uniform3f(crop, 0, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, scenes[i].tex);
        const brightness =
          (0.12 + 0.2 * (1 - smooth(Math.hypot(face.x, face.y))) + 0.77 * k) *
          smooth((face.distance - 0.15) / 0.58);
        // Layer the distant detail, the main face and any nearer detail.
        gl.uniform1f(opacity, smooth(k * 3) * smooth(arrival / 0.27));
        draw(
          i,
          k > 0 ? x + (0.5 - x) * approach : -8,
          y + (0.415 - y) * approach,
          r * (1 - approach),
          rx - 0.61 * approach,
          ry + 1.46 * approach,
          rz - 0.72 * approach,
          Math.max(brightness,.26+.81*k)+.17*Math.sin(Math.PI*k),
          smooth(k) * 0.68 * smooth((arrival - 0.34) / 0.52),
          1,
          i,
        );
        details(i, true);
      }
      if (shell) {
        gl.bindVertexArray(shell.vao);
        gl.bindTexture(gl.TEXTURE_2D, shell.tex);
        const short = Math.min(w, h);
        const { width, height } = shell.mesh;
        const plane = Math.min(width, height);
        gl.uniform2f(aspect, (2 * plane) / width, (-2 * plane) / height);
        let first = 0;
        for (const piece of shell.mesh.shards) {
          const { k, dx, dy, zoom, alpha } = drift(piece, arrival);
          const count = piece.edge.length * 18;
          if (alpha > 0) {
            gl.uniform3f(crop, piece.x, piece.y, piece.radius);
            gl.uniform1f(opacity, alpha);
            gl.uniform3f(
              position,
              2 * (piece.x + (dx * short) / w) - 1,
              1 - 2 * (piece.y + (dy * short) / h),
              piece.radius * zoom,
            );
            gl.uniform3f(
              angles,
              k * piece.spin * Math.sin(piece.angle),
              k * piece.spin * Math.cos(piece.angle),
              k * piece.roll,
            );
            gl.uniform4f(style, 0, 1, smooth(k * 2.9), -2);
            gl.drawArrays(gl.TRIANGLES, first, count);
          }
          first += count;
        }
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.BLEND);
      gl.frontFace(gl.CCW);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(null);
    },
    dispose() {
      release();
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(array);
      gl.deleteProgram(program);
    },
  };
}
