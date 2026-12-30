import {resultCountPcm} from './resultCountSound';
/** TCG v5 sound bank; preserve approved HOME, purchase and draw recordings. */
import {SFX_NAMES,soundUrls,type SoundName} from './soundAssets';
export {SFX_NAMES,soundUrls,type SfxName} from './soundAssets';
const UI=new Set<SoundName>(['click','pop','error']);
type Family='hover'|'ui'|'paper'|'combat'|'magic'|'ceremony'|'opening';
interface Policy {family:Family;gap:number;priority:number;}
const policy=(name:SoundName):Policy=>{
 if(name.startsWith('opening-'))return {family:'opening',gap:65,priority:3};
 // A new hover must not cut off the second tap of X2.
 if(name==='home-hover')return {family:'hover',gap:42,priority:0};
 if(name==='home-confirm'||name==='home-blocked')return {family:'ui',gap:90,priority:0};
 if(UI.has(name))return {family:'ui',gap:90,priority:0};
 if(['draw','discard','shuffle','trapSet','buy','coin','mana-pay'].includes(name))return {family:'paper',gap:name==='draw'?65:120,priority:1};
 if(name==='play')return {family:'magic',gap:120,priority:2};
 if(['mana','heal'].includes(name))return {family:'magic',gap:280,priority:2};
 if(['win','lose','drawGame','duel-start','match','rankUp','rankDown','rankPromote','chosenCrown'].includes(name))return {family:'ceremony',gap:500,priority:4};
 return {family:'combat',gap:65,priority:3};
};
const LIMIT:Record<Family,number>={hover:1,ui:1,paper:3,combat:3,magic:2,ceremony:1,opening:6};
let volume=.7;try{const v=parseFloat(localStorage.getItem('lore_sfx')??'');if(Number.isFinite(v))volume=Math.max(0,Math.min(1,v));}catch{}
function readChannel(key: string) {
  try {
    const saved = parseFloat(localStorage.getItem(key) ?? '');
    if (Number.isFinite(saved)) return Math.min(1, Math.max(0, saved));
  } catch {}
  return 1;
}
let musicLevel = readChannel('lore-music-level');
let effectLevel = readChannel('lore-effect-level');
export function getMix() { return {music: musicLevel, effects: effectLevel}; }
export function getMusicVolume() { return volume * musicLevel; }
export function getEffectsVolume() { return volume * effectLevel; }
export function setMix(channel: 'music' | 'effects', value: number) {
  if (!Number.isFinite(value)) return;
  value = Math.max(0,Math.min(1,value));
  const music = channel === 'music';
  localStorage.setItem(music ? 'lore-music-level' : 'lore-effect-level', String(value));
  if (music) musicLevel = value;
  else {
    effectLevel = value;
    if (master && ctx) master.gain.setTargetAtTime(getEffectsVolume() ** 2, ctx.currentTime, .015);
    if (!value) stopSounds();
  }
  document.dispatchEvent(new Event('lore:volume-change'));
}
let lastAudibleVolume=.7;
try{const v=Number(localStorage.getItem('lore_sfx_last_audible'));if(Number.isFinite(v)&&v>0)lastAudibleVolume=Math.min(1,v);}catch{}
if(volume>0)lastAudibleVolume=volume;
let ctx:AudioContext|null=null,master:GainNode|null=null,installed=false,unlocked=false,epoch=0;
const encoded=new Map<string,Promise<ArrayBuffer>>(),decoded=new Map<string,Promise<AudioBuffer>>(),ready=new Map<string,AudioBuffer>();
const last=new Map<SoundName,number>(),cycle=new Map<SoundName,number>();
interface Voice {name:SoundName;source:AudioBufferSourceNode;gain:GainNode;family:Family;priority:number;finish:()=>void;}
const active=new Set<Voice>();
function bytes(url:string){let p=encoded.get(url);if(!p){p=fetch(url).then(r=>{if(!r.ok)throw new Error('sound unavailable');return r.arrayBuffer();}).catch(e=>{encoded.delete(url);throw e;});encoded.set(url,p);}return p;}
function buffer(url:string){let p=decoded.get(url);if(!p){p=bytes(url).then(b=>ctx!.decodeAudioData(b.slice(0))).then(b=>{ready.set(url,b);return b;}).catch(e=>{decoded.delete(url);throw e;});decoded.set(url,p);}return p;}
export function unlockSound(){
 if(ctx?.state==='running')return;
 if(typeof AudioContext==='undefined')return;
 try{
  if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.gain.value=getEffectsVolume() ** 2;
   const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-8;limiter.knee.value=6;limiter.ratio.value=8;limiter.attack.value=.002;limiter.release.value=.1;master.connect(limiter).connect(ctx.destination);}
  unlocked=true;if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
  for(const url of encoded.keys())void buffer(url).catch(()=>{});
 }catch{/* Sound availability never blocks gameplay. */}
}
/** Music shares the audio context unlocked by game gestures, with its own volume bus. */
export function musicContext(): AudioContext | null {
  unlockSound();
  return ctx;
}
export function initSound(){
 if(installed)return;installed=true;
 document.addEventListener('lore:screen-ready',()=>{void warmSounds(['click','pop','error']);},{once:true});
 document.addEventListener('pointerdown',unlockSound,{capture:true});document.addEventListener('keydown',unlockSound,{capture:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSounds();});
}
/** Two background requests; artwork and gameplay never wait for audio. */
export async function warmSounds(names:readonly SoundName[]=SFX_NAMES):Promise<void>{
 const urls=[...new Set(names.flatMap(soundUrls))];let index=0;
 const worker=async()=>{while(index<urls.length){const url=urls[index++];try{if(ctx)await buffer(url);else await bytes(url);}catch{/* Optional. */}}};
 await Promise.all([worker(),worker()]);
}
function fadeOut(voice:Voice){
 active.delete(voice);
 if(!ctx)return;
 const now=ctx.currentTime;
 voice.gain.gain.cancelScheduledValues(now);voice.gain.gain.setTargetAtTime(0,now,.008);
 try{voice.source.stop(now+.035);}catch{voice.finish();}
}
/** Invalidate pending decodes as well as playing voices. Nothing leaks into the next scene. */
export function stopSounds(){epoch++;last.clear();for(const voice of [...active])fadeOut(voice);}
export function getSfxVolume(){return volume;}
export function setSfxVolume(v:number){if(!Number.isFinite(v))return;volume=Math.max(0,Math.min(1,v));if(volume>0)lastAudibleVolume=volume;try{localStorage.setItem('lore_sfx',String(volume));localStorage.setItem('lore_sfx_last_audible',String(lastAudibleVolume));}catch{}if(master&&ctx)master.gain.setTargetAtTime(getEffectsVolume() ** 2,ctx.currentTime,.015);if(!volume)stopSounds();document.dispatchEvent(new Event('lore:volume-change'));}
export function toggleSfxMuted(){setSfxVolume(volume>0?0:lastAudibleVolume);}
export interface SoundOptions {signal?:AbortSignal;gain?:number;rate?:number;pan?:number;}
export function sfx(name:SoundName,options:SoundOptions={},generated?:AudioBuffer):void{
 if(!unlocked||!ctx||!master||volume<=0||document.hidden||options.signal?.aborted)return;
 if(ctx.state==='suspended'&&!name.startsWith('home-'))void ctx.resume().catch(()=>{});
 const now=performance.now(),p=policy(name);if(now-(last.get(name)??-Infinity)<p.gap)return;
 // Suppress the generic click on a forwarded HOME action or a specific confirmation.
 if(name==='click'&&now-Math.max(last.get('pop')??-Infinity,last.get('error')??-Infinity,last.get('home-confirm')??-Infinity,last.get('home-blocked')??-Infinity)<90)return;
 last.set(name,now);
 const urls=soundUrls(name),i=cycle.get(name)??0;cycle.set(name,i+1);
 const url=urls[i%urls.length],audio=ctx,bus=master,generation=epoch;
 const play=(buf:AudioBuffer)=>{
  if(generation!==epoch||options.signal?.aborted||volume<=0||document.hidden||audio.state!=='running'||performance.now()-now>90)return;
  if(name==='home-hover'&&Math.max(last.get('home-confirm')??-Infinity,last.get('home-blocked')??-Infinity)>=now)return;
  // A hit replaces its travelling sweep; outcome audio clears the preceding battle.
  // Keep the direct sound transient intact instead of compressing the entire mix.
  for(const voice of [...active]){
   if((['impact','facehit'].includes(name)&&voice.name==='attack')||
      (p.family==='ceremony'&&voice.family!=='ui'))fadeOut(voice);
  }
  const siblings=[...active].filter(v=>v.family===p.family);
  if(siblings.length>=LIMIT[p.family])fadeOut(siblings[0]);
  if(active.size>=8){const oldest=[...active].sort((a,b)=>a.priority-b.priority)[0];if(oldest.priority>p.priority)return;fadeOut(oldest);}
  const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=buf;gain.gain.value=Math.max(0,Math.min(1,options.gain??1));if(options.rate!==undefined)source.playbackRate.value=Math.max(.25,Math.min(4,options.rate));
  const pan=options.pan===undefined?undefined:audio.createStereoPanner();
  source.connect(gain);if(pan){pan.pan.value=Math.max(-1,Math.min(1,options.pan!));gain.connect(pan).connect(bus);}else gain.connect(bus);
  const abort=()=>fadeOut(voice);
  const voice:Voice={name,source,gain,...p,finish:()=>{active.delete(voice);options.signal?.removeEventListener('abort',abort);source.disconnect();gain.disconnect();pan?.disconnect();}};
  source.onended=voice.finish;active.add(voice);options.signal?.addEventListener('abort',abort,{once:true});source.start();
 };
 const cached=generated??ready.get(url);
 if(audio.state==='suspended'&&name.startsWith('home-')){
  // Do not queue pre-gesture hovers for playback after the first click.
  if(name==='home-hover')return;
  void Promise.all([audio.resume(),cached??buffer(url)]).then(([,buf])=>play(buf)).catch(()=>{});
 }else if(cached)play(cached);else void buffer(url).then(play).catch(()=>{});
}

/** Uses the same unlock, volume, voice limit and cancellation as other game sounds. */
export function playMmrCount(before:number,after:number,options:SoundOptions={},settleOnly=false):void{
 if(!ctx||!unlocked||volume<=0||document.hidden||before===after||options.signal?.aborted)return;
 const pcm=resultCountPcm(before,after,44100,settleOnly),buffer=ctx.createBuffer(2,pcm[0].length,44100);
 buffer.copyToChannel(pcm[0],0);buffer.copyToChannel(pcm[1],1);
 sfx(after>before?'rankUp':'rankDown',options,buffer);
}
