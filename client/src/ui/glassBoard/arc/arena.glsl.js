export default `// The mullions are cast on the ground in the same plane as the paving.
float arcade(vec2 p){
 p.x+=.49*p.y+.048*sin(t*.126);
 p.y-=.047*sin(t*.158);
 float X=abs(mod(p.x+.215,.43)-.215);
 float Y=p.y+.43;
 float arch=length(vec2(X+.051,max(0.,.08-Y)*.78))-.221;
 float inside=1.-smoothstep(-.014,.014,arch);
 float rib=1.-smoothstep(.004,.014,abs(X-.083));
 float sill=1.-smoothstep(.002,.012,abs(Y-.18));
 float middle=1.-smoothstep(.004,.016,X);
 float tracery=1.-smoothstep(.003,.013,abs(length(vec2(X-.083,max(0.,.113-Y)))-.083));
 float frame=max(max(rib*.54,sill*.86),max(middle,.86*tracery));
 return inside*(1.-frame)*(1.-smoothstep(.34,1.09,Y));
}
void main(){
 vec2 p=(uv-.5)*size/min(size.x/1.72,size.y);
 float chalk=fb(p*14.);
 float fleck=n(p*328.);
 vec2 grid=p*vec2(4.,6.5)+vec2(.5,.5)+chalk*.014;
 grid.x+=.5*mod(floor(grid.y),2.);
 float id=hash(floor(grid));
 vec2 local=(fract(grid)-.5)*vec2(1.,.62);
 vec2 d=vec2(.5,.31)-abs(local);
 float seam=min(d.x,d.y)+.0016*fleck;
 float joint=1.-smoothstep(.001,.005,seam);
 float lip=bell((seam-.008)*370.)*sign(d.x<d.y?local.x:local.y);
 float marble=fb(p*vec2(5.,8.)+chalk*.44);
 float threads=abs(marble+.31*chalk+.1*id);
 float grain=.06*chalk+.047*marble+.035*fleck+.09*(id-.5)-.045*bell(threads*93.);
 vec3 base=vec3(.746,.686,.597)+grain;
 base-=.24*joint-.067*lip;
 vec2 q=p/2.048+.5;
 vec3 m=texture(detail,q).rgb*(1.-smoothstep(.98,1.02,max(abs(p.x),abs(p.y))));
 vec3 bev=texture(detail,q+.00055).rgb-texture(detail,q-.00055).rgb;
 float perimeter=max(max(abs(p.x)-.762,abs(p.y)-.441),(abs(p.x)+abs(p.y)-1.072)*.707);
 base*=1.-.14*smoothstep(.029,.031,perimeter)-.22*smoothstep(.073,.078,perimeter);
 float flare=.5+.5*sin(p.x*9.+p.y*4.+t*.55);
 vec3 bronze=mix(vec3(.48,.298,.142),vec3(.98,.762,.437),.58+.24*flare+grain);
 base=mix(base,vec3(.107,.201,.335)+grain,m.b);
 base=mix(base,bronze,m.r);
 base+=.13*bev.r-.09*bev.b;
 float light=arcade(p+.006*chalk);
 float fog=bell((p.x+.49*p.y+.37)*1.93);
 float ambient=.14+.31*fog+light*.62+chalk*.045;
 vec3 col=base*mix(vec3(.595,.653,.832),vec3(1.22,1.165,1.125),ambient);
 col+=vec3(.14,.098,.06)*light*fog;
 // The conduit lights in sequence, from the shorter axis into the chamfer.
 float wave=pow(.5+.5*cos(12.*(abs(p.y)+abs(p.x)*.67)-t*1.67),5.);
 vec3 cyan=vec3(.045,.46,.78)+vec3(.38,.49,.25)*(wave+.14+bev.g*.26);
 col=mix(col,cyan,m.g);
 col+=vec3(.04,.34,.52)*wave*bell(perimeter*46.);
 col+=vec3(.11,.075,.054)*fog*light*(.46+n(vec2(64.*(p.x+.49*p.y),t*.077)));
 finish(col);
}
`
