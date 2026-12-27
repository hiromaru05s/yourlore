// Build an isolated solo rules/board variant from this release's multiplayer
// source. Fail closed if a required adaptation no longer matches upstream.
import {execFileSync as run} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdtempSync,cpSync,copyFileSync,rmSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const client=resolve(root,'..');
const out=join(client,'dist/expedition');
const cwd=mkdtempSync(join(client,'.solo-build-'));
const bin=join(client,'../node_modules');
const exec=(tool,args)=>run(tool,args,{cwd,stdio:'inherit'});
try{
cpSync(join(client,'src'),join(cwd,'src'),{recursive:true});
function patch(path,from,to){
  const file=join(cwd,'src',path),source=read(file,'utf8'),changed=source.replace(from,to);
  if(source===changed)throw Error('Source changed: '+path+' '+from);
  write(file,changed);
}
for(const file of ['index.html','board.ts','board.css','skills.ts','skills.css','pool.ts','rules.ts'])copyFileSync(join(root,'duel',file),join(cwd,file));
patch('shared/engine.ts',/  \/\/ STANDARD market:[\s\S]*?g.marketStock = g.market.map\(\(\) => MARKET_STOCK\);[^\n]*/, '  g.marketStock=[];');
patch('shared/engine.ts',/function rollSupply\(g: GameState, p: PlayerState, refill = false\): void \{[\s\S]*?\n\}/,'function rollSupply(g:GameState){shareSupply(g,[]);}');
// Zone transitions reset temporary buffs, keeping the expedition's forged print.
patch('shared/engine.ts','  if ("token" in card) reset.token', '  if (card.expeditionBase) Object.assign(reset,card.expeditionBase,{expeditionBase:card.expeditionBase});\n  if ("token" in card) reset.token');
patch('shared/engine.ts','function makeCtx(', 'export function makeCtx(');
for(const key of ['gainShield','monsterDamage','recheckDeaths','summonMonster'])patch('shared/engine.ts','function '+key+'(', 'export function '+key+'(');
patch('shared/engine.ts','  if (action.type === \'mulligan\') {', "  if (['buyMarket','buySupply','refresh'].includes(action.type)) return {state:prev,events:[]};\n  if (action.type === 'mulligan') {");
patch('shared/engine.ts',/Object.values\(DB\)\.filter\(/g,'ALL_IDS.map(id=>DB[id]).filter(');
patch('shared/engine.ts',/\[\.\.\.RUNE_IDS\]/g,'[...RUNE_IDS].filter(id=>ALL_IDS.includes(id))');
patch('shared/cards.ts','export const ALL_IDS = Object.keys(DB);',"import { allowed } from '../../pool';\nexport const ALL_IDS = Object.keys(DB).filter(id=>allowed(DB[id]));");
// The route owns the handoff. Do not mount the multiplayer loading screen
// or wait for its coin, full icon inventory and optional effect modules.
patch('ui/boardView.ts',"import {prepareDuel} from './duelReadiness';",'');
patch('ui/boardView.ts','prepareDuel(this.root,mount);','void mount;');
// Stop drawing the hidden table once its shaders and furniture are ready.
patch('ui/duelScene.ts','if(document.hidden||now-last<16)',"if(document.hidden||(root.dataset.staged==='true'&&root.dataset.sceneReady==='true')||now-last<16)");
patch('ui/boardView.ts','<span class="pt-ring">',`\${el.id==='portraitOpp'?'<span class="ad-atk foe-power" title="敵本体の攻撃力"><span class="seal-face"></span><b class="seal-value" id="foe-attack">'+this.root.dataset.attack+'</b></span>':''}<span class="pt-ring">`);
patch('ui/readingBoardLayout.ts','if(ring){ring.style.left=',`const power=root.querySelector<HTMLElement>('#portrait'+p+' .foe-power');
  if(power)power.style.top=(portraitTop+size*.94)+'px';
  if(ring){ring.style.left=`);
patch('ui/duelScene.ts',"const supply=el.classList.contains('market-sub--supply')","if(root.dataset.encounter==='battle'&&el.id==='pile-oppDeck')continue; const supply=el.classList.contains('market-sub--supply')");
// Elite scouts see an unordered composition. Boss knowledge follows PvP.
patch('ui/boardView.ts','const collection = this.collectionOf(p, isMe);',`const scout=!isMe&&this.root.dataset.encounter==='elite';
    const collection=this.collectionOf(p,isMe||scout).filter(c=>!scout||!c.token);`);
patch('ui/boardView.ts','collection, remaining, !isMe, p)',"collection, remaining, !isMe&&!scout, p)");
patch('ui/boardView.ts','gravePile.dataset.material=',`if(!isMe){
      deckPile.title=scout?'精鋭のデッキ構成を確認':'BOSSの公開済みカードを確認';
      deckPile.setAttribute('aria-label',deckPile.title);
    }
    gravePile.dataset.material=`);
// The same route can offer normal and elite fights. Decide which opposing
// fixtures to hide when the saved encounter is bound, after the models load.
patch('ui/readingBoardWidgets.ts','for(const mana of manas){',`for(const mana of manas){
   if(mana.side==='Opp'&&root.dataset.encounter==='battle'){
     if(mana.root.visible){mana.root.visible=false;changed=true;shadowDirty=true;}
     continue;
   }`);
patch('ui/identityFurniture.ts','const viewport=`','const viewport=`${root.dataset.encounter}:');
patch('ui/identityFurniture.ts',"const badge=model.getObjectByName('RANK_AND_MEDAL_FRAME');","const badge=model.getObjectByName('RANK_AND_MEDAL_FRAME'); if(side==='Opp'&&root.dataset.encounter==='battle'&&badge)badge.visible=false;");
patch('ui/boardView.ts','this.renderMarket(g, me, myTurn);','/* expedition has no purchases */');
patch('ui/boardView.ts','<div class="panel market" id="market"></div>','<div class="panel market" id="market"><div class="market-counter"><div id="active-skills"></div></div></div>');
// Newly replaced mana counters can have zero layout offsets while the
// portrait is hidden. Use the viewport coordinates set by placeReadingBoard.
patch('ui/boardProjection.ts','rect:layoutRect(element)',"rect:element.classList.contains('pt-mana')?new DOMRect(parseFloat(element.style.left),parseFloat(element.style.top)):layoutRect(element)");

patch('ui/readingBoardWidgets.ts','group.add(reroll);','reroll.visible=false;');
patch('ui/libraryAssets.ts',"=['deck','shelf','market','supply']","=['deck','shelf','market']");
patch('ui/readingAssetCache.ts',/, `supply.*?\.glb`/,'');
patch('i18n.ts','localStorage.setItem("lore_lang", l);','/* independent expedition language */');
const rulesOnly=process.argv.includes('--rules-only');
const target=rulesOnly?root:out;
if(!rulesOnly){
  mkdirSync(out,{recursive:true});
  for(const name of ['src','source-reference','client','index.html'])
    cpSync(join(root,name),join(out,name),{recursive:true,filter:path=>!path.endsWith('lore-rules.mjs')&&!path.endsWith('.DS_Store')});
  // These two documents ship as static HTML outside Vite. Share one copy of the game cursor.
  exec(join(bin,'.bin/esbuild'),['src/cursorEntry.ts','--bundle','--format=esm','--target=es2022','--minify','--external:/ui/*','--outfile='+join(out,'src/cursor.js')]);
  // These standalone documents do not pass through Vite's CSS pipeline.
  exec(join(bin,'.bin/esbuild'),['src/styles/interfaceType.css','--bundle','--minify','--loader:.woff2=file','--loader:.woff=file','--asset-names=type/[name]-[hash]','--outfile='+join(out,'src/interfaceType.css')]);
  for (const page of ['index.html','client/index.html']) {
    const file=join(out,page);
    const entry='<script type="module" src="/src/cursorEntry.ts"></script>';
    const html=read(file,'utf8').replace('/src/styles/interfaceType.css','/expedition/src/interfaceType.css');
    if(!html.includes(entry))throw Error('Missing cursor entry in '+page);
    write(file,html.replace(entry,'<link rel="stylesheet" href="/expedition/src/cursor.css"><script type="module" src="/expedition/src/cursor.js"></script>'));
  }
  for(const name of ['fonts.css','numerals.css','card.css','defaultUI.css'])
    copyFileSync(join(client,'src/styles',name),join(out,'source-reference',name));
  for(const name of ['three.module.js','three.core.js'])
    copyFileSync(join(bin,'three/build',name),join(out,name));
}
exec(join(bin,'.bin/esbuild'),['rules.ts','--bundle','--format=esm','--target=es2022','--minify','--outfile='+join(target,'src/lore-rules.mjs')]);
if(!rulesOnly){
 copyFileSync(join(root,'duel/pack-silver.ts'),join(cwd,'pack-silver.ts'));
 exec(join(bin,'.bin/esbuild'),['pack-silver.ts','--bundle','--format=esm','--target=es2022','--minify','--external:three','--external:/art/*','--outfile='+join(out,'src/pack-silver.mjs')]);
 write(join(cwd,'vite.config.mjs'),`export default {base:'./',publicDir:false,build:{target:'es2022',outDir:${JSON.stringify(join(out,'duel-dist'))},emptyOutDir:true,chunkSizeWarningLimit:5000}}`);
 exec(process.execPath,[join(bin,'vite/bin/vite.js'),'build','--logLevel','error']);
}
} finally {rmSync(cwd,{recursive:true,force:true});}
