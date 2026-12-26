import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

// Keep the original files available for private review. Publish only the neutral
// plate at every size, including older direct URLs and the deck editor copies.
const folders=['cards','cards-sm','cards-xs','deck-display-v1','deck-masters-v1'];
export async function heldCardArt(root) {
  const ids = new Set(JSON.parse(await readFile(join(root,'src/ui/heldCardIds.json'),'utf8')));
  const overrides = new Map();
  for (const dir of folders) {
    const size=dir==='cards-sm'?'-sm':dir==='cards-xs'?'-xs':'';
    const plate=await readFile(join(root,'public/art/ui/card-art-pending'+size+'.webp'));
    for (const name of await readdir(join(root,'public/art',dir))) {
      const match = /^([A-Z0-9_]+)(?:-.*)?\.webp$/.exec(name);
      if (match && ids.has(match[1])) overrides.set('/art/'+dir+'/'+name,plate);
    }
  }
  for (const id of ids) {
    if (!overrides.has('/art/cards/'+id+'.webp')) throw Error('Missing card art: '+id);
  }
  return overrides;
}

export function heldArtPlugin(overrides) {
  return {
    name:'withhold-unapproved-card-art',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const bytes=overrides.get(req.url.split('?')[0]);
        if (!bytes) return next();
        res.setHeader('Content-Type','image/webp');
        res.setHeader('Cache-Control','no-cache');
        res.end(bytes);
      });
    },
    async writeBundle({dir}) {
      // Vite copies public/ before this hook. Never write to public/ itself.
      if (!dir) throw Error('Missing output directory');
      for (const [path,bytes] of overrides) await writeFile(join(dir,path),bytes);
    }
  };
}
