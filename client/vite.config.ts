import {readFileSync} from "node:fs";
import {loadingRitual} from "./src/ui/loadingChart";
import {clientSourceRevision} from "../scripts/client-source-revision.mjs";
import { defineConfig } from "vite";
import {startupAssets} from "../scripts/startup-assets.mjs";
import {menuCacheManifest} from "../scripts/menu-cache-manifest.mjs";
import {furnitureCacheRevision} from "../scripts/furniture-cache-revision.mjs";
import {heldCardArt,heldArtPlugin} from "../scripts/held-card-art.mjs";
const clientRoot=new URL(".",import.meta.url).pathname;
const startup=await startupAssets(clientRoot);
const held=await heldCardArt(clientRoot);
const menuManifest=await menuCacheManifest(clientRoot,held);

const duelPreloadName=`assets/duel-preload-${await clientSourceRevision(new URL(".",import.meta.url).pathname,menuManifest.fileName)}.json`;

// Frontend deploys to Cloudflare Pages (static). API + WebSocket calls go to the
// Worker; in dev we proxy /api and /ws to the local wrangler dev server (8787).
export default defineConfig({
  define: {__LORE_STARTUP_ASSETS__:JSON.stringify(startup.urls),__LORE_DUEL_PRELOAD__:JSON.stringify("/"+duelPreloadName),__LORE_FURNITURE_REVISION__:JSON.stringify(await furnitureCacheRevision(new URL(".",import.meta.url).pathname,menuManifest.fileName)),__LORE_MENU_MANIFEST__: JSON.stringify("/"+menuManifest.fileName)},
  plugins: [heldArtPlugin(held),{
    name:"immutable-startup-art",
    apply:"build",
    enforce:"pre",
    transform(code,id){
      if(/\.(css|ts)$/.test(id)&&id.includes('/src/'))return startup.rewrite(code);
    },
    generateBundle(){for(const asset of startup.assets)this.emitFile({type:"asset",...asset});},
  }, {
    name:"startup-loading-screen",
    transformIndexHtml: {
      order:"pre",
      handler(html) {
        if (!html.includes('<!-- LORE_LOADING_RITUAL -->')) return html;
        return startup.rewrite(html
          .replace('/* WEST_BRIDGE */', () => readFileSync(new URL('./src/westBridge.js',import.meta.url),'utf8'))
          // A separate network round trip can miss Sunny Step's first pluck at 0.33s.
          .replace('/* ASUCRAFT_INTRO */', () => readFileSync(new URL('./src/asucraftIntro.js',import.meta.url),'utf8')
            .replace("'__ASUCRAFT_SVG__'", () => JSON.stringify(readFileSync(new URL('./src/asucraft.svg',import.meta.url),'utf8')))
            .replace('__ASUCRAFT_SUNNY_STEP_MP3__', readFileSync(new URL('./public/sfx/asucraft-sunny-step.mp3',import.meta.url),'base64')))
          // The progress percentage is visible before the main stylesheet arrives.
          .replace('/* LORE_LOADING_CSS */', () => ['numerals', 'loadingScreen']
            .map(name => readFileSync(new URL(`./src/styles/${name}.css`, import.meta.url), 'utf8')).join('\n'))
          .replace('<!-- LORE_LOADING_RITUAL -->', () => loadingRitual(true,true)));
      },
    },
  }, {name:"menu-cache-manifest",generateBundle(_options,bundle){
    const seen=new Set<string>(),modules:string[]=[],assets=new Set<string>();
    const visit=(name:string)=>{if(seen.has(name))return;seen.add(name);const chunk=bundle[name];if(!chunk||chunk.type!=="chunk")return;modules.push("/"+name);for(const dependency of [...chunk.imports,...chunk.dynamicImports])visit(dependency);for(const asset of [...((chunk as any).viteMetadata?.importedAssets??[]),...((chunk as any).viteMetadata?.importedCss??[])])assets.add("/"+asset);};
    for(const [name,item] of Object.entries(bundle))if(item.type==="chunk"&&Object.keys(item.modules).some(id=>id.endsWith("/screens/game.ts")))visit(name);
    for(const name of Object.keys(bundle))if(/\.worker-[^/]+\.js$/.test(name))assets.add("/"+name);
    this.emitFile({type:"asset",fileName:duelPreloadName,source:JSON.stringify({modules,assets:[...assets]})});
    this.emitFile({type:"asset",fileName:menuManifest.fileName,source:menuManifest.json});for(const asset of menuManifest.assets)this.emitFile({type:"asset",...asset});},configureServer(server){for(const asset of [...menuManifest.assets,...startup.assets])server.middlewares.use("/"+asset.fileName,(_req,res)=>{res.setHeader("Content-Type",asset.fileName.endsWith(".webp")?"image/webp":"application/octet-stream");res.end(asset.source);});server.middlewares.use("/"+menuManifest.fileName,(_req,res)=>{res.setHeader("Content-Type","application/json");res.end(menuManifest.json);});}}],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: "http://127.0.0.1:8787", changeOrigin: true },
      "/ws": { target: "ws://127.0.0.1:8787", ws: true },
    },
  },
  build: {
    target: "es2022",
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        // Keep the stable GPU library cached across card/menu releases. Addons
        // remain in their existing lazy effects rather than joining startup.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if(id.includes('/node_modules/three/build/'))return 'three';
        },
      },
      input: {
        homeHUD: new URL('./home-hud.html', import.meta.url).pathname,
        designSystem: new URL('./design-system.html', import.meta.url).pathname,
        quietLuxury: new URL('./gacha-minimal-three.html',import.meta.url).pathname,
        shieldTitanRuntime: new URL('./shield-titan-runtime.html', import.meta.url).pathname,
        main: new URL('./index.html', import.meta.url).pathname,
        cosmeticStudio: new URL('./cosmetic-studio.html',import.meta.url).pathname,
        ...(process.env.LORE_BUILD_PREVIEW === '1' ? {tablePreview: new URL('./table-preview.html', import.meta.url).pathname} : {}),
      },
    },
  },
});
