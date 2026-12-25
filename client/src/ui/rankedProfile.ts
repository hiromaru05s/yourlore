import '../styles/rankedProfile.css';
import type {Profile,ProfileMatch} from '../net/api';
import type {RankedProfile} from '../shared/rankedProfile';
import {DB,STARTERS} from '../shared/cards';
import {cardName,esc,getLang} from '../i18n';
import {tierLabel} from './tier';
import {menuRank} from './menuRank';
import {artUrl} from './cardArt';
import {zoomCard} from './cardInspection';
import {avatarHtml} from './social';
import {medalHtml} from './medal';
import {loungeText as L,simulatedResultsNote} from './loungeText';

const card=(id:string)=>Object.hasOwn(DB,id)?DB[id]:Object.hasOwn(STARTERS,id)?STARTERS[id]:undefined;
const name=(id:string)=>esc(cardName({...card(id)!,uid:'public-'+id}));
const deckTitle=()=>L('初期デッキ','Starting deck','시작 덱');
const buysTitle=()=>L('購入率 TOP 5','Top purchases','구매율 TOP 5');
const record=(w:number,l:number,d:number)=>L(`${w}勝 ${l}敗`,`${w}W ${l}L`,`${w}승 ${l}패`)
  +(d?L(` ${d}分`,` ${d}D`,` ${d}무`):'');
