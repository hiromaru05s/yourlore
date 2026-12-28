import sharp from 'sharp';import fs from 'node:fs/promises';import crypto from 'node:crypto';
const base='docs/ui-rework/2026-09-27-game-presentation';const {assets}=JSON.parse(await fs.readFile(base+'/imagegen-prompts.json'));
await fs.mkdir(base+'/generated',{recursive:true});await fs.mkdir('client/public/art/seekers/v2',{recursive:true});await fs.mkdir('client/public/ui/passives/v1',{recursive:true});
const manifest=[];
for(const a of assets){const original=`${base}/generated/${a.key}.png`;await fs.copyFile(a.source,original);const out=a.type==='seeker'?`client/public/art/seekers/v2/${a.key}.webp`:`client/public/ui/passives/v1/${a.key}.webp`;await sharp(original).resize(a.type==='seeker'?1024:96,a.type==='seeker'?1024:96).webp({quality:a.type==='seeker'?86:94}).toFile(out);const bytes=await fs.readFile(out);manifest.push({key:a.key,path:out,original,...await sharp(out).metadata(),bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')});}
for(const path of ['art/lounge/stage-v1/stage','art/lounge/v1/library'])await sharp(`client/public/${path}.png`).webp({quality:87}).toFile(`client/public/${path}.webp`);
await fs.writeFile(base+'/assets.json',JSON.stringify(manifest,null,2));console.log('assets',manifest.length,'bytes',manifest.reduce((n,a)=>n+a.bytes,0));
