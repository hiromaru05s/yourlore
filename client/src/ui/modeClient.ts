import {icon} from '../../expedition/client/icons.mjs';
import {loungeText as l} from './loungeText';
import { getLang, onLangChange } from '../i18n';
import type { App } from '../router';
import { api } from '../net/api';
import { seekerLevel } from '../shared/progression';
import { characterAppearance } from './characterAppearance';
import { mountGiftInbox } from './giftInbox';
import { showInquiryModal, showInviteModal } from '../screens/home';
import type { LoungePage } from './lounge';
import '../../expedition/client/multiplayer.css';

// Keep the native, authenticated router in the top window. The mode picker
// covers it on entry and only occupies the shared chrome while in LORE.
export function mountModeClient(app: App) {
  const account=app.user!.id;
  const guest=account==='local-guest-user';
  const frame=document.createElement('iframe');
  frame.id='mode-client';
  frame.title='LORE ｜ 回帰遊戯・LORE';
  frame.allow='fullscreen';
  const life=new AbortController(),opts={signal:life.signal};
  let ready=false,active=false,expanded=false,width=0,top=0;
  let page:LoungePage|undefined='home';
  const post=(type:string,data:object={})=>frame.contentWindow?.postMessage({type,...data},location.origin);
  // This control spans the two HOME layouts. Keep it outside the clipped
  // header iframe so it remains clickable below the profile in both views.
  const pass=document.createElement('button');
  pass.type='button';
  pass.id='homeSeasonPass';
  pass.hidden=true;
  let homeHud=false,profileLeft=0;
  const sendLanguage=()=>{
    post('lore:language',{lang:getLang()});
    const name=l('シーズンパス','Season pass','시즌 패스');
    pass.innerHTML=`<span>${icon('book')}</span><b>${name}</b>${icon('chev')}`;
    pass.title=name;
    pass.setAttribute('aria-label',name);
  };
  pass.addEventListener('click',()=>{if(page==='home' && !pass.hidden && app.user?.id===account)app.seasonPass();},opts);
  life.signal.addEventListener('abort',onLangChange(sendLanguage),{once:true});
  function sync(){
    const user=app.user;
    if(!user||user.id!==account)return;
    const xp=seekerLevel(user.exp);
    post('lore:account',{user:{
      name:user.display,tag:'#'+(guest?'0001':user.id.slice(-4)),credits:user.credits,orange:user.orange??0,
      avatar:characterAppearance(user.avatar).icon,level:xp.level,progress:xp.progress,required:xp.required,max:xp.max
    }});
  }
  let fetching=false;
  async function contacts(){
    if(guest||fetching||document.hidden||life.signal.aborted||frame.hidden)return;
    fetching=true;
    try{
      const result=await api.friends(life.signal);
      if(life.signal.aborted)return;
      post('lore:account',{pending:result.incoming.length+result.challenges.length,contacts:result.friends.map(f=>({
        name:f.display,id:f.display+'#'+f.id.slice(-4),userId:f.id,
        avatar:characterAppearance(f.avatar).icon,online:f.online,
        status:!f.online?'オフライン':f.state==='online'||f.state==='bot'?'LORE で対戦中':'オンライン'
      }))});
    }catch{/* Keep the last successful list when a poll fails. */}
    finally{fetching=false;}
  }
  function layout(){
    const lounge=page!==undefined&&page!=='login'&&page!=='tutorial';
    const visible=ready&&lounge&&(active||page==='home');
    frame.hidden=!visible;
    pass.hidden=!(visible&&homeHud&&page==='home'&&!expanded);
    pass.style.left=Math.max(8,profileLeft)+'px';
    pass.style.top=(top+5)+'px';
    const chrome=visible&&active;
    document.body.classList.toggle('integrated',chrome);
    app.root.inert=visible&&!active;
    const left=Math.min(innerWidth,Math.max(0,width));
    app.root.style.setProperty('--lore-play-width',left+'px');
    frame.style.clipPath=chrome&&!expanded?
      `polygon(0 0,100% 0,100% 100%,${left}px 100%,${left}px ${top}px,0 ${top}px)`:'';
    if(visible)sync();
  }
  let stopMail:(()=>void)|undefined;
  const letter=document.createElement('button');
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow||life.signal.aborted)return;
    const data=event.data;
    if(data?.type==='lore:client-layout'){
      if(!Number.isFinite(data.width)||!Number.isFinite(data.top))return;
      const changed=Number.isFinite(data.profileLeft)&&(homeHud!==data.homeHud||profileLeft!==data.profileLeft);
      if(!changed&&width===data.width&&top===data.top&&expanded===data.overlay)return;
      if(changed){homeHud=data.homeHud===true;profileLeft=data.profileLeft;}
      width=data.width;top=data.top;expanded=data.overlay;layout();return;
    }
    if(data?.type!=='lore:client-action'||app.user?.id!==account)return;
    if(data.action==='ready'){ready=true;sendLanguage();layout();void contacts();return;}
    if(frame.hidden)return;
    if(data.action==='closed'){active=false;layout();return;}
    if(document.querySelector('dialog[open],.overlay'))return;
    if(data.action==='leave'){
      if(page==='home')post('lore:home');
      else if(page==='shop'&&app.root.querySelector('[data-return-market]'))app.shop();
      else app.home();
      return;
    }
    // The inbox is a modal over either HOME. Keep the current mode on close.
    const restore = () => {
      if(!frame.hidden&&!life.signal.aborted)post('lore:focus',{action:data.action==='mail'?'mail':'settings'});
    };
    if(data.action==='mail'){
      const button=app.root.querySelector<HTMLButtonElement>('#homeGifts');
      if(!button)stopMail??=mountGiftInbox(app,letter);
      (button??letter).click();
      document.querySelector('dialog.gift-inbox')?.addEventListener('close',restore,{once:true});
      return;
    }
    active=true;layout();
    switch(data.action){
      case 'multi':break;
      case 'shop':app.shop();break;
      case 'settings':app.settings();break;
      case 'profile':app.profile(data.userId);break;
      case 'friends':app.friends();break;
      case 'help':app.single({tab:'training'});break;
      case 'inquiry':showInquiryModal(restore);break;
      case 'invite':void showInviteModal(life.signal,restore);break;
    }
  },opts);
  document.addEventListener('lore:user',sync,opts);
  window.addEventListener('focus',contacts,opts);
  const timer=window.setInterval(contacts,30000);
  frame.hidden=true;
  frame.src='/expedition/client/?archive='+encodeURIComponent(account);
  document.body.append(frame,pass);
  return {
    show(next?:LoungePage){const refresh=page==='friends';page=next;layout();if(refresh)void contacts();},
    destroy(){
      life.abort();clearInterval(timer);stopMail?.();frame.remove();pass.remove();
      app.root.inert=false;app.root.style.removeProperty('--lore-play-width');
      document.body.classList.remove('integrated');
    }
  };
}