const outcome=(g:ProfileMatch)=>({win:L('勝利','Win','승리'),loss:L('敗北','Loss','패배'),draw:L('引分','Draw','무승부')})[g.result];
const when=(at:number)=>new Intl.DateTimeFormat(getLang(),{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(at);

function identity(p:Profile){
  const position=p.rank==null?'':L(`今季 ${p.rank}位`,`Season #${p.rank}`,`시즌 ${p.rank}위`);
  return `<header class="peer-identity${Array.from(p.display).length>9?' peer-long':''}">
    ${avatarHtml(p.avatar,p.display,64)}
    <div class="peer-name"><strong>${esc(p.display)}</strong>${medalHtml(p.badge)}</div>
    ${p.private?'':`<div class="peer-rank">${p.tier?menuRank(p.tier):''}
      <div><span>${p.tier?tierLabel(p.tier):L('未参加','Unranked','미배치')}</span>
      <div>${p.mmr!=null?`<b>${p.mmr}</b> MMR`:''} ${position?`<small>${position}</small>`:''}</div></div></div>`}
  </header>`;
}

function score(data:RankedProfile,recent:ProfileMatch[]){
  const {games,wins,losses,draws}=data;
  const pct=Math.round(100*wins/games)+'%';
  const w=recent.filter(g=>g.result==='win').length,l=recent.filter(g=>g.result==='loss').length,n=recent.length;
  return `<div class="peer-score">
    <div class="peer-total">
      <strong style="--wins:${pct};--decided:${100*(wins+losses)/games}%" aria-label="${L('勝率','Win rate','승률')} ${pct}"><span>${pct}</span></strong>
      <div>${L(`ランク通算 ${games}戦`,`${games} ranked games`,`랭크 통산 ${games}전`)}<b>${record(wins,losses,draws)}</b></div>
    </div>
    ${n?`<div class="peer-recent">
      <div>${L(`直近${n}戦`,`Last ${n}`,`최근 ${n}전`)}<b>${record(w,l,n-w-l)}</b><small>${L('新しい順','Newest first','최신순')}</small></div>
      <div class="peer-streak">${recent.map(g=>`<span class="${g.result}" title="${outcome(g)}" aria-label="${outcome(g)}">${({win:'W',loss:'L',draw:'D'})[g.result]}</span>`).join('')}</div>
    </div>`:''}
  </div>`;
}

// Keep the order and number of copies. A reshuffle alone is not a deck change.
function unmatched(ids:string[],against:string[]){
  const remaining=against.slice();
  return ids.map(id=>{
    const found=remaining.indexOf(id);
    if(found===-1)return true;
    remaining.splice(found,1);
    return false;
  });
}
function differences(ids:string[],other:string[],sign:string){
  const changed=unmatched(ids,other);
  const counts=new Map<string,number>();
  ids.forEach((id,i)=>{if(changed[i])counts.set(id,(counts.get(id)??0)+1);});
  return [...counts].map(([id,count])=>`<button type="button" data-peer-card="${esc(id)}">${sign}${count} ${name(id)}</button>`).join('');
}
type Deck=RankedProfile['recentDecks'][number];
function deckContents(decks:Deck[],i:number){
  const ids=decks[i].cards!,older=decks[i+1]?.cards;
  const extra=older?unmatched(ids,older):[];
  const changes=extra.filter(Boolean).length;
  const summary=!older?'':changes?`<details class="peer-diff">
    <summary>${L(`前の試合から${changes}枚変更`,`${changes} changed since previous game`,`지난 경기 대비 ${changes}장 변경`)}</summary>
    <div>${differences(older,ids,'−')}</div><div>${differences(ids,older,'＋')}</div>
  </details>`:`<small class="peer-same">${L('前の試合と同じ構成','Same deck as previous game','지난 경기와 동일한 덱')}</small>`;
  return `<div class="peer-cards">${ids.map((id,j)=>`<button type="button" data-peer-card="${esc(id)}" class="${extra[j]?'peer-new':''}" title="${name(id)}">
    <img alt="" src="${artUrl.sm(id)}">${extra[j]?`<i aria-label="${L('追加','Added','추가')}">＋</i>`:''}<span>${name(id)}</span>
    </button>`).join('')}</div>${summary}`;
}

function purchases({sampleGames,cards}:RankedProfile['purchases']){
  const rows=cards.filter(c=>card(c.id)).slice(0,5);
  if(!rows.length||!sampleGames)return `<p class="peer-empty">${L('購入記録はまだありません。','No purchases recorded yet.','아직 구매 기록이 없습니다.')}</p>`;
  return `<div class="peer-picks">${rows.map(({id,rate,games})=>{
    const pct=Math.round(rate*100)+'%';
    return `<button type="button" data-peer-card="${esc(id)}">
      <img src="${artUrl.xs(id)}" alt="">
      <span>${name(id)}<i style="width:${pct}"></i></span>
      <small>${games==null?'':L(games+'戦',games+' games',games+'전')}</small><strong>${pct}</strong>
    </button>`;
  }).join('')}</div>
  <p class="peer-caption">${L(`購入記録のある${sampleGames}戦での購入率。同じ試合での複数購入は1回として集計。`,`Share of ${sampleGames} recorded games with at least one purchase of each card.`,`구매 기록이 있는 ${sampleGames}경기 중 해당 카드를 구매한 경기 비율입니다.`)}</p>`;
}

function comparison(p:Profile,me:Profile) {
  const row=(profile:Profile,label:string)=>{
    const r=profile.ranked;
    const wr=r?.games?Math.round(100*r.wins/r.games)+'%':'—';
    return `<tr><th scope="row">${label}</th><td>${profile.mmr??'—'}</td><td>${r?.games??'—'}</td><td>${wr}</td></tr>`;
  };
  const duel=me.h2h?.find(entry=>entry.oppId===p.id);
  return `<table class="peer-table" aria-label="${L('ランク成績の比較','Ranked comparison','랭크 전적 비교')}">
    <thead><tr><th>${L('ランク','Ranked','랭크')}</th><th>MMR</th><th>${L('通算試合','Games','누적 경기')}</th><th>${L('通算勝率','Win rate','승률')}</th></tr></thead>
    <tbody>${row(p,L('相手','Player','상대'))}${row(me,L('自分','You','나'))}</tbody></table>
    ${duel?`<div class="peer-versus">${L('自分から見た直接対決（全体）','Your record against them · all modes','내 상대 전적 (전체)')}
      <b>${record(duel.wins,duel.losses,duel.games-duel.wins-duel.losses)}</b></div>`:''}`;
}

type CompareOptions={button:HTMLButtonElement;viewer:()=>Promise<Profile>;view:{section?:string}};
function wireComparison(host:HTMLElement,p:Profile,{button,viewer}:CompareOptions){
  const normal=host.querySelector<HTMLElement>('.peer-score')!;
  const panel=document.createElement('div');
  panel.className='peer-compared';
  panel.hidden=true;
  panel.setAttribute('aria-live','polite');
  normal.after(panel);
  button.hidden=false;
  const toggle=async()=>{
    const open=panel.hidden;
    button.setAttribute('aria-pressed',String(open));
    button.textContent=open?L('比較を閉じる','Back to stats','비교 닫기'):L('自分と比較','Compare','나와 비교');
    normal.hidden=open;
    panel.hidden=!open;
    const scroller=host.closest('.profile-content');
    if(scroller)scroller.scrollTop=0;
    if(!open||panel.querySelector('table'))return;
    panel.textContent=L('読み込み中…','Loading…','불러오는 중…');
    try{
      const me=await viewer();
      if(panel.isConnected)panel.innerHTML=comparison(p,me);
    }catch{
      panel.innerHTML=`<button type="button" data-retry>${L('取得できませんでした。再試行','Could not compare. Retry','불러오기 실패 · 재시도')}</button>`;
      panel.querySelector('button')!.onclick=()=>{panel.hidden=true;button.focus();void toggle();};
    }
  };
  button.onclick=toggle;
}

export function renderRankedProfile(host:HTMLElement,p:Profile,compare?:CompareOptions):void {
  host.classList.add('ranked-profile');
  host.innerHTML=identity(p);
  const data=p.ranked;
  if(p.private||!data?.games){
    const note=document.createElement('p');
    note.className='peer-empty';
    note.textContent=p.private?L('戦績は非公開です。','This profile’s stats are private.','전적이 비공개입니다.'):
      L('ランクマッチの記録はまだありません。','No ranked games recorded yet.','아직 랭크 경기 기록이 없습니다.');
    host.append(note);
    return;
  }
  // Both feeds are ordered by completion time and match ID on the server.
  const recent=(p.recent??[]).filter(g=>g.mode==='ranked').slice(0,20);
  const decks=(data.recentDecks??[]).slice(0,3).map(d=>d.cards?.length&&d.cards.every(card)?d:{...d,cards:null});
  const initial=decks.findIndex(d=>d.cards);
  const buys=data.purchases??{cards:[],sampleGames:0};
  const tabs=decks.map(({at,cards},i)=>{
    const game=recent[i];
    const latest=i===0?L('最新','Latest','최근'):L(`${i+1}戦前`,`${i+1} games ago`,`${i+1}경기 전`);
    return `<button type="button" data-peer-deck="${i}" ${cards?'':'disabled'}>
      <span>${latest} ${game?`<b class="${game.result}">${outcome(game)}</b>`:''}</span>
      <small>${cards?when(at):L('記録なし','No record','기록 없음')}</small>
    </button>`;
  }).join('');
  host.insertAdjacentHTML('beforeend',`
    ${score(data,recent)}
    ${p.byMode?.ranked?.simulated?`<p class="peer-caption">${simulatedResultsNote()}</p>`:''}
    <div class="peer-switch">
      <button type="button" data-peer-view="deck">${deckTitle()}</button>
      <button type="button" data-peer-view="buys">${buysTitle()}</button>
    </div>
    <div class="peer-panels">
      <section class="peer-deck"><h3>${deckTitle()}</h3>
        ${initial<0?`<p class="peer-empty">${L('直近の試合には初期デッキの記録がありません。','No starting decks recorded in recent games.','최근 경기의 시작 덱 기록이 없습니다.')}</p>`:
          `<div class="peer-games">${tabs}</div><div class="peer-current" aria-live="polite"></div>`}
      </section>
      <section class="peer-buys"><h3>${buysTitle()}</h3>${purchases(buys)}</section>
    </div>`);
  function selectView(view:string){
    host.dataset.view=view;
    for(const b of host.querySelectorAll<HTMLElement>('[data-peer-view]'))b.setAttribute('aria-pressed',String(b.dataset.peerView===view));
  }
  function selectDeck(i:number){
    for(const b of host.querySelectorAll<HTMLElement>('[data-peer-deck]'))b.setAttribute('aria-pressed',String(Number(b.dataset.peerDeck)===i));
    host.querySelector('.peer-current')!.innerHTML=deckContents(decks,i);
  }
  if(compare&&!p.self)wireComparison(host,p,compare);
  host.addEventListener('toggle',event=>{
    const detail=event.target as HTMLDetailsElement;
    if(detail.open&&detail.matches('.peer-diff'))detail.scrollIntoView({block:'nearest'});
  },true);
  if(initial>=0)selectDeck(initial);
  selectView(compare?.view.section??(initial<0&&buys.cards.length?'buys':'deck'));
  host.onclick=e=>{
    const b=(e.target as Element).closest('button');
    if(!b)return;
    const {peerDeck,peerView,peerCard}=b.dataset;
    if(peerDeck!=null)selectDeck(Number(peerDeck));
    if(peerView){
      if(compare)compare.view.section=peerView;
      selectView(peerView);
    }
    if(peerCard){
      const def=card(peerCard);
      if(def){b.focus({preventScroll:true});zoomCard({...def,uid:'public-'+peerCard});}
    }
  };
}
