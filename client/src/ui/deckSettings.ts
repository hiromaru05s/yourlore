import {FRAME_REWARDS,frameReward} from '../shared/avatarFrames';
import {framedPortrait} from './avatarFrameArt';
import {icon} from '../../expedition/client/icons.mjs';
import {esc,getLang} from '../i18n';
import {SLEEVE_LIST,type DeckPreset} from '../shared/cards';
import {BOT_NPCS} from '../shared/botNpcs';
import {CARD_EFFECTS} from '../shared/cardEffects';
import {CARD_FRAMES} from '../shared/cardFrames';
import {FURNITURE_LIST} from '../shared/cosmetics';
import {avatarFrames,deckCharacters,fieldIds} from '../shared/deckLook';
import {starterBackgrounds,backgroundNames,profileBackground} from '../shared/profileAppearance';
import {fieldSkins} from './glassBoard/skin';
import {loungeText as tr} from './loungeText';
import {portraits,pieceArt} from './deckLookArt';
import css from './deckSettings.css?raw';
import silverFrame from '../styles/silverAvatar.css?raw';

interface Settings {
 slot:DeckPreset; name:string; art:string; repName:string;
 avatar?:string|null; background?:string|null; owned:Set<string>|null; error:boolean;
 chooseCard():void; rename(button:HTMLButtonElement):void; retry():void;
 update(patch:Partial<DeckPreset>):void;
}
const people=['avatar','avatarFrame','background'] as const;
const keys=[...people,'field','stand','graveyard','sleeve','frame','effect'] as const;
type Key=typeof keys[number];
interface Choice {id:string; name:string; url?:string; locked?:boolean}
const img=(url:string,cls='')=>`<img class="${cls}" src="${esc(url)}" alt="" draggable="false">`;
const button=(go:string,body:string,cls:string,props='')=>`<button type="button" class="cursor-interaction ${cls}" data-go="${go}" ${props}>${body}</button>`;

