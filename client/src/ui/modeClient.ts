import { mountSettings } from './settings';
import { getEffectsVolume } from './sound';
import { getLang, onLangChange } from '../i18n';
import type { App } from '../router';
import { api } from '../net/api';
import { characterAppearance } from './characterAppearance';
import { mountGiftInbox } from './giftInbox';
import { showInquiryModal, showInviteModal } from '../screens/home';
import { incomingChallenge } from '../screens/friends';
import type { LoungePage } from './lounge';
import type { LiveFrame } from './nocturne/bridge';
import '../../expedition/client/multiplayer.css';

// The embedded shell supplies account controls, friends and settings.
export function mountModeClient(app: App) {
  const account=app.user!.id;
  const guest=account==='local-guest-user';
  const frame=document.createElement('iframe');
  frame.id='mode-client';
  frame.title='LORE';
  frame.allow='fullscreen';
  const life=new AbortController(),opts={signal:life.signal};
  let signalReady!:()=>void;
  const clientReady=new Promise<void>(resolve=>{signalReady=resolve;});
  let ready=false,expanded=false,width=0,top=0;
  let page:LoungePage|undefined='home';
  const post=(type:string,data:object={})=>frame.contentWindow?.postMessage({type,...data},location.origin);
  let homeHud=false;
  const sendVolume=()=>post('lore:volume',{volume:getEffectsVolume()});
  document.addEventListener('lore:volume-change',sendVolume,opts);
  const sendLanguage=()=>post('lore:language',{lang:getLang()});
  life.signal.addEventListener('abort',onLangChange(sendLanguage),{once:true});
  function sync(){
    const user=app.user;
    if(!user||user.id!==account)return;
    post('lore:account',{user:{
      name:user.display,tag:'#'+(guest?'0001':user.id.slice(-4)),credits:user.credits,orange:user.orange??0,
      avatar:characterAppearance(user.avatar).icon
    }});
  }
  const invitations=incomingChallenge(app);
  const canInvite=()=>ready&&!expanded&&(page==='home'||page==='prepare');
  let fetching=false;
  async function contacts(){
    if(guest||fetching||document.hidden||life.signal.aborted||frame.hidden)return;
    fetching=true;
    try{
      const result=await api.friends(life.signal);
      if(life.signal.aborted)return;
      if(canInvite())invitations.sync(result.challenges);
      if(page==='prepare')app.root.dispatchEvent(new CustomEvent('lore:contacts',{detail:result.friends}));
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
    const visible=ready&&lounge;
    frame.hidden=!visible;
    frame.toggleAttribute('data-home-actions',visible&&homeHud&&page==='home'&&!expanded);
    document.body.classList.toggle('integrated',visible);
    const left=Math.min(innerWidth,Math.max(0,width));
    app.root.style.setProperty('--lore-play-width',left+'px');
    const clipped=visible&&!expanded;
    frame.toggleAttribute('data-clipped',clipped);
    frame.style.clipPath=clipped?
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
      if(width===data.width&&top===data.top&&expanded===data.overlay&&homeHud===data.homeHud)return;
      homeHud=data.homeHud===true;
      width=data.width;top=data.top;expanded=data.overlay;layout();return;
    }
    if(data?.type!=='lore:client-action'||app.user?.id!==account)return;
    if(data.action==='ready'){
      const dialog=frame.contentDocument?.querySelector<HTMLDialogElement>('#prefs');
      if(dialog)mountSettings(dialog,life.signal);
      ready=true;sendVolume();sendLanguage();layout();signalReady();void contacts();return;}
    if(frame.hidden)return;
    if(document.querySelector('dialog[open],.overlay'))return;
    if(data.action==='leave'){
      if(page==='home')return;
      if(page==='shop'&&app.root.querySelector('[data-return-market]'))app.shop();
      else app.home();
      return;
    }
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
    switch(data.action){
      case 'shop':app.shop();break;
      case 'season':app.seasonPass();break;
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
  let ticks=0;
  const timer=window.setInterval(()=>{if(++ticks%3===0||canInvite())void contacts();},10000);
  frame.hidden=true;
  frame.src='/expedition/client/?shell=32';
  document.body.append(frame);
  return {
    beginEntrance(){
      const shortcuts=document.querySelector<HTMLElement>('.home-shortcuts');
      frame.inert=true;
      if(shortcuts)shortcuts.inert=true;
      const scene=clientReady.then(()=>document.querySelector<LiveFrame>('#nocturne-home')?.loreHome?.firstPaint);
      return {scene,finish(){
        frame.inert=false;
        if(shortcuts)shortcuts.inert=false;
        if(!life.signal.aborted)layout();
      }};
    },
    show(next?:LoungePage){const refresh=page==='friends';invitations.close();page=next;layout();if(refresh)void contacts();},
    destroy(){
      life.abort();invitations.close();clearInterval(timer);stopMail?.();frame.remove();
      app.root.inert=false;app.root.style.removeProperty('--lore-play-width');
      document.body.classList.remove('integrated');
    }
  };
}
