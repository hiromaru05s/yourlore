import { icon } from '../../expedition/client/icons.mjs';
import { artUrl } from './cardArt';
import { confirmAction, actionIcon, wallet } from './designSystem';
import type { App } from '../router';
import { api } from '../net/api';
import { cardName, esc } from '../i18n';
import { loungeText as L } from './loungeText';
import { DB, STARTERS } from '../shared/cards';
import { MATCH_REWARDS, type DailyQuest, type QuestState, type ProgressionState } from '../shared/progression';
import '../styles/dailyRewards.css';
import '../styles/dailyQuestCard.css';
export function questLabel(q:DailyQuest):string {
 const def=q.card?(DB[q.card]??STARTERS[q.card]):null;
 const name=def?cardName({...def,uid:'quest-name'}):q.card??'';
 const labels:Record<DailyQuest['kind'],string>={
 starterWin:L(`「${name}」を含むデッキで3勝`,`Win 3 with ${name} in your starting deck`,`시작 덱에 ${name}을 넣고 3회 승리`),
 shield:L('シールドを合計20獲得','Gain 20 Shield','실드 총 20 획득'),
 heal:L('体力を合計40回復','Restore 40 health','체력 총 40 회복'),
 damage:L('相手プレイヤーに合計150ダメージ','Deal 150 damage to opponents','상대 플레이어에게 총 150 피해'),
 buySpell:L('魔法カードを合計30枚購入','Buy 30 spell cards','마법 카드 총 30장 구매'),
 buyMonster:L('モンスターカードを合計20枚購入','Buy 20 monster cards','몬스터 카드 총 20장 구매'),
 decay:L('腐敗で相手モンスターを合計3体破壊','Destroy 3 enemy monsters with Decay','부패로 상대 몬스터 총 3체 파괴'),
 rift:L('リフトにカードを合計30枚送る','Send 30 cards to your Rift','리프트에 카드 총 30장 보내기'),
 draw:L('合計10枚の追加ドロー','Draw 10 extra cards','추가 드로우 총 10장'),
 counter:L('反撃で相手モンスターを合計3体破壊','Destroy 3 enemy monsters with Counter','반격으로 상대 몬스터 총 3체 파괴'),
 playSpell:L('魔法を合計50回プレイ','Play 50 spells','마법 총 50회 플레이'),
 playExpensive:L('コスト5以上のカードを合計20回プレイ','Play cards costing 5+ a total of 20 times','비용 5 이상 카드 총 20회 플레이'),
 playCard:L(`「${name}」を1回プレイ`,`Play ${name} once`,`${name} 1회 플레이`),
 };return labels[q.kind];
}
export const shardLabel=(n:number)=>L(`${n} ブルーシャード`,`${n} Blue Shards`,`${n} 블루 샤드`);
export const firstClearLabel=(n:number)=>L(`初回クリア ${shardLabel(n)}`,`First clear: ${shardLabel(n)}`,`첫 클리어 ${shardLabel(n)}`);
export function syncCredits(app:App,state:ProgressionState):void {if(app.user){app.user.credits=state.credits;document.dispatchEvent(new Event('lore:user'));}}
export function rewardProgressHtml(data:ProgressionState|undefined,mode:'ranked'|'online'|'bot',modeLabel?:string):string {
 const hidden=mode==='bot';
 const rewardMode=hidden?'ranked':mode,cap=MATCH_REWARDS[rewardMode].cap,value=data?Math.min(cap,Math.max(0,data[rewardMode])):0;
 const label=modeLabel??L('本日のブルーシャード','Blue Shards today','오늘의 블루 샤드');
 return `<div class="mode-reward-content"${hidden||!data?' aria-hidden="true" style="visibility:hidden"':''}><span class="mode-reward-label"><span>${label}</span><b>${data?value:'—'} / ${cap}</b></span><progress value="${value}" max="${cap}" aria-label="${esc(label)}"></progress></div>`;
}
const lastProgress = new WeakMap<App,{account:string;state:ProgressionState}>();
export const dailyQuests = (data?: ProgressionState) => data?.dailies ?? (data?.daily ? [data.daily] : []);
export const readyToClaim = (q: QuestState) => !q.claimed && q.progress >= q.quest.target;
export const hasClaimableDaily = (data: ProgressionState) => dailyQuests(data).some(readyToClaim);

