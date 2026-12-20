import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const port=Number(process.env.PORT||5294);
const mime={'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.png':'image/png','.mp3':'audio/mpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
createServer((req,res)=>{
 try{
  const {pathname}=new URL(req.url,'http://localhost');
  if(pathname==='/'){res.writeHead(302,{location:'/expedition/?archive=local-guest-user'});return res.end();}
  const base=resolve(root,pathname.startsWith('/expedition/')?'dist/expedition':'public');
  const rel=decodeURIComponent(pathname.replace(/^\/expedition\//,'/'));
  const path=resolve(base,'.'+rel+(rel.endsWith('/')?'index.html':''));
  if(!path.startsWith(base+sep)||!statSync(path).isFile())throw Error();
  res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream','Cache-Control':'no-cache'});
  createReadStream(path).pipe(res);
 }catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port,root));
