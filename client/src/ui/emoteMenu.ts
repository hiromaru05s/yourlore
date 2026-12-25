import {api} from '../net/api';
import {EMOTE_IDS,EMOTE_INTERVAL,EMOTE_LIMIT,showEmote} from '../shared/emotes';
import {loungeText as l} from './loungeText';
import '../styles/emotes.css';

const phrases=()=>[
 l('よろしく','Hello','안녕'),l('ありがとう','Thanks','고마워'),l('お見事','Nice!','멋져'),l('びっくり！','Wow!','와!'),
 l('考え中…','Thinking…','생각 중'),l('いい勝負！','GG!','좋은 승부!'),l('頑張ろう','Let’s go','힘내자'),l('敬意を','Respect','존경해'),
];
export const label=(id:string)=>phrases()[EMOTE_IDS.indexOf(id)];
export function editEmotes(panel:HTMLElement){
 const box=document.createElement('section');
 box.className='emoteEditor lore-design';panel.replaceChildren(box);
 box.textContent=l('読み込み中…','Loading…','불러오는 중…');
 const failure=()=>{box.innerHTML='<button class="lds-button">'+l('再試行','Retry','재시도')+'</button>';
  box.querySelector('button')!.onclick=()=>editEmotes(panel);};
 void api.emotes().then(({owned,equipped})=>{
  const draft=[...equipped];
  box.innerHTML=`<h2>${l('エモートを装備','Equip emotes','이모트 장착')} <span></span></h2>
   <p>${l('選んだ順にホイールに並びます。もう一度押すと外せます。','Pick in wheel order. Select again to remove.','선택한 순서로 배치됩니다. 다시 누르면 해제합니다.')}</p>
   <div class="emoteChoices"></div>
   <button class="lds-button" data-variant="primary" data-save>${l('保存','Save','저장')}</button>
   <output role="status"></output>`;
  const choices=box.querySelector<HTMLElement>('.emoteChoices')!;
  const save=box.querySelector<HTMLButtonElement>('[data-save]')!;
  const status=box.querySelector('output')!;
  const paint=()=>{
   box.querySelector('h2 span')!.textContent=draft.length+' / '+EMOTE_LIMIT;
   choices.innerHTML=owned.map(id=>`<button class="lds-button" data-emote="${id}" aria-pressed="${draft.includes(id)}"
      ${!draft.includes(id)&&draft.length>=EMOTE_LIMIT?'disabled':''}>${draft.includes(id)?(draft.indexOf(id)+1)+'　':''}${label(id)}</button>`).join('');
   if(!owned.length)choices.textContent=l('所持しているエモートはありません','No emotes owned','보유한 이모트가 없습니다');
   save.disabled=!owned.length;
  };
  choices.onclick=e=>{
   const id=(e.target as Element).closest('button')?.dataset.emote;
   if(!id||save.disabled)return;
   if(draft.includes(id))draft.splice(draft.indexOf(id),1);
   else if(draft.length<EMOTE_LIMIT)draft.push(id);
   status.textContent='';paint();
  };
  save.onclick=async()=>{
   save.disabled=true;
   try{await api.equipEmotes(draft);status.textContent=l('保存しました','Saved','저장했습니다');save.disabled=false;}
   catch{failure();}
  };
  paint();
 }).catch(failure);
}

export function duelEmotes(send:(id:string)=>void){
 const dock=document.createElement('div'),wheel=document.createElement('dialog');
 dock.className='duelEmotes';wheel.className='emoteWheel';
 const title=l('エモート','Emotes','이모트');
 dock.innerHTML=`<button aria-label="${title}" title="${title}">···</button><output role="status" hidden></output>`;
 const open=dock.querySelector('button')!,bubble=dock.querySelector('output')!;
 let muted=false,until=0,hide=0,unblock=0,dead=false;
 wheel.innerHTML=`<div></div><button data-close aria-label="${l('閉じる','Close','닫기')}">×</button>
  <button data-mute aria-pressed="false">${l('相手をミュート','Mute opponent','상대 음소거')}</button>`;
 wheel.setAttribute('aria-label',title);
 const options=wheel.querySelector('div')!,mute=wheel.querySelector<HTMLButtonElement>('[data-mute]')!;
 const cooldown=()=>options.querySelectorAll('button').forEach(b=>b.disabled=performance.now()<until);
 document.body.append(dock,wheel);
 void api.emotes().then(({equipped})=>{
  if(dead)return;
  options.innerHTML=equipped.map((id,i)=>{
   const a=i*Math.PI/3;
   return `<button data-emote="${id}" style="left:${50+33*Math.sin(a)}%;top:${50-34*Math.cos(a)}%">${label(id)}</button>`;
  }).join('');
  if(!equipped.length)options.textContent=l('プロフィールで装備できます','Equip in Profile','프로필에서 장착하세요');
 }).catch(()=>{options.textContent=l('読み込み失敗','Load failed','불러오기 실패')});
 open.onclick=()=>{cooldown();wheel.showModal();};
 wheel.onclick=e=>{
  const b=(e.target as Element).closest('button');
  if(b===mute){
   muted=!muted;mute.setAttribute('aria-pressed',String(muted));
   if(muted&&bubble.dataset.own==='false')bubble.hidden=true;
   return;
  }
  if(b?.dataset.emote&&performance.now()>=until){
   until=performance.now()+EMOTE_INTERVAL;
   send(b.dataset.emote);cooldown();unblock=window.setTimeout(cooldown,EMOTE_INTERVAL+20);
  }
  if(b||e.target===wheel)wheel.close();
 };
 return {
  show(id:string,own:boolean){
   if(dead||!showEmote(id,own,muted))return;
   bubble.dataset.own=String(own);bubble.hidden=false;bubble.textContent=label(id);
   clearTimeout(hide);hide=window.setTimeout(()=>bubble.hidden=true,2400);
  },
  destroy(){dead=true;clearTimeout(hide);clearTimeout(unblock);wheel.remove();dock.remove()},
 };
}
