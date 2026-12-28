export default `#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec2 size;
uniform float t;
uniform sampler2D tex, detail;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float sq(float a){return a*a;}
float bell(float a){return exp(-a*a);}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec2 p){
 vec3 n=fract(p.xyx*vec3(.1031,.1030,.0973));
 n+=dot(n,n.yzx+33.33);
 return fract((n.x+n.y)*n.z);
}
vec4 noise4(vec2 p){return texture(tex,(p+.5)/256.);}
float n(vec2 p){return noise4(p).r-.5;}
float fb(vec2 p){
 float a=.54,f=0.;
 for(int i=0;i<5;i++){
  f+=a*n(p);p=mat2(1.67,1.23,-1.23,1.67)*p+7.12;a*=.53;
 }
 return f;
}
void finish(vec3 c){
 vec2 d=uv-.5;
 c*=1.-.37*smoothstep(.15,.56,dot(d,d));
 pixel=vec4(c+.011*(hash(gl_FragCoord.xy)-.5),1.);
}
`
