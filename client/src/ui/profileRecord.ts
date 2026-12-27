import '../styles/profileRecord.css';
import '../styles/profileRecordCrystal.css';
import {api,type Profile,type ProfileMatch} from '../net/api';
import {cardName,esc,getLang} from '../i18n';
import {DB,STARTERS} from '../shared/cards';
import {artUrl} from './cardArt';
import {zoomCard} from './cardInspection';
import {characterAppearance} from './characterAppearance';
import {retryMessage} from './designSystem';
import {loungeText as L, simulatedResultsNote} from './loungeText';
import {icon} from '../../expedition/client/icons.mjs';
import {menuRank} from './menuRank';
import {tierLabel} from './tier';

const signed=(n:number)=>n>0?'+'+n:String(n);
const place=(n:number|null|undefined)=>n==null?'—':L(n+'位','#'+n,n+'위');
const rate=(wins:number,total:number)=>total?Math.round(wins*100/total)+'%':'—';
const score=(w:number,l:number,d:number)=>L(`${w}勝 ${l}敗`,`${w}W ${l}L`,`${w}승 ${l}패`)
  +(d?L(` ${d}分`,` ${d}D`,` ${d}무`):'');
const outcome=(g:ProfileMatch)=>({
  win:L('勝利','Win','승리'),loss:L('敗北','Loss','패배'),draw:L('引分','Draw','무승부')
})[g.result];
const date=(g:ProfileMatch,full=false)=>new Date(g.endedAt??g.at).toLocaleString(getLang(),full?
  {dateStyle:'medium',timeStyle:'short'}:{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
const definition=(id:string)=>Object.hasOwn(DB,id)?DB[id]:Object.hasOwn(STARTERS,id)?STARTERS[id]:undefined;
const cardsLabel=()=>L('購入カード','Purchases','구매 카드');

// Only draw a continuous chain of settled games in this season. Do not
// interpolate over a missing settlement or across a monthly rating reset.
function trend(p:Profile,ranked:ProfileMatch[],count:number){
  const points:number[]=[];
  for(const {rating} of ranked.slice(0,count)){
    if(!rating||rating.season!==p.season||rating.after!==(points.at(-1)??p.mmr))break;
    if(!points.length)points.push(rating.after);
    points.push(rating.before);
  }
  if(!points.length)return `<div class="pr-between"><b>${L('今季のMMR推移','Season MMR','이번 시즌 MMR')}</b></div>
    <small>${L('今季の確定した戦績があると表示されます。','Appears after a rated game this season.','이번 시즌 랭크 결과 확정 후 표시됩니다.')}</small>`;
  points.reverse();
  const n=points.length-1,min=Math.min(...points),span=Math.max(50,Math.max(...points)-min);
  const xy=points.map((v,i)=>[8+324*i/n,86-74*(v-min)/span]);
  const line=xy.map(pt=>pt.join(',')).join(' ');
  return `<div class="pr-between"><small>${L(`今季 直近${n}戦`,`Season · last ${n}`,`이번 시즌 최근 ${n}전`)}</small><b>${signed(points[n]-points[0])} MMR</b></div>
    <svg class="pr-graph" viewBox="0 0 340 100" preserveAspectRatio="none" role="img" aria-label="MMR ${points[0]} → ${points[n]}">
      <defs><linearGradient id="pr-fill" x2="0" y2="1"><stop stop-color="#68ebff" stop-opacity=".55"/><stop offset="1" stop-color="#43caff" stop-opacity="0"/></linearGradient></defs>
      ${[14,50,86].map(y=>`<path d="M8 ${y} H332" stroke="#ffffff45" stroke-dasharray="3 4"/>`).join('')}
      <polygon points="8,100 ${line} 332,100" fill="url(#pr-fill)"/>
      <polyline points="${line}" stroke="#79e4ff" stroke-width="2.7" stroke-linejoin="round" fill="none"/>
      ${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===n?5:2.5}" fill="white"><title>${points[i]} MMR</title></circle>`).join('')}
    </svg>
    <div class="pr-between"><small>${points[0]}</small>${p.peak_mmr!=null?`<small>${L('最高','Peak','최고')} ${p.peak_mmr}</small>`: ''}<small>${points[n]}</small></div>`;
}

function seasons(fold:HTMLDetailsElement){
  const box=fold.querySelector<HTMLElement>('[aria-live]')!;
  const load=async()=>{
    box.textContent=L('読み込み中…','Loading…','불러오는 중…');
    try{
      const rows=await api.rankHistory();
      if(!fold.isConnected)return;
      box.innerHTML=rows.map(r=>`<div class="pr-old">
        <div class="pr-between"><b>${esc(r.season)}</b><strong>${place(r.rank)}</strong></div>
        <div class="pr-between"><span>${menuRank(r.tier,true)} ${tierLabel(r.tier)}</span><b>${r.mmr} MMR</b></div>
        <div class="pr-between"><small>${score(r.wins,r.losses,0)}</small><small>${L('最高','Peak','최고')} ${r.peak_mmr}</small></div></div>`).join('')
        ||L('過去のシーズン記録はありません。','No past seasons.','지난 시즌 기록이 없습니다.');
    }catch{
      if(fold.isConnected)retryMessage(box,L('取得できませんでした。','Could not load seasons.','기록을 불러오지 못했습니다.'),()=>void load());
    }
  };
  fold.ontoggle=()=>{if(fold.open){fold.ontoggle=null;void load();}};
}

function tile(id:string,caption:string){
  const def=definition(id);
  if(!def)return '';
  const name=esc(cardName({...def,uid:'profile-'+id}));
  return `<button type="button" class="lds-button" data-record-card="${esc(id)}" title="${name}" aria-label="${name} ${caption}">
    <img src="${artUrl.sm(id)}" alt="" loading="lazy"><span>${name}</span><b>${caption}</b></button>`;
}

function breakdown(g:ProfileMatch,purchase?:string){
  const r=g.rating;
  const deck=g.deck?.length?`<h4>${L('初期デッキ','Starting deck','시작 덱')}</h4>
    <div class="pr-tiles pr-deck">${g.deck.map(id=>tile(id,'')).join('')}</div>`:'';
  // Put the matching purchase in view, without changing the stored order.
  const items=purchase?g.purchases?.slice().sort((a,b)=>Number(b.id===purchase)-Number(a.id===purchase)):g.purchases;
  const bought=`<h4>${cardsLabel()}</h4><div class="pr-tiles">${items==null?L('記録なし','Not recorded','기록 없음'):
    items.map(c=>tile(c.id,'×'+c.count)).join('')||L('購入なし','No purchases','구매 없음')}</div>`;
  return `<div class="pr-detail">
    <div class="pr-between"><span>${date(g,true)} · ${esc(g.opp)} ${g.turns==null?'':L(g.turns+'ターン',g.turns+' turns',g.turns+'턴')}</span>${r?`<b>${r.before} → ${r.after} MMR</b>`:''}</div>
    ${purchase?bought+deck:deck+bought}
  </div>`;
}

function match(g:ProfileMatch,i:number){
  const cards=g.purchases?.filter(c=>definition(c.id))??[];
  const delta=g.rating?signed(g.rating.after-g.rating.before):'—';
  return `<details class="pr-game ${g.result}" data-match-mode="${g.mode==='ranked'?'ranked':'online'}" data-row="${i}">
    <summary>
      <span class="pr-verdict">${outcome(g)}</span>
      <span class="pr-who"><b>${esc(g.opp)}</b><small>${g.mode==='ranked'?L('ランク','Ranked','랭크'):L('ノーマル','Normal','일반')} · ${date(g)}</small></span>
      <span class="pr-buys">${cards.slice(0,4).map(c=>`<img loading="lazy" alt="${esc(cardName({...definition(c.id)!,uid:c.id}))}" src="${artUrl.xs(c.id)}">`).join('')}${cards.length>4?`<b>+${cards.length-4}</b>`:''}</span>
      <span class="pr-turns">${g.turns??'—'}<small>TURN</small></span>
      <span class="pr-change">${delta}${g.mode==='ranked'?'<small>MMR</small>':''}</span>
    </summary>
  </details>`;
}

type Mode='all'|'ranked'|'online';
function cardTable(group:import('../shared/rankedProfile').RankedCardStats,starter:boolean){
  const title=starter?L('スターター','Starters','스타터'):cardsLabel();
  const frequency=starter?L('採用率','Use','채용률'):L('購入率','Buy','구매율');
  return `<section class="pr-leaders" data-group="${starter?'starter':'purchase'}">
    <header><b>${L(group.samples+'戦を集計',group.samples+' games',group.samples+'경기 기준')}</b><span>${frequency}</span><span>${L('勝率','Win %','승률')}</span></header>
    ${group.cards.map(({id,games,wins})=>{
      const def=definition(id);
      if(!def)return '';
      const name=esc(cardName({...def,uid:'profile-'+id}));
      const pct=rate(games,group.samples);
      const find=esc(L('このカードの試合を見る','View matches with this card','이 카드의 경기 보기'));
      return `<div class="pr-leader">
        <button class="lds-button" type="button" data-record-card="${esc(id)}" title="${name}" aria-label="${name}"><img src="${artUrl.xs(id)}" alt=""></button>
        <button class="lds-button" type="button" data-find="${esc(id)}" title="${find}" aria-label="${title} · ${name} · ${pct} · ${rate(wins,games)} · ${find}">
          <span><b>${name}</b><small>${L(games+'戦',games+' games',games+'전')}</small></span>
          <span>${pct}<i style="width:${pct}"></i></span><strong>${rate(wins,games)}</strong>${icon('chev')}
        </button></div>`;
    }).join('')||`<small>${L('記録なし','No records','기록 없음')}</small>`}
  </section>`;
}

function summary(games:ProfileMatch[],w:number,l:number,d:number,filtered:boolean){
  const n=games.length,wins=games.filter(g=>g.result==='win').length,losses=games.filter(g=>g.result==='loss').length;
  const streak=games.findIndex(g=>g.result!=='win'),run=streak<0?n:streak;
  const total=w+l+d;
  return `<div class="pr-ring" style="--rate:${rate(wins,n)};--loss:${rate(wins+losses,n)}"><div>${rate(wins,n)}</div></div>
    <div><small>${filtered?L(`絞り込み · 表示中の${n}戦`,`${n} matches shown`,`현재 표시된 ${n}경기`):L(`直近${n}戦`,`Last ${n}`,`최근 ${n}전`)}
      ${run>1&&!filtered?L(` · ${run}連勝`,` · ${run} straight`,` · ${run}연승`):''}</small>
      <b>${score(wins,losses,n-wins-losses)}</b></div>
    ${filtered?'':`<div><small>${L(`通算 ${total}戦`,`All ${total} games`,`통산 ${total}전`)}</small>
      <b>${score(w,l,d)} <strong>${rate(w,total)}</strong></b></div>`}`;
}

interface View {
  games:ProfileMatch[];
  more:boolean;
  scroll:number;
  open:number[];
}
export interface RecordSession {
  mode?:Mode;
  views?:Partial<Record<Mode,View>>;
  filter?:Record<string,string>;
  filtered?:View;
  previous?:Mode;
  starters?:boolean;
  expanded?:boolean;
  curve?:boolean;
  seasons?:boolean;
  wide?:boolean;
  sideScroll?:number;
}

/** The first 40 games per mode are already available. In a merged timeline
 * only the first 40 are guaranteed contiguous, so page from that boundary. */
export function renderProfileRecord(root:HTMLElement,p:Profile,state:RecordSession){
  const recent=(p.recent??[]).filter(g=>g.mode==='ranked'||g.mode==='online');
  const ranked=recent.filter(g=>g.mode==='ranked');
  const avatar=characterAppearance(p.avatar),panel=root.parentElement!;
  const modes={all:L('全体','All','전체'),ranked:L('ランクマッチ','Ranked','랭크'),online:L('ノーマル','Normal','일반')};
  let wide=panel.clientWidth>760;
  const views=state.views??={};
  let mode=state.mode??'all';
  let active:View;
  const searchLabel=L('絞り込み','Filter','필터');
  const clearLabel=L('解除','Clear','해제');
  const opponentLabel=L('対戦相手の名前','Opponent name','상대 이름');
  const starterLabel=L('スターター','Starters','스타터');
  const backLabel=L('先頭へ','Back to top','맨 위로');
  root.innerHTML=`<aside>
    <div class="pr-blue">
      <img class="pr-seeker" alt="" src="${avatar.daylightPoster??avatar.home}">
      ${p.tier?menuRank(p.tier):''}
      <div class="pr-tier"><small>SEASON　${esc(p.season?.replace('-',' / ')??'—')}</small>
        <b>${p.tier?tierLabel(p.tier):L('未参加','Unranked','미배치')}　<span><strong>${p.mmr??'—'}</strong> MMR</span></b>
        <small>${L('シーズン順位','Season rank','시즌 순위')}　${place(p.rank)}</small>
      </div>
    </div>
    <details class="pr-fold pr-curve"><summary>${L('MMR推移','MMR trend','MMR 추이')}</summary>
      <div class="pr-trend">${trend(p,ranked,20)}</div></details>
    ${p.id==='local-guest-user'?'':`<details class="pr-fold pr-seasons">
      <summary>${L('過去の順位','Past ranks','지난 시즌 순위')}</summary><div aria-live="polite"></div>
    </details>`}
    ${p.analysis?`<details class="pr-fold pr-analysis" ${(state.wide===wide?state.expanded??wide:wide)?'open':''}>
      <summary><span>${L('ランクマッチ','Ranked','랭크')} · </span>${L('カード別成績','Card stats','카드별 전적')}</summary>
      <div class="pr-stats" data-label="${L('ランクマッチ','Ranked','랭크')}"><div class="pr-switch">
        <button class="lds-button" data-kind="purchase">${cardsLabel()}</button>
        <button class="lds-button" data-kind="starter">${starterLabel}</button>
      </div>
      ${cardTable(p.analysis.purchases,false)}${cardTable(p.analysis.starters,true)}
      <small>${L('カード名で試合を絞り込み、画像でカードを拡大。','Select a name to filter matches or the art to inspect a card.','이름으로 경기를 필터하고 이미지를 눌러 카드를 확인하세요.')}</small>
      <small>${L('記録のある試合が対象です。同じカードは1戦につき1回、固定枠は除きます。','Recorded games only. Each card counts once per game. Fixed slot excluded.','기록된 경기만 집계합니다. 같은 카드는 경기당 한 번, 고정 카드는 제외합니다.')}</small></div>
    </details>`:''}
  </aside>
  <section class="pr-log">
    <div class="pr-pinned">
      <div class="pr-modes">${Object.entries(modes).map(([key,label])=>`<button type="button" class="lds-button" data-mode="${key}">${label}</button>`).join('')}
        <button type="button" class="lds-button" data-search aria-label="${searchLabel}" title="${searchLabel}" aria-expanded="false">${icon('search')}<span>${searchLabel}</span></button>
        <button type="button" class="lds-button pr-up" hidden aria-label="${backLabel}" title="${backLabel}">${icon('arrow')}</button>
      </div>
      <form class="pr-search" hidden>
        <input type="search" maxlength="64" aria-label="${opponentLabel}" placeholder="${opponentLabel}">
        <select aria-label="${L('勝敗','Outcome','승패')}"><option value="">${L('勝敗すべて','Any result','전체 결과')}</option>
          <option value="win">${L('勝利','Wins','승리')}</option><option value="loss">${L('敗北','Losses','패배')}</option><option value="draw">${L('引分','Draws','무승부')}</option>
        </select>
        <button class="lds-button" type="submit">${L('検索','Search','검색')}</button>
      </form>
      <div class="pr-applied" hidden><span></span><button class="lds-button" data-clear>${clearLabel} ${icon('close')}</button></div>
      <div class="pr-form" aria-live="polite"></div>
    </div>
    <div class="pr-feed"></div>
  </section>
  `;
  const el=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const side=el('aside'),log=el('.pr-log'),feed=el('.pr-feed'),form=el('.pr-form'),up=el<HTMLButtonElement>('.pr-up');
  const history=el<HTMLDetailsElement>('.pr-seasons'),curve=el<HTMLDetailsElement>('.pr-curve'),analysis=el<HTMLDetailsElement>('.pr-analysis');
  const search=el<HTMLFormElement>('.pr-search'),input=el<HTMLInputElement>('input'),result=el<HTMLSelectElement>('select');
  const applied=el('.pr-applied'),trigger=el<HTMLButtonElement>('[data-search]');
  const identity=panel.querySelector('.record-id');
  if(identity)side.prepend(identity);
  if(history){seasons(history);history.open=!!state.seasons;}
  curve.open=!!state.curve;
  for(const fold of side.querySelectorAll('details.pr-fold')){
    fold.addEventListener('toggle',()=>{
      if(!fold.hasAttribute('open'))return;
      for(const other of side.querySelectorAll('details.pr-fold[open]')){
        if(other!==fold&&(panel.clientWidth<=760||other!==analysis&&fold!==analysis))other.removeAttribute('open');
      }
    });
  }
  const resize=new ResizeObserver(()=>{
    if(!root.isConnected||wide===(panel.clientWidth>760))return;
    wide=panel.clientWidth>760;
    if(analysis)analysis.open=wide;
  });
  resize.observe(panel);
  const showGroup=(starter:boolean)=>{
    state.starters=starter;
    for(const b of root.querySelectorAll<HTMLElement>('[data-kind]'))b.setAttribute('aria-pressed',String((b.dataset.kind==='starter')===starter));
    for(const table of root.querySelectorAll<HTMLElement>('[data-group]'))table.hidden=(table.dataset.group==='starter')!==starter;
  };
  showGroup(!!state.starters);
  side.scrollTop=state.sideScroll??0;
  function remember(){
    if(!active)return;
    active.scroll=panel.scrollTop;
    active.open=Array.from(feed.querySelectorAll<HTMLElement>('[data-row][open]'),row=>Number(row.dataset.row));
  }
  function searchOpen(open:boolean){
    search.hidden=!open;
    trigger.setAttribute('aria-expanded',String(open));
    if(open){input.focus({preventScroll:true});}
  }
  const offset=()=>log.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop;
  const scrollToLog=()=>{panel.scrollTop=Math.max(0,offset());};
  const updateScroll=()=>{
    log.classList.toggle('scrolled',panel.scrollTop>offset()+3);
    up.hidden=panel.scrollTop<Math.min(240,panel.clientHeight*.6);
  };
  function select(nextMode:Mode,restore=false){
    mode=state.mode=nextMode;
    const filters=state.filter,filtered=!!filters;
    const source=recent.filter(g=>mode==='all'||g.mode===mode);
    const r=p.ranked?{w:p.ranked.wins,l:p.ranked.losses,draws:p.ranked.draws}:p.byMode?.ranked;
    const groups=mode==='all'?[r,p.byMode?.online]:[mode==='ranked'?r:p.byMode?.online];
    const sum=(key:'w'|'l'|'draws')=>groups.reduce((n,g)=>n+(g?.[key]??0),0);
    const w=sum('w'),l=sum('l'),d=sum('draws'),total=w+l+d;
    const simulated=(mode!=='online'&&p.byMode?.ranked?.simulated)||(mode!=='ranked'&&p.byMode?.online?.simulated);
    const view=active=filtered?(state.filtered??={games:[],more:true,scroll:0,open:[]}):
      (views[mode]??={games:source.slice(0,20),more:total>20,scroll:0,open:[]});
    const games=view.games;
    panel.onscroll=null;
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    searchOpen(false);
    applied.hidden=!filtered;
    log.classList.toggle('pr-filtered',filtered);
    const rival=filters?.opponentId?p.h2h?.find(r=>r.oppId===filters.opponentId):undefined;
    input.value=rival?.oppName??filters?.opponent??'';
    result.value=filters?.result??'';
    const card=filters?.purchase||filters?.starter;
    const def=card&&definition(card);
    root.querySelectorAll<HTMLElement>('[data-find]').forEach(b=>{
      const group=b.closest<HTMLElement>('[data-group]')!.dataset.group!;
      b.setAttribute('aria-pressed',String(filters?.[group]===b.dataset.find));
    });
    el('.pr-applied span').textContent=[def?(filters?.purchase?cardsLabel():starterLabel)+' · '+cardName({...def,uid:'selected'}):'',input.value,result.value?result.selectedOptions[0].text:''].filter(Boolean).join(' · ');
    feed.innerHTML=`${simulated?`<small>${simulatedResultsNote()}</small>`:''}
      <div class="pr-recent"></div>
      <div class="pr-rows"></div>
      <div class="pr-feedback" role="status"></div>
      <button type="button" class="lds-button pr-more"></button>
      <small class="pr-note">${mode==='online'?L('フレンド戦を含みます。','Includes friend matches. ','친선전 포함. '):''}${L('勝率の分母には引き分けも含みます。','Win rate includes draws in the total.','무승부를 포함해 승률을 계산합니다.')}</small>`;
    const more=el<HTMLButtonElement>('.pr-more'),rows=el('.pr-rows'),status=el('.pr-feedback');
    let failed=false;
    function append(start:number){
      if(!start&&games.length){
        const latest=L('新しい順','Newest first','최신순');
        el('.pr-recent').innerHTML=`<div class="pr-ribbon" aria-label="${L('新しい順','Newest first','최신순')}">${games.slice(0,20).map((g,i)=>{
          const title=esc(`${date(g)} · ${g.opp} · ${outcome(g)}`);
          return `<button type="button" class="lds-button ${g.result}" data-game="${i}" title="${title}" aria-label="${title}">${({win:'W',loss:'L',draw:'D'})[g.result]}</button>`;
        }).join('')}</div>
        <div class="pr-label"><b>${L('対戦履歴','Match history','대전 기록')}<small>${latest}</small></b><small>${L('ターン','Turns','턴')}</small><small>${cardsLabel()}</small><small>MMR</small></div>`;
      }
      rows.insertAdjacentHTML('beforeend',games.slice(start).map((g,i)=>match(g,start+i)).join(''));
      form.hidden=!games.length;
      el('.pr-note').hidden=!games.length;
      form.innerHTML=games.length?summary(games,w,l,d,filtered):'';
      if(!filtered&&games.length>20){
        form.querySelector('div:nth-child(2)')!.insertAdjacentHTML('beforeend',
          `<button class="lds-button" type="button" data-latest>${L('直近20戦に戻す','Reset to last 20','최근 20경기로 초기화')}</button>`);
      }
      status.textContent=games.length?(view.more?'':L(`全${games.length}戦を表示しました`,`All ${games.length} matches shown`,`전체 ${games.length}경기 표시 완료`)):
        view.more?'':filtered?L('該当する試合がありません。','No matches found.','일치하는 경기가 없습니다.'):
        L('まだ対戦記録がありません。','No matches yet.','아직 대전 기록이 없습니다.');
      more.hidden=!view.more;
      more.disabled=false;
      const n=Math.min(20,total-games.length);
      more.textContent=filtered?L('さらに表示','Show more','더 보기'):L(`さらに${n}戦を表示`,`Show ${n} more games`,`${n}경기 더 보기`);
    }
    async function loadMore(){
      if(more.disabled||!view.more)return;
      more.disabled=true;
      more.textContent=L('読み込み中…','Loading…','불러오는 중…');
      const start=games.length;
      try{
        const cached=!filters&&start<40;
        const page=cached?{recent:source.slice(start,start+20),hasMore:total>start+20}:
          await api.profileHistory(nextMode,filters??{},games.at(-1));
        if(!more.isConnected)return;
        games.push(...page.recent);
        view.more=!!page.recent.length&&page.hasMore;
        failed=false;
        append(start);
        if(start===0&&filtered)scrollToLog();
      }catch{
        failed=true;more.disabled=false;
        more.textContent=L('読み込み失敗 · 再試行','Could not load · Retry','불러오기 실패 · 재시도');
      }
    }
    more.onclick=loadMore;
    function expand(row:HTMLDetailsElement){
      const i=Number(row.dataset.row);
      if(row.open&&!row.querySelector('.pr-detail'))row.insertAdjacentHTML('beforeend',breakdown(games[i],filters?.purchase));
      if(row.open&&card){
        const group=filters?.starter?'.pr-deck':'.pr-tiles:not(.pr-deck)';
        row.querySelectorAll<HTMLElement>(group+' [data-record-card]').forEach(tile=>{
          if(tile.dataset.recordCard===card)tile.classList.add('pr-hit');
        });
      }
      feed.querySelector(`[data-game="${i}"]`)?.setAttribute('aria-expanded',String(row.open));
    }
    rows.addEventListener('toggle',e=>{
      const row=e.target as HTMLDetailsElement;
      if(!row.dataset.row)return;
      expand(row);
      if(row.open&&!view.open.includes(Number(row.dataset.row))){
        const top=panel.getBoundingClientRect().top;
        const pin=el('.pr-pinned');
        const edge=getComputedStyle(pin).position==='sticky'?top+pin.offsetHeight:top;
        const rect=row.getBoundingClientRect();
        if(rect.top<edge||rect.bottom>top+panel.clientHeight)panel.scrollTop+=rect.top-edge-4;
      }
    },true);
    append(0);
    for(const index of view.open){
      const row=el<HTMLDetailsElement>(`[data-row="${index}"]`);
      if(row){row.open=true;expand(row);}
    }
    if(!games.length&&view.more)void loadMore();
    const target=restore?view.scroll:Math.min(panel.scrollTop,offset());
    panel.scrollTop=target;
    updateScroll();
    panel.onscroll=()=>{
      updateScroll();
      if(!failed&&more.isConnected&&view.more&&panel.scrollTop>0&&panel.scrollHeight-panel.clientHeight-panel.scrollTop<100)void loadMore();
    };
  }
  function filter(params:Record<string,string>,target=mode){
    remember();
    if(!state.filter)state.previous=mode;
    state.filter=params;state.filtered=undefined;
    select(target);scrollToLog();
  }
  function clear(){
    const previous=state.previous??mode;
    state.previous=state.filter=state.filtered=undefined;
    select(previous,true);
    trigger.focus({preventScroll:true});
  }
  search.onsubmit=e=>{
    e.preventDefault();
    const params:Record<string,string>={};
    const rivalId=state.filter?.opponentId;
    if(rivalId&&p.h2h?.some(r=>r.oppId===rivalId&&r.oppName===input.value))params.opponentId=rivalId;
    else if(input.value.trim())params.opponent=input.value.trim();
    if(result.value)params.result=result.value;
    if(state.filter?.purchase)params.purchase=state.filter.purchase;
    if(state.filter?.starter)params.starter=state.filter.starter;
    if(Object.keys(params).length)filter(params);
    else if(state.filter)clear();
    else searchOpen(false);
  };
  search.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();searchOpen(false);trigger.focus();}};
  trigger.onclick=()=>searchOpen(search.hidden);
  el('[data-clear]').onclick=clear;
  up.onclick=()=>{panel.scrollTop=0;el('[data-mode][aria-pressed=true]').focus({preventScroll:true});};
  root.onclick=e=>{
    const data=(e.target as Element).closest('button')?.dataset;
    if(!data)return;
    if(data.latest!=null){
      delete views[mode];
      select(mode);
      el('[data-mode][aria-pressed=true]').focus({preventScroll:true});
    }
    if(data.kind)showGroup(data.kind==='starter');
    if(data.find){
      const kind=state.starters?'starter':'purchase';
      if(state.filter?.[kind]===data.find)clear();
      else{
        const {opponent,opponentId,result}=state.filter??{};
        const params:Record<string,string>={[kind]:data.find};
        if(opponent)params.opponent=opponent;
        if(opponentId)params.opponentId=opponentId;
        if(result)params.result=result;
        filter(params,'ranked');
      }
    }
    if(data.mode&&data.mode!==mode){
      remember();
      const next=data.mode as Mode;
      if(state.filter&&!state.filter.purchase&&!state.filter.starter)filter(state.filter,next);
      else{
        state.filter=state.filtered=state.previous=undefined;
        select(next);
      }
    }
    if(data.game){
      const row=el<HTMLDetailsElement>(`[data-row="${data.game}"]`);
      row.open=true;
      row.querySelector('summary')!.focus({preventScroll:true});
      const pin=el('.pr-pinned');
      const inset=getComputedStyle(pin).position==='sticky'?pin.offsetHeight:0;
      panel.scrollTop+=row.getBoundingClientRect().top-panel.getBoundingClientRect().top-inset-4;
    }
    if(data.recordCard){
      const def=definition(data.recordCard);
      if(def)zoomCard({...def,uid:'profile-'+data.recordCard});
    }
  };
  select(mode,true);
  return ()=>{
    remember();
    resize.disconnect();
    state.sideScroll=side.scrollTop;
    state.curve=curve.open;state.seasons=history?.open;
    state.expanded=analysis?.open;state.wide=wide;
  };
}
