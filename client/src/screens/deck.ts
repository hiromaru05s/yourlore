import {icon} from '../../expedition/client/icons.mjs';
import {FREE_SLEEVE_IDS,isFreeSleeve} from '../shared/freeSleeves';
import {deckName,mountDeckLibrary} from './deckLibrary';
import {backgroundNames,openAppearancePicker} from '../ui/appearancePicker';
import {characterAppearance} from '../ui/characterAppearance';
import {profileBackground,starterBackgrounds} from '../shared/profileAppearance';
import {finishArtPreview} from '../ui/finishArtPreview';
import {artUrl} from '../ui/cardArt';
import {deckFurniturePreview} from '../ui/deckFurniturePreview';
import {disposeCardFrames} from '../ui/cardFrame';
import {cosmetic} from '../shared/cosmetics';
import {CARD_EFFECTS} from '../shared/cardEffects';
import {TutorialSpotlight} from '../ui/tutorialSpotlight';
import {copy as c} from '../shared/tutorialSteps';
import {onboardingDeck,isOnboardingDeck} from '../shared/onboarding';
import {ownsDeck} from '../shared/collection';
import {installDeckDrag} from '../ui/deckDrag';
import {deckDisplayArt} from '../ui/deckMasterArt';
import {prepareDeckCard} from '../ui/deckCardQuality';
import {disposeCardEffects} from '../ui/cardFinish';
import {combinedCards,starterCollection,constrainDeckStore} from '../shared/collection';
import {renderDeckAppearance,type CosmeticGroup} from '../ui/deckAppearance';
import {isLocalDevAccount,loadLocalGuestProfile} from '../dev/localAccount';
import {revealCards,cancelRevealCards} from '../ui/assetReadiness';
import { menuIcon as homeIcon } from "../ui/designSystem";
import { loungeText } from "../ui/loungeText";
// ============================================================
// LORE — 덱 빌더. 프리셋 9슬롯 × (초기 덱 9장 = 어튠 1 고정 + 자유 8장).
// 덱마다 "마켓 알림이"(watch)를 설정: 게임 중 마켓/제시에 그 카드가 뜨면
// 은은하게 표시된다. 저장은 서버(users.decks JSON + 활성 덱 csv 캐시).
// ============================================================
import type { App, Screen } from "../router";
import { deckRepresentative, sleeveUrl, DB, STARTERS, DECK_POOL, DECK_SIZE, DECK_MAX_COPIES, WATCH_MAX, BUYABLE_POOL, deckStoreForUser, sanitizeDeckName, type DeckStore } from "../shared/cards";
import type { CardDef, CardInst } from "../shared/types";
import { cardEl } from "../ui/cardView";
import { bindZoom, zoomCard } from "../ui/cardInspection";
import { cardPicker, confirmDialog } from "../ui/modal";
import { api } from "../net/api";
import { t, cardName, onLangChange, getLang, esc } from "../i18n";

const def = (id: string): CardDef => STARTERS[id] ?? DB[id];