// The two card-specific missions show the actual card chosen by the server.
const questArt: Record<DailyQuest['kind'], string> = {
 starterWin:'CHOSEN_KNIGHT', shield:'RELIC_PROTECTION', heal:'HIGH_ELF', damage:'FIRE_MASTER',
 buySpell:'DICE_MAGICIAN', buyMonster:'DRAGON_RIDER', decay:'DECAY_CRAFT', rift:'RIFT',
 draw:'FATE_WHEEL', counter:'COUNTERCALC', playSpell:'GENESIS_MAGIC',
 playExpensive:'ELDER_ELF_KING', playCard:'HALF_ELF',
};

export function dailyIllustration(quest:DailyQuest) {
 return artUrl.full(quest.card && (DB[quest.card] || STARTERS[quest.card]) ? quest.card : questArt[quest.kind]);
}
function questCard(q:QuestState, i:number, busy:boolean) {
 const {quest}=q, label=esc(questLabel(quest));
 const art=dailyIllustration(quest);
 const value=Math.min(quest.target,Math.max(0,q.progress));
 const ready=readyToClaim(q);
 const state=q.claimed?'is-complete':ready?'is-ready':'is-active';
 const claim=L('受け取る','Claim','받기'), change=L('変更','Replace','변경');
 const control=q.claimed
   ? `<span class="dq-task dq-received">${icon('check')}${L('受取済み','Received','수령 완료')}</span>`
   : ready
   ? `<button type="button" class="lds-button dq-task dq-claim" data-variant="primary" data-claim="${i}"
        aria-label="${label} — ${shardLabel(quest.reward)} ${claim}" ${busy?'disabled':''}>${claim}</button>`
   : `<button type="button" class="lds-button dq-task" data-variant="secondary" data-quest="${i}"
        aria-label="${label} — ${change}" ${busy||!q.rerollsLeft?'disabled':''}>${actionIcon('change')}${change}</button>`;
 return `<article class="dq-entry ${state}">
   <div class="dq-picture"><img loading="lazy" src="${esc(art)}" alt="">
     <span aria-hidden="true">QUEST　${String(i+1).padStart(2,'0')}</span>
   </div>
   <div class="dq-paper">
     <strong class="dq-title">${label}</strong>
     <div class="dq-gauge">
       <progress class="dq-meter" value="${value}" max="${quest.target}" aria-label="${label}"></progress>
       <span>${value} <small>/ ${quest.target}</small></span>
     </div>
     <div class="dq-take">${wallet(quest.reward,'blue')}${control}</div>
   </div>
 </article>`;
}

