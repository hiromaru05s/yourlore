// A periodic turbulence tile, shared by the star current, moving cloud
// shadows and the short crests. Mips filter wavelengths past the horizon.
export function windTile(gl:WebGL2RenderingContext, tex:WebGLTexture){
  const N=256, data=new Uint8Array(N*N*4);
  let seed=11567;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const curve=(x:number)=>x*x*(3-2*x);
  for(let c=0;c<4;c++){
    const layer=new Float32Array(N*N);
    for(let n=c===3?16:4,amp=.73;n<=128;n*=2,amp*=.53){
      const dots=Float32Array.from({length:n*n},()=>rand()-.5);
      for(let j=0;j<N;j++){
        const y=j*n/N, yi=y|0,b=curve(y-yi);
        for(let i=0;i<N;i++){
          const x=i*n/N,xi=x|0,a=curve(x-xi);
          const top=yi*n, bottom=((yi+1)%n)*n, next=(xi+1)%n;
          layer[j*N+i]+=amp*((1-b)*((1-a)*dots[top+xi]+a*dots[top+next])+b*((1-a)*dots[bottom+xi]+a*dots[bottom+next]));
        }
      }
    }
    layer.forEach((x,i)=>data[i*4+c]=Math.min(255,Math.max(0,Math.round((x+.5)*255))));
  }
  gl.activeTexture(gl.TEXTURE9);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE0);
}