export function mountDeck(app: App, options:{tutorial?:boolean;slot?:number;singleReturn?:()=>void}={}): Screen {
  if(!options.tutorial && options.slot===undefined)return mountDeckLibrary(app);
  const settingLabels={
    character:loungeText('キャラクター','Character','캐릭터'),
    background:loungeText('背景色','Background color','배경색'),
    sleeve:loungeText('スリーブ','Sleeve','슬리브'),
    furniture:loungeText('デッキ置き場＆墓地','Deck holder & graveyard','덱 받침 & 묘지'),
    effect:loungeText('エフェクト','Effect','이펙트'),
    frame:loungeText('フレーム','Frame','프레임'),
  };
  const wrap = document.createElement("div");
  wrap.className = "screen deck-screen";
  wrap.innerHTML = `
    <div class="screen-brand"><div class="mark"></div><h1>LORE</h1></div>
    <div class="panel deck-panel" id="deckWorkspace">
      <h2 class="menu-sr-title">${t("deck.title")}</h2>
      <aside class="deck-settings deck-frame" id="deckSettings">
        <button type="button" id="deckRename"><strong></strong>${homeIcon('edit')}</button>
        <button type="button" data-setting="character"><img alt=""></button>
        <div class="deck-colors" role="group" aria-label="${settingLabels.background}">
          ${starterBackgrounds.map(color=>`<button type="button" data-swatch="${color}" data-background="${color}" title="${loungeText(...backgroundNames[color])}" aria-label="${loungeText(...backgroundNames[color])}"></button>`).join('')}
        </div>
        <button type="button" id="deckRepresentative"><img alt=""><span>${loungeText('代表カード','Featured card','대표 카드')}</span></button>
        <div class="deck-setting-grid">${(['sleeve','furniture','effect','frame'] as const).map(key=>`<button type="button" data-setting="${key}"><span class="equipment-art" aria-hidden="true"></span></button>`).join('')}</div>
      </aside>
      <div class="deck-editor">
      <div class="deck-controls editor-actions">
        <button type="button" id="libraryBack"><span aria-hidden="true">‹</span> ${options.singleReturn?loungeText('シングルに戻る','Back to Single','싱글로 돌아가기'):loungeText('デッキ一覧','Decks','덱 목록')}</button>
        <button id="editTab" class="deck-formation" aria-selected="true"><span>${loungeText('編成','Formation','편성')}</span><b id="deckCount"></b></button>
        <div class="deck-secondary-actions"><button id="watchTab" aria-selected="false">${t("deck.watch.title")}</button></div>
        <button class="deck-use" id="useBtn"></button>
        <button id="deckUndo" class="lore-button-quiet" aria-label="${loungeText('元に戻す','Undo','되돌리기')}">${icon("undo")}</button>
        <button class="deck-confirm deck-action confirm" id="save"><svg class="confirm-seal" viewBox="0 0 28 28" aria-hidden="true"><path class="seal-edge" d="M14 2 26 14 14 26 2 14Z"/><path class="seal-check" d="m8.5 14 3.5 3.5 7.5-8"/></svg><span class="confirm-label">${loungeText('デッキを確定','Confirm deck','덱 확정')}</span></button>
      </div>
      <section id="deckEditSection"><div class="deck-stage" aria-hidden="true"><div class="deck-stage-depth"></div><svg class="deck-stage-floor" viewBox="0 0 1200 160" preserveAspectRatio="none"><defs><linearGradient id="deck-stone" x2="0" y2="1"><stop stop-color="#27434b" stop-opacity=".1"/><stop offset=".75" stop-color="#172b36"/><stop offset="1" stop-color="#08131d"/></linearGradient><linearGradient id="deck-rim"><stop stop-color="#829b9a" stop-opacity="0"/><stop offset=".25" stop-color="#819c9c" stop-opacity=".6"/><stop offset=".5" stop-color="#d2d6bd" stop-opacity=".7"/><stop offset=".75" stop-color="#819c9c" stop-opacity=".6"/><stop offset="1" stop-color="#829b9a" stop-opacity="0"/></linearGradient></defs><path d="M130 16 Q600 -10 1070 16 L1180 117 Q600 166 20 117Z" fill="url(#deck-stone)"/><path d="M20 117 Q600 166 1180 117L1180 128Q600 176 20 128Z" fill="#030c15"/><path d="M20 116 Q600 164 1180 116 M73 99 Q600 145 1127 99" fill="none" stroke="url(#deck-rim)"/><path d="M140 28 100 85M1060 28 1100 85M170 42Q600 21 1030 42" fill="none" stroke="#77979e" stroke-opacity=".14"/><path d="m580 139 20-7 20 7-20 7Z" fill="none" stroke="#bdd3ce" stroke-opacity=".5"/></svg></div><div class="deck-cur" id="deckCur" aria-label="${loungeText('編成中のカード','Cards in deck','편성 카드')}"></div><span id="deckHint" role="status"></span></section></div>
      <section id="deckCandidates" class="deck-candidate-column deck-frame"><div class="deck-pool" id="deckPool"></div></section>
      <section id="deckWatchSection" class="deck-frame" hidden><div class="deck-pool-head deck-watch-head">${homeIcon("bell")} ${t("deck.watch.title")} <b id="watchCount"></b></div>
      <div class="deck-note">${t("deck.watch.desc")}</div>
      <input class="deck-watch-search" id="watchSearch" aria-label="${t("deck.watch.search")}" placeholder="${t("deck.watch.search")}">
      <div class="deck-pool deck-watchpool" id="watchPool"></div><div class="collection-pager"><button id="watchPrev" aria-label="${loungeText('前のページ','Previous page','이전 페이지')}">‹</button><span id="watchPage"></span><button id="watchNext" aria-label="${loungeText('次のページ','Next page','다음 페이지')}">›</button></div>
      </section><section id="deckAppearanceSection" class="deck-frame" hidden></section><div class="deck-msg" id="deckMsg" role="status" aria-live="polite"></div>
    </div>`;
  app.root.appendChild(wrap);

  // ---- 상태: 서버 저장분(프리셋 9슬롯) 로드, 없으면 기존 단일 덱을 1번 슬롯에 승계 ----
  const motion=app.user?.animated??{};
  const starterCards=combinedCards(starterCollection(app.user?.starterCards),motion);
  const store: DeckStore = isLocalDevAccount()?deckStoreForUser(app.user):constrainDeckStore(deckStoreForUser(app.user),starterCards);
  // Cull and Chest use the spell group, as in the visible supply order.
  const typeOrder:Record<CardDef['t'],number>={mon:0,spell:1,starter:1,quest:2,trap:3};
  const sortCards=(cards:string[])=>cards.sort((a,b)=>typeOrder[def(a).t]-typeOrder[def(b).t]||def(a).cost-def(b).cost||a.localeCompare(b,'en'));
  const sortedPool=sortCards([...DECK_POOL]);
  const cur = options.tutorial ? store.sel : Math.min(store.list.length-1,Math.max(0,options.slot ?? store.sel)); // 현재 편집 중인 슬롯 (store.sel = 게임에 사용되는 슬롯)
  sortCards(store.list[cur].cards);
  let watchQ = "";
  let activeTab:'edit'|'watch'|'appearance'='edit';
  let cosmeticGroup:CosmeticGroup='sleeve';
  let watching=false,watchPage=0,watchRevision=0;
  let owned:Set<string>|null=null,cosmeticError=false;
  let saved = JSON.stringify(store);
  let guide:TutorialSpotlight|undefined,lessonIndex=0,deckSaved=false;
  const draftKey='lore:onboarding:deck:'+app.user?.id;
  if(options.tutorial){
    store.list[cur].cards=sortCards(onboardingDeck());
    try{
      const draft=JSON.parse(sessionStorage.getItem(draftKey)??'null');
      if(draft&&Array.isArray(draft.cards)&&ownsDeck(draft.cards,starterCards)&&
       (isOnboardingDeck(draft.cards)||draft.cards.length===7&&draft.cards.filter((id:string)=>id==='STARTER_TRASH').length===5&&draft.cards.filter((id:string)=>id==='STARTER_CHEST').length===2)){
        store.list[cur].cards=sortCards(draft.cards);lessonIndex=draft.cards.length===7?4:5;
      }
    }catch{}
  }
  const saveDraft=()=>{if(options.tutorial&&!deckSaved)try{sessionStorage.setItem(draftKey,JSON.stringify({cards:store.list[cur].cards}));}catch{}};
  let saving = false;
  let dead = false;
  let closeRename:(()=>void)|undefined;
  let closeAppearance:(()=>void)|undefined;
  let pending: string | null = null;
  let undo: string[] | null = null;
  const lifecycle=new AbortController();
  const handRows=new Map<string,HTMLElement>(),poolRows=new Map<string,HTMLElement>();
  const controlIcon=(swap=false,add=false)=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${swap?'M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4':add?'M6 12h12M12 6v12':'M6 12h12'}"/></svg>`;

  const q = (id: string): HTMLElement => wrap.querySelector("#" + id) as HTMLElement;
  const settingsEl = q("deckSettings"), curEl = q("deckCur"), poolEl = q("deckPool"), watchEl = q("watchPool");
  const countEl = q("deckCount"), watchCountEl = q("watchCount"), msgEl = q("deckMsg");
  const saveBtn = q("save") as HTMLButtonElement, useBtn = q("useBtn") as HTMLButtonElement;
  const searchEl = q("watchSearch") as HTMLInputElement;

  const setTab = (next:typeof activeTab):void => {
    pending = null;
    activeTab=next;watching=next==='watch';
    for(const key of ['edit','watch','appearance'] as const){
      q('deck'+key[0].toUpperCase()+key.slice(1)+'Section').hidden=key!==next;
      if(key!=='appearance')q(key+'Tab').setAttribute('aria-selected',String(key===next));
    }
    q('deckCandidates').hidden=next!=='edit';
    render();
  };
  q('editTab').onclick=()=>setTab('edit');q('watchTab').onclick=()=>setTab('watch');
  const inst = (id: string, uid: string): CardInst => ({ uid, ...structuredClone(def(id)) });
  const deck = (): string[] => store.list[cur].cards;
  const watch = (): string[] => store.list[cur].watch;
  const countOf = (id: string): number => deck().filter((x) => x === id).length;

  const canAdd=(id:string)=>!saving&&(!options.tutorial||id!=='STARTER_TRASH'&&deck().length===7)&&(DECK_POOL.includes(id))&&countOf(id)<Math.min(DECK_MAX_COPIES,isLocalDevAccount()?DECK_MAX_COPIES:starterCards[id]??0);
  // 알림이 후보 = 마켓/제시에 나올 수 있는 카드 전부 (코스트순)
  const WATCHABLE = [...BUYABLE_POOL].sort((a, b) => DB[a].cost - DB[b].cost || DB[a].name.localeCompare(DB[b].name));

  let cancelDrag=()=>{};
  const render = (): void => {
    saveDraft();
    cancelDrag();
    wrap.dataset.tab=activeTab;
    q("deckEditSection").inert = saving; q("deckWatchSection").inert = saving; q("deckAppearanceSection").inert = saving; settingsEl.inert = saving;q('deckCandidates').inert=saving;
    const slot=store.list[cur];
    const character=characterAppearance(slot.avatar ?? app.user?.avatar);
    const background=profileBackground(slot.background ?? app.user?.background);
    const rename=q('deckRename') as HTMLButtonElement;
    rename.querySelector('strong')!.textContent=deckName(slot,cur);
    rename.title=loungeText('デッキ名を変更','Rename deck','덱 이름 변경');
    rename.setAttribute('aria-label',rename.title+' · '+deckName(slot,cur));
    const featured=deckRepresentative(slot);
    const representative=q('deckRepresentative') as HTMLButtonElement;
    const artwork=artUrl.full(featured);
    const banner=representative.querySelector('img')!;
    if(banner.getAttribute('src')!==artwork)banner.src=artwork;
    const pickTitle=loungeText('代表カードを選択','Choose featured card','대표 카드 선택');
    representative.setAttribute('aria-label',pickTitle+' · '+cardName(inst(featured,featured)));
    representative.onclick=()=>{
      const cards=[...new Set(['STARTER_MANA',...slot.cards])].map(id=>inst(id,id));
      cardPicker(pickTitle,cards,id=>{
        if(!id || dead)return;
        slot.representative=id;render();
      });
    };
    const portrait=settingsEl.querySelector<HTMLButtonElement>('[data-setting=character]')!;
    portrait.dataset.background=background;
    const illustration=portrait.querySelector('img')!;
    const source=character.daylightPoster ?? character.home;
    if(illustration.getAttribute('src')!==source)illustration.src=source;
    portrait.title=settingLabels.character+' · '+character.name();
    portrait.setAttribute('aria-label',portrait.title);
    portrait.onclick=()=>{closeAppearance?.();closeAppearance=openAppearancePicker(slot.avatar ?? app.user?.avatar ?? null,background,async(avatar,scene)=>{
      if(dead||saving)return;
      if(avatar==='SEEKER_HOODED')slot.avatar=avatar;else delete slot.avatar;
      slot.background=scene;render();
    });};
    settingsEl.querySelectorAll<HTMLButtonElement>('[data-swatch]').forEach(button=>{
      const color=profileBackground(button.dataset.swatch);
      button.setAttribute('aria-pressed',String(background===color));
      button.onclick=()=>{slot.background=color;render();};
    });
    for(const button of settingsEl.querySelectorAll<HTMLButtonElement>('.deck-setting-grid button')){
      const key=button.dataset.setting as CosmeticGroup;
      const equipped=slot[key] ?? 'default';
      const item=key==='effect'?CARD_EFFECTS.find(item=>item.id===equipped):cosmetic(equipped);
      const label=item?.[getLang()] ?? (key==='effect'?loungeText('なし','None','없음'):loungeText('標準','Default','기본'));
      button.title=settingLabels[key]+' · '+label;
      button.setAttribute('aria-label',button.title);
      button.classList.toggle('is-current',activeTab==='appearance'&&key===cosmeticGroup);
      const art=button.querySelector<HTMLElement>('.equipment-art')!;
      const sampleId=key==='effect'||key==='frame'?featured:'';
      if(art.dataset.equipped!==equipped || art.dataset.sample!==sampleId){
        art.dataset.sample=sampleId;
        art.dataset.equipped=equipped;
        disposeCardEffects(art);disposeCardFrames(art);
        if(key==='sleeve'||key==='furniture'){
          const img=document.createElement('img');img.alt='';img.src=key==='sleeve'?sleeveUrl(equipped):deckFurniturePreview(equipped);
          art.replaceChildren(img);
        }else if(key==='effect'){
          art.replaceChildren(finishArtPreview(featured,equipped));
        }else{
          const sample=cardEl(inst(featured,'deck-setting-frame'),{size:'mkt',effect:'default',frame:equipped});
          sample.inert=true;art.replaceChildren(sample);
        }
      }
      button.onclick=()=>{cosmeticGroup=key;setTab('appearance');};
    }
    rename.onclick=()=>{
      if(dead||saving)return;closeRename?.();
      const slot=cur,ov=document.createElement('div');ov.className='overlay';
      ov.innerHTML=`<div class="modal"><h2>${rename.title}</h2><label for="deckNameInput">${loungeText('デッキ名（24文字まで）','Deck name (up to 24 characters)','덱 이름 (최대 24자)')}</label><input class="input" id="deckNameInput" maxlength="48" value="${esc(store.list[slot].name||'')}" placeholder="${t('deck.slot').replace('{n}',String(slot+1))}"><p class="set-desc">${loungeText('空欄で元の名前に戻せます。変更後は「保存」で確定します。','Leave blank to restore the default. Use Save to keep your changes.','비워 두면 기본 이름으로 돌아갑니다. 변경 후 저장해 주세요.')}</p><div class="modal-row"><button class="btn btn-ghost" id="deckRenameCancel">${t('common.cancel')}</button><button class="btn btn-gold" id="deckRenameApply">${t('common.confirm')}</button></div></div>`;
      document.body.append(ov);const input=ov.querySelector<HTMLInputElement>('#deckNameInput')!;
      const close=()=>{ov.remove();closeRename=undefined;if(!dead&&rename.isConnected)rename.focus();};closeRename=close;
      ov.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
      const apply=()=>{if(dead||saving)return;const name=sanitizeDeckName(input.value);if(name)store.list[slot].name=name;else delete store.list[slot].name;close();render();msgEl.textContent=loungeText('デッキ名を変更しました。「保存」で確定します。','Deck renamed. Save to keep your changes.','덱 이름을 변경했습니다. 저장해 주세요.');};
      ov.querySelector<HTMLButtonElement>('#deckRenameCancel')!.onclick=close;ov.querySelector<HTMLButtonElement>('#deckRenameApply')!.onclick=apply;input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();apply();}};input.oninput=()=>{input.value=Array.from(input.value).slice(0,24).join('');};input.focus();input.select();
    };
    useBtn.innerHTML = cur === store.sel ? `${homeIcon("check")} ${t("deck.inuse")}` : t("deck.use");
    useBtn.disabled = saving || cur === store.sel || store.list.some(d => d.cards.length !== DECK_SIZE);

    useBtn.hidden = cur === store.sel;
    countEl.innerHTML = `<span>${deck().length + 1}</span><small> / ${DECK_SIZE + 1}</small>`;
    q('deckHint').textContent = pending
      ? loungeText(`${cardName(inst(pending,''))}と入れ替えるカードの「⇄」を押す`, `Press ⇄ on a card to replace it with ${cardName(inst(pending,''))}`, `${cardName(inst(pending,''))}(으)로 교체할 카드의 ⇄ 누르기`)
      : '';
    (q('deckUndo') as HTMLButtonElement).disabled = saving || (!undo && !pending);
    curEl.classList.toggle('is-replacing', !!pending);
    // Reuse both the card and its button during presses and edits.
    // Hidden formation cards are refreshed when returning to the edit tab.
    if(activeTab==='edit'){
    const handKeys=new Set<string>();const occurrences=new Map<string,number>();
    const ordered=['STARTER_MANA',...deck()];
    ordered.forEach((id,index)=>{
      const occurrence=occurrences.get(id)??0;occurrences.set(id,occurrence+1);
      const key=`${cur}:${id}:${occurrence}:${store.list[cur].effect??'default'}:${store.list[cur].frame??'default'}`;handKeys.add(key);
      let row=handRows.get(key);const fixed=index===0,c=inst(id,`dk${index}`);
      if(occurrence<motion[id])c.animated=true;
      if(!row){
        row=document.createElement('div');row.className='deck-entry'+(fixed?' is-fixed':'');row.dataset.card=id;
        const surface=document.createElement('div');surface.className='deck-card-float';
        const card=cardEl(c,{size:'mkt',fullArt:true,artSource:deckDisplayArt[id],effect:store.list[cur].effect,frame:store.list[cur].frame});prepareDeckCard(card,id);
        if(fixed)card.classList.add('deck-fixed');
        card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label',`${cardName(c)} · ${loungeText('拡大表示','Enlarge card','카드 확대')}`);
        bindZoom(card,c,undefined,undefined,store.list[cur].effect,store.list[cur].frame);
        card.onclick=()=>zoomCard(c,undefined,undefined,store.list[cur].effect,store.list[cur].frame);
        card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zoomCard(c,undefined,undefined,store.list[cur].effect,store.list[cur].frame);}};
        surface.append(card);
        if(fixed){const lock=document.createElement('span');lock.className='deck-attune-lock';lock.title=t('deck.fixed');lock.innerHTML='<svg viewBox="0 0 24 28" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M6 12V8a6 6 0 0 1 12 0v4M4 12h16v13H4z"/><path d="M12 17v4"/></svg>';surface.append(lock);}
        else{const action=document.createElement('button');action.className='deck-hand-action card-action deck-action';surface.append(action);}
        const shadow=document.createElement('span');shadow.className='deck-card-shadow';shadow.setAttribute('aria-hidden','true');row.append(shadow,surface);handRows.set(key,row);
      }
      row.dataset.index=String(index);row.style.setProperty('--hand-turn',`${(index-4)*.5}deg`);row.style.setProperty('--hand-lift',`${Math.abs(index-4)*3-7}px`);
      if(!row.dataset.motionEpoch)row.dataset.motionEpoch=String(performance.now()/1000);
      row.style.setProperty('--idle-delay',`${-((Number(row.dataset.motionEpoch)-index*.35)%6.8+6.8)%6.8}s`);
      const action=row.querySelector<HTMLButtonElement>('.deck-hand-action');
      if(action){action.dataset.action=pending?'swap':'remove';action.innerHTML=controlIcon(!!pending);action.disabled=saving;
        action.setAttribute('aria-label',`${cardName(c)} · ${pending?loungeText('入れ替え','Replace','교체'):t('deck.remove')}`);
        action.onclick=()=>{if(saving||options.tutorial&&(id!=='STARTER_TRASH'||deck().length!==8||lessonIndex!==3))return;undo=[...deck()];if(pending){if(!canAdd(pending))return;deck()[index-1]=pending;pending=null;}else deck().splice(index-1,1);sortCards(deck());render();};}
      if(curEl.children[index]!==row)curEl.insertBefore(row,curEl.children[index]??null);
    });
    for(const [key,row] of handRows)if(!handKeys.has(key)){disposeCardEffects(row);row.remove();handRows.delete(key);}
    curEl.querySelectorAll('.deck-slot').forEach(e=>e.remove());
    for(let k=deck().length;k<DECK_SIZE;k++){const slot=document.createElement('div');slot.className='deck-slot deck-entry';slot.textContent='+';curEl.append(slot);}
    }
    // The collection remains mounted, so + never loses its painted face on press.
    let poolIndex=0;
    for(const id of sortedPool){
      const c=inst(id,'pool_'+id);
      if(motion[id])c.animated=true;
      let tile=poolRows.get(id);
      if(!tile){
        tile=document.createElement('div');tile.className='deck-pool-tile';tile.dataset.deckCard=id;
        const face=document.createElement('div');face.className='deck-pool-face';
        const card=cardEl(c,{size:'mkt',fullArt:true,artSource:deckDisplayArt[id],lazyArt:true});prepareDeckCard(card,id);
        card.tabIndex=0;card.setAttribute('role','button');card.setAttribute('aria-label',`${cardName(c)} · ${loungeText('拡大表示','Enlarge card','카드 확대')}`);
        bindZoom(card,c);card.onclick=()=>zoomCard(c);card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();zoomCard(c);}};
        const cnt=document.createElement('div');cnt.className='deck-owned';cnt.title=loungeText('追加できる枚数 / 所持枚数','Available to add / Owned','추가 가능 수 / 보유 수');
        const add=document.createElement('button');add.className='deck-card-action card-action deck-action';add.dataset.action='add';add.innerHTML=controlIcon(false,true);add.setAttribute('aria-label',`${cardName(c)} · ${loungeText('追加・入れ替え','Add or replace','추가 또는 교체')}`);
        add.onclick=()=>{if(!canAdd(id))return;if(deck().length<DECK_SIZE){undo=[...deck()];deck().push(id);sortCards(deck());pending=null;}else pending=pending===id?null:id;render();};
        face.append(card,add,cnt);tile.append(face);poolRows.set(id,tile);
      }
      const available=isLocalDevAccount()?DECK_MAX_COPIES:Math.min(DECK_MAX_COPIES,starterCards[id]??0);
      const count=tile.querySelector<HTMLElement>('.deck-owned')!;const remaining=Math.max(0,available-countOf(id));count.textContent=`${remaining}/${available}`;count.classList.toggle('has',available>0);count.setAttribute('aria-label',loungeText(`追加できる枚数 ${remaining}枚 / 所持 ${available}枚`,`Available to add: ${remaining} / Owned: ${available}`,`추가 가능 ${remaining}장 / 보유 ${available}장`));tile.classList.toggle('is-unowned',available===0);
      const add=tile.querySelector<HTMLButtonElement>('.deck-card-action')!;add.disabled=!canAdd(id);add.setAttribute('aria-pressed',String(pending===id));
      tile.querySelector('.card')!.classList.toggle('is-candidate',pending===id);
      if(poolEl.children[poolIndex]!==tile)poolEl.insertBefore(tile,poolEl.children[poolIndex]??null);poolIndex++;
    }
    // ---- 마켓 알림이 픽커 ----
    watchCountEl.textContent = `${watch().length}/${WATCH_MAX}`;
    const watchVersion=++watchRevision,watchNodes:Node[]=[];
    let watchIdx = 0;
    const ql = watchQ.toLowerCase();
    const picked = WATCHABLE.filter((id) => watch().includes(id));
    const rest = WATCHABLE.filter((id) => !watch().includes(id) && (!ql || cardName({ uid: "", ...DB[id] }).toLowerCase().includes(ql) || DB[id].name.toLowerCase().includes(ql)));
    const candidates=[...picked,...rest];const pages=Math.max(1,Math.ceil(candidates.length/24));watchPage=Math.min(watchPage,pages-1);
    q('watchPage').textContent=`${watchPage+1} / ${pages}`;
    (q('watchPrev') as HTMLButtonElement).disabled=watchPage===0;(q('watchNext') as HTMLButtonElement).disabled=watchPage===pages-1;
    for (const id of watching?candidates.slice(watchPage*24,(watchPage+1)*24):[]) {
      const on = watch().includes(id);
      const c = inst(id, "w_" + id);
      const el = cardEl(c, { size: "mkt", fullArt: true, artSource:deckDisplayArt[id], playable: true, dim: !on && watch().length >= WATCH_MAX, lazyArt: watchIdx++ });
      prepareDeckCard(el,id);
      if (on) {
        el.classList.add("is-watch-pick");
        const bell = document.createElement("div");
        bell.className = "watch-bell";
        bell.innerHTML = homeIcon("bell");
        el.appendChild(bell);
      }
      el.onclick = () => {
        const w = watch();
        const i = w.indexOf(id);
        if (i >= 0) w.splice(i, 1);
        else if (w.length < WATCH_MAX) w.push(id);
        render();
      };
      bindZoom(el, c);
      watchNodes.push(el);
    }
    if(watching)void revealCards(watchEl,watchNodes,()=>watchVersion===watchRevision);else {cancelRevealCards(watchEl);watchEl.replaceChildren();}
    if(activeTab==='appearance')renderDeckAppearance(q('deckAppearanceSection'),{
      group:cosmeticGroup,deck:store.list[cur],name:store.list[cur].name||t('deck.slot').replace('{n}',String(cur+1)),owned,error:cosmeticError,
      onPick:(kind,id)=>{if(saving||(!owned?.has(id)&&!(kind==='sleeve'&&isFreeSleeve(id))))return;store.list[cur][kind]=id;render();msgEl.textContent=loungeText('外観を変更しました。「保存」で確定します。','Appearance changed. Save to keep your changes.','외형을 변경했습니다. 저장해 주세요.');},
      onShop:()=>app.shop(),onRetry:()=>{void loadOwned();},
    });
    saveBtn.disabled = saving || store.list.some(d => d.cards.length !== DECK_SIZE);
    saveBtn.classList.toggle('dirty',JSON.stringify(store)!==saved);
    saveBtn.classList.toggle('ready',!saveBtn.disabled&&JSON.stringify(store)!==saved);
    saveBtn.setAttribute('aria-busy',String(saving));
  };

  searchEl.oninput = () => { watchQ = searchEl.value.trim(); watchPage=0;render(); };
  q('deckUndo').onclick=()=>{if(saving||dead)return;if(pending)pending=null;else if(undo){store.list[cur].cards=[...undo];undo=null;}render();};
  q('watchPrev').onclick=()=>{watchPage--;render();};q('watchNext').onclick=()=>{watchPage++;render();};
  useBtn.onclick = () => { void doSave(cur); };

  const doSave = async (selected = store.sel): Promise<void> => {
    if (saving || store.list.some(d => d.cards.length !== DECK_SIZE)||options.tutorial&&!isOnboardingDeck(deck())) return;
    pending = null;saving = true; render();
    msgEl.textContent = "…";
    try {
      const r = await api.saveDecks({ ...store, sel: selected },!!options.tutorial);
      if (dead) return;
      Object.assign(store, r.decks);sortCards(store.list[cur].cards);
      saved = JSON.stringify(store);
      if (app.user) { app.user.decks = r.decks; app.user.deck = r.deck; const active=r.decks.list[r.decks.sel];app.user.sleeve=active.sleeve;app.user.furniture=active.furniture;app.user.effect=active.effect;app.user.frame=active.frame; }
      msgEl.textContent = t("deck.saved");
      if(options.tutorial){deckSaved=true;try{sessionStorage.removeItem(draftKey);}catch{}}
    } catch (e) {
      msgEl.textContent = (e as {status?:number}).status===409
        ? loungeText('保存が競合しました。編集内容はこの画面に残っています。最新のデッキを確認してから保存してください。','Save conflict. Your edits are still here. Check the latest deck before saving.','저장 충돌이 발생했습니다. 수정 내용은 유지됩니다. 최신 덱을 확인한 후 저장하세요.')
        : (e as Error).message || t("api.fail");
    }
    saving = false;
    if (!dead) render();
  };
  saveBtn.onclick = () => { void doSave(); };
  q("libraryBack").onclick = options.singleReturn ?? (() => app.deck());
  const handSize=new ResizeObserver(entries=>{
    const width=entries[0].contentRect.width;
    if(!width)return;
    const gap=parseFloat(getComputedStyle(curEl).columnGap)||0;
    const slots=DECK_SIZE+1;
    // Leave room for the rotated outside edges of the first and last cards.
    wrap.style.setProperty('--nine-card-width',(Math.max(0,width-gap*(slots-1)-10)/slots)+'px');
  });
  handSize.observe(curEl);
  const dirty = () => JSON.stringify(store) !== saved;
  const beforeUnload = (e: BeforeUnloadEvent) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } };
  window.addEventListener("beforeunload", beforeUnload);
  const off = onLangChange(() => app.deck(options));

  const loadOwned=async()=>{
    cosmeticError=false;
    try {const profile=isLocalDevAccount()?loadLocalGuestProfile():await api.profile();if(dead)return;owned=new Set([...FREE_SLEEVE_IDS,...(profile.sleeves??[]),...('furnitures' in profile?profile.furnitures??[]:[]),...('effects' in profile?profile.effects??[]:[]),...('frames' in profile?profile.frames??[]:[])]);}
    catch {if(dead)return;cosmeticError=true;}
    render();
  };
  cancelDrag=installDeckDrag({pool:poolEl,hand:curEl,removeArea:q('deckCandidates'),
    canRemove:(id,index)=>!options.tutorial&&!saving&&activeTab==='edit'&&index>=0&&deck()[index]===id,
    remove:(_id,index)=>{undo=[...deck()];deck().splice(index,1);pending=null;render();},editor:q('deckEditSection'),signal:lifecycle.signal,canAdd,full:()=>deck().length>=DECK_SIZE,
    notice:message=>{msgEl.textContent=message;},drop:(id,index)=>{if(!canAdd(id))return;undo=[...deck()];if(deck().length<DECK_SIZE)deck().push(id);else if(index!==null)deck()[index]=id;else{pending=id;render();return;}sortCards(deck());pending=null;render();}});
  const syncVisibility=()=>wrap.classList.toggle('idle-paused',document.hidden);
  document.addEventListener('visibilitychange',syncVisibility,{signal:lifecycle.signal});syncVisibility();
  render();void loadOwned();
  if(options.tutorial){
    guide=new TutorialSpotlight(wrap,[
      {selector:'#deckCur',title:c('初期デッキを作ろう','Build a starting deck','시작 덱을 만들자'),body:c('初期デッキは、デュエルに持っていく最初のカードだよ。自由に選ぶ8枚と、固定のアチューン1枚で合計9枚。この実習では、使用中の枠をカル6枚・宝箱2枚から編集するよ。保存するまでは元のデッキは変わらないよ。','Your starting deck is the cards you bring into a duel: eight chosen cards plus one fixed Attune. For this exercise, edit the active slot from six Culls and two Chests. Your saved deck stays unchanged until you confirm.','시작 덱은 듀얼에 가져가는 첫 카드야. 자유롭게 고르는 8장과 고정 어튠 1장으로 총 9장이지. 이번 실습에서는 사용 중인 슬롯을 컬 6장·보물상자 2장부터 편집해. 확정 전까지 저장된 덱은 바뀌지 않아.')},
      {selector:'#deckCandidates',title:c('スターターと共有プール','Starters and the shared pool','스타터와 공유 풀'),body:c('スターターは、きみが所持して初期デッキに入れるカード。下の候補から選べるよ。\n共有プールは別のカード群で、対戦中にマーケットからマナで買うんだ。初期デッキには入れられず、対戦が終わっても所持カードにはならないよ。','Starters are cards you own and choose for your starting deck from the candidates below.\nThe shared pool is a separate set of cards you buy with mana from markets during a duel. They cannot go in your starting deck and do not become owned cards after the duel.','스타터는 네가 보유하고 시작 덱에 넣는 카드야. 아래 후보에서 고를 수 있어.\n공유 풀은 별도의 카드들이고, 듀얼 중 마켓에서 마나로 구매해. 시작 덱에는 넣을 수 없고, 듀얼이 끝나도 보유 카드가 되지는 않아.')},
      {selector:'#deckCur .is-fixed',title:c('アチューンは固定の1枚','Attune is fixed','어튠은 고정 1장'),body:c('左端のアチューンは外せないよ。残り8枚を、所持しているスターターから選ぶんだ。対戦中にマーケットで買うカードとは別だよ。','The leftmost Attune cannot be removed. Choose the other eight from your owned starters. These are separate from cards bought in a duel’s market.','맨 왼쪽 어튠은 뺄 수 없어. 나머지 8장은 보유한 스타터에서 골라. 듀얼 중 마켓에서 사는 카드와는 달라.')},
      {selector:'#deckCur [data-card="STARTER_TRASH"] .deck-hand-action',action:'click',waitFor:()=>deck().length===7,title:c('カルを1枚外そう','Remove one Cull','컬 1장을 빼 보자'),body:c('カルの下の「−」を押して、1枚外してみよう。デッキから外しても、所持カードはなくならないよ。','Press − under one Cull. Removing it from your deck does not remove it from your collection.','컬 아래 −를 눌러 1장을 빼 봐. 덱에서 빼도 보유 카드는 없어지지 않아.')},
      {selector:'#deckPool .deck-pool-tile:not([data-deck-card="STARTER_TRASH"]) .deck-card-action:not(:disabled)',focus:'#deckCandidates',action:'click',waitFor:()=>isOnboardingDeck(deck()),title:c('別のカードを加えよう','Add another card','다른 카드를 넣자'),body:c('候補から、カル以外の所持カードを1枚選んで「＋」を押そう。ガチャやショップで手に入れたスターターも、ここから組み込めるよ。','Choose one owned card other than Cull and press +. Starters obtained from gacha and the shop can be added here.','후보에서 컬 이외의 보유 카드 1장을 골라 +를 눌러. 뽑기나 상점에서 얻은 스타터도 여기서 넣을 수 있어.')},
      {selector:'#save',action:'click',waitFor:()=>deckSaved,title:c('デッキを確定しよう','Confirm your deck','덱을 확정하자'),body:c('9枚そろったね。「デッキを確定」を押して保存しよう。このデッキで次のデュエルを始められるよ。','All nine cards are ready. Press Confirm deck to save and use it in your next duel.','9장이 모였네. 덱 확정을 눌러 저장하자. 다음 듀얼에서 이 덱을 쓸 수 있어.')},
      {title:c('きみだけのスターターデッキが完成！','Your own starter deck is ready!','너만의 스타터 덱 완성!'),body:c('きみだけのスターターデッキが完成したよ！ カードが増えたら、またここで自由に組み替えてみてね。','Your own starter deck is complete! Return here to customize it as your collection grows.','너만의 스타터 덱이 완성됐어! 카드가 늘어나면 여기서 자유롭게 바꿔 봐.')},
    ],{label:c('初期デッキの編成','Starting deck','시작 덱 편성'),startIndex:lessonIndex,onStep:i=>{lessonIndex=i;},previousStep:()=>-1,rewind:()=>{},onComplete:()=>app.onboarding(),onExit:()=>app.home()});
  }
  return {
    beforeLeave: async () => {
      if (saving) return false;
      if(options.tutorial){saveDraft();return true;}
      if (!dirty()) return true;
      return confirmDialog({title: loungeText("未保存の変更", "Unsaved changes", "저장하지 않은 변경"), body: loungeText("変更を破棄して移動しますか？", "Discard your changes and leave?", "변경을 취소하고 이동할까요?"), confirm: loungeText("破棄して移動", "Discard & leave", "취소하고 이동"), cancel: t("common.cancel")});
    },
    destroy: () => { dead=true;closeRename?.();closeAppearance?.();handSize.disconnect();guide?.destroy();lifecycle.abort();disposeCardFrames(wrap);disposeCardEffects(wrap); watchRevision++; cancelRevealCards(watchEl); off(); window.removeEventListener("beforeunload", beforeUnload); wrap.remove(); }
  };
}