export function mountDailyRewards(app:App,host:HTMLElement,onState?:(state:ProgressionState)=>void,onRefresh?:()=>void):()=>void {
 let request=0,dead=false,data:ProgressionState|undefined,timer:ReturnType<typeof setTimeout>|undefined;
 let busy=false,notice='';
 const guest=!app.user||app.user.id==='local-guest-user',account=app.user?.id;
 const previous=lastProgress.get(app);
 if(account && !guest && previous?.account===account && previous.state.resetsAt>Date.now()) {
   data=previous.state;
   onState?.(data);
 }
 const remember=(next:ProgressionState)=>{
   data=next;
   if(account) lastProgress.set(app,{account,state:next});
 };
 const render=()=>{
  host.setAttribute('aria-busy',String(busy));
  host.toggleAttribute('data-home-pending', !guest && !data && !notice);
  const quests=dailyQuests(data),remaining=quests[0]?.rerollsLeft;
  const done=quests.filter(q=>q.progress>=q.quest.target).length;
  const summary=quests.length?`<div class="dq-summary">
    <span>${L('達成','Completed','달성')} <b>${done}</b> / ${quests.length}</span>
    <span>${L(`変更可能　残り <b>${remaining}</b> 回`,`Changes left　<b>${remaining}</b>`,`남은 변경 횟수　<b>${remaining}</b>회`)}</span>
  </div>`:'';
  const emptyLabel=guest?L('ログイン','Log in','로그인'):L('再読み込み','Retry','다시 시도');
  host.innerHTML=`${summary}<div class="dq-list">${quests.map((q,i)=>questCard(q,i,busy)).join('')}</div>
    <div class="dq-notice" role="status">${esc(notice)}</div>
    ${!quests.length?`<button type="button" class="lds-button dq-load">${emptyLabel}</button>`:''}`;
  host.querySelectorAll<HTMLButtonElement>('[data-quest]').forEach(button=>button.onclick=async()=>{
   const q=quests[Number(button.dataset.quest)];
   if(busy||dead||!q.rerollsLeft||app.user?.id!==account)return;
   const accepted=await confirmAction({
     title:L('このクエストを変更しますか？','Replace this quest?','이 퀘스트를 변경할까요?'),
     detail:questLabel(q.quest)+'　'+L('このクエストの進捗はリセットされます。','Progress on this quest will be reset.','이 퀘스트의 진행도가 초기화됩니다.'),
     cancel:L('キャンセル','Cancel','취소'),accept:L('変更する','Replace','변경'),
   });
   if(!accepted||busy||dead||app.user?.id!==account)return;
   busy=true;notice='';++request;render();
   try {
     const next=await api.rerollDaily(q.day,q.revision,q.slot??0);
     if(dead||app.user?.id!==account)return;
     remember(next);onState?.(next);syncCredits(app,next);
   } catch {
     notice=L('変更できませんでした。再度お試しください。','Could not replace. Try again.','변경하지 못했습니다. 다시 시도해 주세요.');
   } finally {
     busy=false;
     if(!dead&&app.user?.id===account){render();document.dispatchEvent(new Event('lore:rewards'));}
   }
  });
  host.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach(button=>button.onclick=async()=>{
   if(busy||dead||app.user?.id!==account)return;
   const q=quests[Number(button.dataset.claim)];
   busy=true;notice='';++request;render();
   try {
    const next=await api.claimDaily(q.day,q.revision,q.slot??0);
    if(dead||app.user?.id!==account)return;
    remember(next);notice=next.amount>0?L(`+${shardLabel(next.amount)}を受け取りました`,`Received +${shardLabel(next.amount)}`,`+${shardLabel(next.amount)} 수령 완료`):L('この報酬は受取済みです','Reward already received','이미 수령한 보상입니다');
    onState?.(next);syncCredits(app,next);
   } catch {
    if(dead||app.user?.id!==account)return;
    notice=L('受取状況を確認できません。再度お試しください。','Could not confirm claim. Try again.','수령 확인 실패. 다시 시도해 주세요.');
   } finally {
    busy=false;
    if(!dead&&app.user?.id===account){render();load();}
   }
  });
  const empty=host.querySelector<HTMLButtonElement>('.dq-load');if(empty)empty.onclick=()=>guest?app.login():load();
 };
 let refreshFailed=false;
 const load=()=>{
  if(guest||busy||dead)return;
  onRefresh?.();
  const serial=++request;void api.progression().then(next=>{
  if(dead||serial!==request||app.user?.id!==account)return;
  if(!Number.isFinite(next?.resetsAt)||(!Array.isArray(next.dailies)&&!next.daily?.quest))throw Error('Incomplete progression');
  if(refreshFailed){notice='';refreshFailed=false;}remember(next);render();onState?.(next);syncCredits(app,next);
  clearTimeout(timer);timer=setTimeout(load,Math.max(1000,next.resetsAt-Date.now()+100));
 }).catch(()=>{if(!dead&&serial===request){
    refreshFailed=true;notice=L('更新できませんでした。再読み込みしてください。','Could not update. Retry.','새로 고침에 실패했습니다. 다시 시도하세요.');
    render();host.removeAttribute('data-home-pending');
    if(!host.querySelector('.dq-load')){
      const retry=document.createElement('button');
      retry.className='lds-button dq-load';
      retry.textContent=L('再読み込み','Retry','다시 시도');
      retry.onclick=()=>{retry.disabled=true;load();};
      host.append(retry);
    }
  }});};
 window.addEventListener('focus',load);document.addEventListener('lore:rewards',load);render();load();
 return()=>{dead=true;clearTimeout(timer);window.removeEventListener('focus',load);document.removeEventListener('lore:rewards',load);};
}
