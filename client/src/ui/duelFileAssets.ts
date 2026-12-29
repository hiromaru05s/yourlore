import {READING_TEXTURE_ASSETS} from './readingTextureAssets';
import {SFX_NAMES,soundUrls} from './soundAssets';
import {WEB_FONT_FILES} from './fontAssets';
import {readingAssetUrls} from './readingAssetCache';
/** Public binary resources, separate from images so storage-less fallback never
 * tries to decode a font/model/audio file as an image. */
export function duelFileAssets(){
 const low=new Set(readingAssetUrls(true)),full=new Set(readingAssetUrls(false));
 return [
  ...READING_TEXTURE_ASSETS.map(url=>({url,media:undefined})),
  ...SFX_NAMES.flatMap(soundUrls).map(url=>({url,media:undefined})),
  ...WEB_FONT_FILES.map(url=>({url,media:undefined})),
  ...[...new Set([...low,...full])].map(url=>({url,media:low.has(url)&&full.has(url)?undefined:low.has(url)?'narrow':'wide'})),
  ...['/models/reading-board/v1/fonts/DejaVuSerif.ttf','/fonts/card/exo2-digits-800-italic.woff2','/music/mana-no-kiseki.mp3','/music/yohaku-to-zankyo-loop.mp3','/music/clash-of-blades.mp3','/music/poised-opening.mp3'].map(url=>({url,media:undefined})),
 ];
}
