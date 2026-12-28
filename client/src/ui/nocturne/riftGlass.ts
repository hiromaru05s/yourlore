import { view } from './flash/camera';

// Local coordinates face the viewer. Every plate has two broad faces, a broken
// bevel and a thin polished edge. Winding is clockwise in screen coordinates.
import { cuts, seedFace, type Point } from './riftCuts';
type Vec = [number, number, number];

const vertex = `#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 surface;
uniform vec3 position, angles;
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
  vec3 p=rotatePiece(point)*position.z;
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
uniform sampler2D space, art, skyPrint;
uniform vec4 imprint; // sheet center, initial radius in short spans, entrance time
uniform vec4 style; // image weight, edge light, image scale, subject
uniform vec3 air; // seconds, room depth, turn
uniform vec2 size;
out vec4 frag;
float sq(float x){return x*x;}
float gleam(float x){return exp(-x*x);}
void main(){
  vec2 screen=gl_FragCoord.xy/size;
  vec3 n=normalize(N), v=normalize(eye);
  vec3 ray=reflect(v,n);
  float fres=pow(1.-abs(dot(n,v)),3.);
  float rim=material.x, cut=material.y;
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
    vec2 split=(n.xy+.35*pos)*(.0017+.02*facet);
    vec3 img=texture(art,uv).rgb;
    img.r=texture(art,uv+split).r;
    img.b=texture(art,uv-split).b;
    float gray=dot(img,vec3(.21,.72,.07));
    img=mix(img,vec3(gray),.12+.16*air.y);
    img=img*vec3(.97,.98,1.06)+vec3(.018,.02,.065);
    float density=style.x*(1.-.74*facet)*(.85-.26*smoothstep(.48,1.09,length(local)));
    if(style.w>=5.)density*=.82;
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
  if(style.w==0. && imprint.w<1.){
    vec2 q=imprint.xy+local*imprint.z*min(size.x,size.y)/size;
    vec3 origin=texture(skyPrint,q).rgb;
    float wave=imprint.w*3.4-1.55-local.x*.41+local.y*.19;
    float show=smoothstep(-.54,.43,wave);
    vec3 polished=origin+glass*(facet*.51+.08)+tint*edge*.49;
    outputColor=mix(polished,outputColor,show);
    outputColor+=tint*(.17*gleam(wave*4.)+.34*gleam(wave*29.))*(.51+.49*facet);
  }
  frag=vec4(outputColor,1.);
}`;

