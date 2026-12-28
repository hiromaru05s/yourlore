export default `void main(){
 vec2 p=(uv-.5)*size/min(size.y,size.x*1.12);
 vec4 bed=texture(detail,vec2(uv.x,1.-uv.y));
 float rock=bed.r,crack=bed.g,edge=bed.b;
 float red=bed.a;
 float heat=fb(p*4.1+vec2(.07,-.18)*t);
 float under=fb(p*vec2(14.,19.)+vec2(.21,-.23)*t+heat*.74);
 float wave=.5+.5*cos(p.x*6.2+p.y*4.6+heat*2.7-t*.83);
 float temp=clamp(.05+.68*red+.25*wave+.44*heat+.16*under,0.,1.);
 vec3 coal=mix(vec3(.046,.036,.072),vec3(.31,.205,.226),smoothstep(.21,.78,rock));
 coal+=vec3(.077,.069,.099)*smoothstep(.49,.65,rock);
 coal+=vec3(.076,.031,.03)*red;
 coal*=1.-.55*edge;
 vec3 rim=vec3(.58,.123,.039)*edge*sq(temp);
 vec3 heart=mix(vec3(.185,.033,.024),vec3(1.,.26,.033),smoothstep(.23,.7,temp));
 heart+=vec3(.38,.52,.225)*smoothstep(.69,1.,temp)*(.82+under);
 vec3 c=mix(coal+rim,heart,crack);
 c+=vec3(.46,.107,.025)*sq(red)*sq(temp)*(.27+.62*edge);
 c+=vec3(.19,.058,.016)*sq(temp)*smoothstep(.17,.34,rock)*(.56+heat);
 c+=vec3(.088,.061,.081)*smoothstep(.03,.26,fb(p*2.7+vec2(t*.09,t*.04)+under*.23));
 finish(c);
}
`