export function renderDeckSettings(host:HTMLElement,opts:Settings){
 const {slot,owned}=opts,lang=getLang();
 const mount=host.firstElementChild as HTMLElement ?? host.appendChild(document.createElement('div'));
 mount.className='deck-look-host';mount.lang=lang;
 const root=mount.shadowRoot??mount.attachShadow({mode:'open'});
 if(!root.firstChild)root.innerHTML=`<style>${css}${silverFrame}</style><div class="deck-look v1"></div>`;
 const el=root.querySelector<HTMLElement>('.deck-look')!;
 const title={
  avatar:tr('キャラクター','Character','캐릭터'),avatarFrame:tr('フレーム','Frame','프레임'),
  background:tr('キャラ背景','Backdrop','캐릭터 배경'),field:tr('フィールド','Field','필드'),
  stand:tr('スタンド','Stand','스탠드'),graveyard:tr('墓地','Graveyard','묘지'),sleeve:tr('スリーブ','Sleeve','슬리브'),
  frame:tr('カード枠','Card edge','카드 테두리'),effect:tr('エフェクト','Effect','효과'),
 };
 const standard=tr('標準','Default','기본');
 const furniture=(key:'stand'|'graveyard')=>[
  {id:'default',name:standard,url:pieceArt(key,'default')},
  ...FURNITURE_LIST.map(c=>({id:c.id,name:c[lang].replace(/のデッキ置き場＆墓地$| Deck Holder & Graveyard$| 덱 받침 & 묘지$/,''),url:pieceArt(key,c.id),locked:!owned?.has(c.id)}))
 ];
 const choices:Record<Key,Choice[]>={
  avatar:deckCharacters.map(id=>({id,name:BOT_NPCS.find(n=>n.avatar===id)?.name[lang]??tr('シーカー','Seeker','시커'),locked:id==='NPC_LUMI'&&!owned?.has(id)})),
  avatarFrame:[{id:avatarFrames[0],name:tr('白銀の八角','Silver','백은 팔각')},
   ...FRAME_REWARDS.map(f=>({id:f.id,name:f[lang],locked:!owned?.has(f.id)}))],
  background:starterBackgrounds.map(id=>({id,name:tr(...backgroundNames[id])})),
  field:fieldIds.map((id,i)=>({id,name:i?tr('オニキス','Onyx','오닉스'):tr('アイボリー','Ivory','아이보리')})),
  stand:furniture('stand'),graveyard:furniture('graveyard'),
  sleeve:SLEEVE_LIST.map(c=>({id:c.id,name:c[lang],url:c.url})),
  frame:[{id:'default',name:tr('通常の白枠','White','기본 흰색')},...CARD_FRAMES.map(c=>({id:c.id,name:c[lang],locked:!owned?.has(c.id)}))].map((v,i)=>({...v,url:`/cosmetics/deck-parts/frame-${i}.webp`})),
  effect:[{id:'default',name:tr('なし','None','없음'),url:'/cosmetics/effect-empty.svg'},...CARD_EFFECTS.map(c=>({id:c.id,name:c[lang],url:c.url,locked:!owned?.has(c.id)}))],
 };
 const current=(k:Key)=>slot[k]??(k==='stand'||k==='graveyard'?slot.furniture:k==='avatar'?opts.avatar:k==='background'?profileBackground(opts.background):undefined);
 const index=(k:Key)=>Math.max(0,choices[k].findIndex(c=>c.id===current(k)));
 const value=(k:Key)=>esc(choices[k][index(k)].name);
 const label=(k:Key)=>`aria-label="${title[k]}・${value(k)}" title="${value(k)}"`;
 const chevron=`<i class="chevron">${icon('chev')}</i>`;
 function art(k:Key,i=index(k),whole=false){
  const selected=(key:Key)=>key===k?i:index(key);
  const item=choices[k][i];
  let body='';
  if(k==='avatar'||k==='avatarFrame'||k==='background'){
   const a=selected('avatar'),b=selected('background');
   const frame=frameReward(choices.avatarFrame[selected('avatarFrame')].id);
   body=framedPortrait(frame,`<span class="plate bg${b}">${img(portraits[deckCharacters[a]],'portrait p'+a)}</span>`,k==='avatarFrame'&&!whole);
  }else if(k==='field'){
   const pieces=whole?img(choices.graveyard[index('graveyard')].url!,'piece left')+img(choices.stand[index('stand')].url!,'piece right'):'';
   body=`<span class="field-board">${img('/art/battlefields/glass03/night.webp','night')}${img(fieldSkins[fieldIds[i]].src,'floor floor'+i)}${pieces}</span>`;
  }else body=img(item.url!,'item');
  return `<span class="art ${k}">${body}</span>`;
 }
 const desc=(k:Key)=>`<b>${title[k]}</b><span class="value">${k==='background'?`<i class="swatch bg${index(k)}"></i>`:''}${value(k)}</span>`;
 const tile=(k:Key)=>button(k,art(k)+`<b>${title[k]}</b>`+(k==='stand'||k==='graveyard'?`<span class="value">${value(k)}</span>`:''),'tile '+k,label(k));
 function layout(){
  const rename=tr('デッキ名を変更','Rename deck','덱 이름 변경');
  const rep=tr('代表カード','Featured','대표 카드');
  return `<header>${img(opts.art,'land')}
   ${button('rename',`<strong>${esc(opts.name)}</strong>${icon('edit')}`,'rename',`id="deckRename" title="${rename}" aria-label="${rename}　${esc(opts.name)}"`)}
   ${button('rep',`<span>${rep}</span><b>${esc(opts.repName)}</b>${chevron}`,'represent','id="deckRepresentative"')}</header>
   <div class="identity">${button('avatar',art('avatar'),'face',label('avatar'))}
    <div class="attrs">${people.map(k=>button(k,desc(k)+chevron,'attr',label(k))).join('')}</div></div>
   <div class="heading">${tr('対戦盤','Board','대전판')}</div>
   ${button('field',art('field')+desc('field')+chevron,'strip',label('field'))}
   <div class="pair">${tile('stand')}${tile('graveyard')}</div>
   <div class="heading">${tr('カード','Cards','카드')}</div>
   <div class="trio">${tile('sleeve')}${tile('frame')}${tile('effect')}</div>`;
 }
 const preview=(k:Key,i:number)=>art(k,i,true)+`<span class="value">${esc(choices[k][i].name)}</span>`;
 function menu(k:Key){
  const items=choices[k],locked=tr('未所持','Locked','미보유');
  const retry=opts.error?button('retry',tr('再読込','Retry','재시도'),'retry'):'';
  return `<div class="backline">${button('close',icon('back'),'back',`aria-label="${tr('戻る','Back','뒤로')}"`)}<b>${title[k]}</b>${retry}</div>
   <div class="look">${preview(k,index(k))}</div>
   <div class="options ${k}" style="--cols:2;--rows:${Math.ceil(items.length/2)}">${items.map((c,i)=>{
    const lock=!owned?'…':c.id==='NPC_LUMI'?tr('パス Lv.50','Pass Lv.50','패스 Lv.50'):locked;
    return button('pick'+i,art(k,i)+`<span>${esc(c.name)}</span>`+(i===index(k)?icon('check'):''),
      'option',`data-id="${c.id}" aria-pressed="${i===index(k)}" aria-disabled="${!!c.locked}" data-lock="${lock}"`);
   }).join('')}</div>`;
 }
 function view(key?:Key){
  el.dataset.picker=key??'';
  el.classList.toggle('picking',!!key);
  el.innerHTML=key?menu(key):layout();
  el.querySelectorAll('button').forEach(b=>b.onfocus=hover);
 }
 const picker=()=>el.dataset.picker as Key|undefined;
 const focus=(k:string)=>el.querySelector<HTMLButtonElement>(`[data-go="${k}"]`)?.focus({preventScroll:true});
 function back(){const k=picker();view();if(k)focus(k);}
 el.onclick=e=>{
  const btn=(e.target as Element).closest('button');
  if(!btn)return;
  const cmd=btn.dataset.go!,k=picker();
  if(cmd==='close')return back();
  if(cmd==='retry')return opts.retry();
  if(cmd==='rep')return opts.chooseCard();
  if(cmd==='rename')return opts.rename(btn);
  if(k&&cmd.startsWith('pick')){
   const i=Number(cmd.slice(4)),item=choices[k][i];
   if(item.locked){el.querySelector('.look')!.innerHTML=preview(k,i);return;}
   el.dataset.picker='';
   opts.update({[k]:item.id});
   focus(k);
  }else if(keys.some(key=>key===cmd)){view(cmd as Key);focus('close');}
 };
 const hover=(e:Event)=>{
  const option=(e.target as Element).closest<HTMLButtonElement>('.option'),k=picker();
  if(option&&k)el.querySelector('.look')!.innerHTML=preview(k,Number(option.dataset.go!.slice(4)));
 };
 el.onpointerover=hover;
 el.onkeydown=e=>{if(e.key==='Escape'&&picker()){e.stopPropagation();back();}};

 el.onpointerout=e=>{
  const k=picker();
  if(k&&(e.target as Element).closest('.option')&&!(e.relatedTarget as Element|null)?.closest?.('.option'))
   el.querySelector('.look')!.innerHTML=preview(k,index(k));
 };
 view(picker());
}