function prism(points: Point[], depth: number, seed: number) {
  const vertices: number[] = [];
  const ring = (f: number, z: number): Vec[] =>
    points.map(([x, y], i) => {
      const split = Math.sin(i * 137.83 + seed);
      const a = f === 1 ? 1 : f < 0.9 ? 1 - 0.013 - 0.145 * (0.5 + 0.5 * split) ** 2 : 0.965 + split * 0.028;
      return [x * a, y * a, z];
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

// World coordinates in short viewport spans. The eye visits nine fixed surfaces.
// Z is the camera track depth at the focal plane of the corresponding view.
const stations: Vec[] = [
  [0, 0, 0],
  [0.44, 0.86, 0.085],
  [-0.29, 1.56, -0.04],
  [0.48, 2.27, 0.13],
  [-0.04, 3.1, 0.025],
  [1.83, 0.02, 0.12],
  [2.47, 0.99, -0.08],
  [1.74, 1.96, 0.17],
  [2.4, 2.94, 0.035],
];
const normals = [
  [-0.11, 0.13, -0.045],
  [0.14, -0.21, 0.096],
  [-0.17, -0.09, -0.06],
  [0.09, 0.07, 0.023],
  [-0.1, 0.24, -0.12],
  [-0.1, 0.09, -0.06],
  [0.06, -0.14, 0.32],
  [-0.18, 0.13, 0.04],
  [0.16, -0.11, 0.25],
];
type Program = (gl: WebGL2RenderingContext, fragment: string, vert: string) => WebGLProgram | null;
export function riftGlass(gl: WebGL2RenderingContext, make: Program) {
  const program = make(gl, fragment, vertex);
  if (!program) return;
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
  const style = uniform('style'),
    air = uniform('air');
  gl.useProgram(program);
  gl.uniform1i(uniform('skyPrint'), 5);
  const imprint = uniform('imprint');
  let sheet: WebGLTexture | null = null;
  gl.uniform1i(uniform('space'), 0);
  gl.uniform1i(uniform('art'), 4);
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
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pieces.flat()), gl.STATIC_DRAW);
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 2 : 3, gl.FLOAT, false, 32, i * 12);
  }
  gl.bindVertexArray(null);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rate = document.body.dataset.slow === 'true' ? 0.25 : 1;
  let selected = 0;
  const weights = stations.map((_, i) => Number(!i));
  let eye = stations[0],
    origin = eye,
    duration = 0.48,
    retreat = 0;
  const wrap = (v: number) => v - Math.floor((v + 0.22) / 1.44) * 1.44;
  let start = -9,
    from = weights.slice();
  return {
    takeSky(source: HTMLCanvasElement) {
      gl.deleteTexture(sheet);
      sheet = gl.createTexture();
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, sheet);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE0);
    },
    track(t: number) {
      if (view.index !== selected) {
        selected = view.index;
        origin = eye;
        from = weights.slice();
        start = t;
        duration = view.index >= 5 || view.previous >= 5 ? 0.43 : 0.49;
        const dest = stations[selected];
        retreat = Math.min(0.78, Math.hypot(dest[0] - eye[0], dest[1] - eye[1]) * 0.205);
      }
      const elapsed = reduced.matches ? 1 : (t - start) * rate;
      const j = clamp(elapsed / duration);
      const progress = smooth(1 - (1 - j) ** 1.45);
      const arc = Math.sin(progress * Math.PI);
      const dest = stations[selected];
      eye = [
        origin[0] + (dest[0] - origin[0]) * progress,
        origin[1] + (dest[1] - origin[1]) * progress,
        origin[2] + (dest[2] - origin[2]) * progress - retreat * arc,
      ];
      const k = smooth(elapsed / 0.31);
      for (let i = 0; i < weights.length; i++) weights[i] = from[i] + (Number(i === selected) - from[i]) * k;
      return eye;
    },
    draw(t: number, scenes: { tex: WebGLTexture | null }[]) {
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
      const enter = view.arrival;
      if (enter >= 1 && sheet) {
        gl.deleteTexture(sheet);
        sheet = null;
      }
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, sheet ?? scenes[0].tex);
      gl.activeTexture(gl.TEXTURE4);
      gl.uniform4f(imprint, seedFace.x, seedFace.y, seedFace.r, enter);
      gl.uniform2f(size, w, h);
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
      for (let i = 0; i < field.length; i++) {
        const d = field[i],
          q = t * d.speed;
        const depth = 0.096 + Math.min(0.81, d.r * 3.9);
        const scale = 1 / (1 - eye[2] * depth);
        const x =
          wrap(0.5 + (d.x - 0.5 + 0.032 * Math.sin(q * 0.21 + d.a) - (eye[0] * depth * unit) / w) * scale) +
          view.lookX * (5 + 90 * d.r);
        const y =
          wrap(0.5 + (d.y - 0.5 + 0.064 * Math.cos(q * 0.34 + d.b) - (eye[1] * depth * unit) / h) * scale) +
          view.lookY * (5 + 90 * d.r);
        const gap = Math.hypot(((x - view.x) * w) / unit, ((y - view.y) * h) / unit);
        const clear = smooth((gap - 0.29) / 0.18);
        const r = d.r * scale * (i < 8 ? 0.48 + 0.52 * clear : 1);
        draw(
          i + stations.length,
          x,
          y,
          r,
          d.a + q * 0.23,
          d.b + q * 0.39,
          d.c + q * 0.09,
          d.shine * (0.64 + 0.68 * clear) * (1 - 0.63 * p),
        );
      }
      const order = stations
        .map((_, i) => i)
        .sort((a, b) => weights[a] - weights[b] || stations[b][2] - stations[a][2]);
      for (const i of order) {
        const at = stations[i],
          a = normals[i],
          k = weights[i];
        const dx = at[0] - eye[0],
          dy = at[1] - eye[1];
        const scale = 1 / (1 + at[2] - eye[2]);
        const x = view.x + (dx * scale * unit) / w + view.lookX * 4;
        const y = view.y + (dy * scale * unit) / h + view.lookY * 4;
        const r = scale * view.radius * view.zoom * (w < h ? 0.98 : 1.12) * (1 + 0.36 * p);
        // Perspective changes with the viewing angle. Distant faces turn dark
        // at grazing incidence. Only the two observed worlds hold an image.
        const falloff = 1 - smooth((Math.hypot(dx, dy) - 0.3) / 0.62);
        const rx = a[0] + 0.036 * Math.sin(t * 0.47 + i) + view.lookY * 28 - 0.68 * Math.atan(dy);
        const ry = a[1] + 0.054 * Math.cos(t * 0.31 + i) + view.lookX * 33 + 0.68 * Math.atan(dx);
        const rz = a[2] + 0.016 * Math.sin(0.37 * t + i) + view.angle;
        gl.bindTexture(gl.TEXTURE_2D, scenes[i].tex);
        // Start in the exact hole left by the opening sheet. Carry the same
        // prism through the turn and let its real-time idle pose take over.
        const f = i === 0 ? smooth((enter - 0.11) / 0.66) : 1;
        const lift = Math.sin(f * Math.PI);
        const initial = (seedFace.r * Math.min(w, h)) / unit;
        draw(
          i,
          seedFace.x + (x - seedFace.x) * f,
          seedFace.y + (y - seedFace.y) * f - 0.077 * lift,
          initial + (r - initial) * f + 0.048 * lift,
          rx * f - 0.28 * lift,
          ry * f + 0.81 * lift,
          rz * f - 0.21 * lift,
          0.13 + 0.19 * falloff + 0.77 * k,
          smooth(k) * 0.68,
          i === selected ? view.scale : 1,
          i,
        );
      }
      // Detached chips catch small reversed glimpses of the same illustrated face.
      gl.bindTexture(gl.TEXTURE_2D, scenes[selected].tex);
      for (let i = 0; i < 13; i++) {
        const f = field[i + 18],
          k = weights[selected],
          a = f.a + 0.06 * Math.sin(f.c + t * 0.17);
        const span = view.radius * view.zoom;
        const d = span * (1.26 + 0.42 * Math.abs(f.speed) + 0.38 * (1 - k));
        const x = view.x + ((Math.cos(a) * d + stations[selected][0] - eye[0]) * unit) / w;
        const y = view.y + ((Math.sin(a) * d + stations[selected][1] - eye[1]) * unit) / h;
        const r = span * (0.056 + 0.17 * Math.abs(f.speed));
        if (enter > 0.48 && x > 0.29 && x < 1 && p < 0.95 && k > 0.02)
          draw(
            i + 23,
            x,
            y,
            r,
            f.a * 0.33 + Math.sin(t * 0.22 + f.b) * 0.52,
            f.speed * 2.7,
            a + 1.1,
            (0.56 + 0.55 * f.shine) * (1 - p) * k * smooth((enter - 0.48) / 0.39),
            0.36 * k,
            1.08,
            selected,
          );
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.frontFace(gl.CCW);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(null);
    },
    dispose() {
      gl.deleteTexture(sheet);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(array);
      gl.deleteProgram(program);
    },
  };
}
