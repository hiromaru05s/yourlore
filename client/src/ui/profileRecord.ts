import '../styles/profileRecord.css';
import {api,type Profile,type ProfileMatch} from '../net/api';
import {cardName,esc,getLang} from '../i18n';
import {DB,STARTERS} from '../shared/cards';
import {artUrl} from './cardArt';
import {zoomCard} from './cardInspection';
import {characterAppearance} from './characterAppearance';
import {retryMessage} from './designSystem';
import {loungeText as L, simulatedResultsNote} from './loungeText';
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

function breakdown(g:ProfileMatch){
  const r=g.rating;
  return `<div class="pr-detail">
    <div class="pr-between"><span>${date(g,true)} · ${esc(g.opp)} ${g.turns==null?'':L(g.turns+'ターン',g.turns+' turns',g.turns+'턴')}</span>${r?`<b>${r.before} → ${r.after} MMR</b>`:''}</div>
    ${g.deck?.length?`<h4>${L('初期デッキ','Starting deck','시작 덱')}</h4><div class="pr-tiles pr-deck">${g.deck.map(id=>tile(id,'')).join('')}</div>`:''}
    <h4>${cardsLabel()}</h4><div class="pr-tiles">${g.purchases==null?L('記録なし','Not recorded','기록 없음'):
      g.purchases.map(c=>tile(c.id,'×'+c.count)).join('')||L('購入なし','No purchases','구매 없음')}</div>
  </div>`;
}

function match(g:ProfileMatch,i:number){
  const cards=g.purchases?.filter(c=>definition(c.id)).slice(0,4)??[];
  const hero=cards[0]?.id??g.deck?.find(id=>definition(id)&&!id.startsWith('STARTER_'));
  const delta=g.rating?signed(g.rating.after-g.rating.before):'—';
  return `<details class="pr-game ${g.result}" data-row="${i}">
    <summary>
      <span class="pr-verdict">${outcome(g)}</span>
      <span class="pr-cut" ${hero?`style="background-image:url('${artUrl.sm(hero)}')"`:''}></span>
      <span class="pr-who"><b>${esc(g.opp)}</b><small>${g.mode==='ranked'?L('ランク','Ranked','랭크'):L('ノーマル','Normal','일반')} · ${date(g)}</small></span>
      <span class="pr-buys">${cards.map(c=>`<img loading="lazy" alt="" src="${artUrl.xs(c.id)}">`).join('')}</span>
      <span class="pr-change">${g.mode==='ranked'?`${delta}<small>MMR</small>`:`${g.turns??'—'}<small>TURN</small>`}</span>
    </summary>
  </details>`;
}

type Mode='all'|'ranked'|'online';
function cardTable(group:import('../shared/rankedProfile').RankedCardStats,starter:boolean){
  const title=starter?L('スターター','Starters','스타터'):cardsLabel();
  const frequency=starter?L('採用率','Use','채용률'):L('購入率','Buy','구매율');
  return `<section class="pr-leaders">
    <header><b>${title}</b><span>${frequency}</span><span>${L('勝率','Win %','승률')}</span></header>
    ${group.cards.map(({id,games,wins})=>{
      const def=definition(id);
      if(!def)return '';
      const name=esc(cardName({...def,uid:'profile-'+id}));
      const pct=rate(games,group.samples);
      return `<button type="button" class="lds-button" data-record-card="${esc(id)}" title="${name} · ${games} / ${group.samples}">
        <img src="${artUrl.xs(id)}" alt=""><span><b>${name}</b><small>${L(games+'戦',games+' games',games+'전')}</small></span>
        <span>${pct}<i style="width:${pct}"></i></span><strong>${rate(wins,games)}</strong></button>`;
    }).join('')||`<small>${L('記録なし','No records','기록 없음')}</small>`}
  </section>`;
}

function summary(games:ProfileMatch[],w:number,l:number,d:number){
  const n=games.length,wins=games.filter(g=>g.result==='win').length,losses=games.filter(g=>g.result==='loss').length;
  const streak=games.findIndex(g=>g.result!=='win'),run=streak<0?n:streak;
  const total=w+l+d;
  return `<div class="pr-ring" style="--rate:${rate(wins,n)};--loss:${rate(wins+losses,n)}"><div>${rate(wins,n)}</div></div>
    <div><small>${L(`直近${n}戦`,`Last ${n}`,`최근 ${n}전`)}
      ${run>1?L(` · ${run}連勝`,` · ${run} straight`,` · ${run}연승`):''}</small>
      <b>${score(wins,losses,n-wins-losses)}</b></div>
    <div><small>${L(`通算 ${total}戦`,`All ${total} games`,`통산 ${total}전`)}</small>
      <b>${score(w,l,d)} <strong>${rate(w,total)}</strong></b></div>`;
}

/** The first 40 games per mode are already available. In a merged timeline
 * only the first 40 are guaranteed contiguous, so page from that boundary. */
export function renderProfileRecord(root:HTMLElement,p:Profile){
  const recent=(p.recent??[]).filter(g=>g.mode==='ranked'||g.mode==='online');
  const ranked=recent.filter(g=>g.mode==='ranked');
  const avatar=characterAppearance(p.avatar),panel=root.parentElement!;
  const modes={all:L('全体','All','전체'),ranked:L('ランクマッチ','Ranked','랭크'),online:L('ノーマル','Normal','일반')};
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
      <summary>${L('過去シーズンの順位','Past season ranks','지난 시즌 순위')}</summary><div aria-live="polite"></div>
    </details>`}
    ${p.analysis?`<details class="pr-fold pr-analysis" ${panel.clientWidth>760?'open':''}>
      <summary>${L('ランクマッチ','Ranked','랭크')} · ${L('カード別成績','Card stats','카드별 전적')}</summary>
      ${cardTable(p.analysis.purchases,false)}${cardTable(p.analysis.starters,true)}
      <small>${L('記録のある試合が対象です。同じカードは1戦につき1回、固定枠は除きます。','Recorded games only. Each card counts once per game. Fixed slot excluded.','기록된 경기만 집계합니다. 같은 카드는 경기당 한 번, 고정 카드는 제외합니다.')}</small>
    </details>`:''}
  </aside>
  <section class="pr-log">
    <div class="pr-pinned">
      <div class="pr-modes">${Object.entries(modes).map(([key,label])=>`<button type="button" class="lds-button" data-mode="${key}">${label}</button>`).join('')}</div>
      <div class="pr-form" aria-live="polite"></div>
    </div>
    <div class="pr-feed"></div>
  </section>`;
  const history=root.querySelector<HTMLDetailsElement>('.pr-seasons');
  if(history)seasons(history);
  const feed=root.querySelector<HTMLElement>('.pr-feed')!;
  const form=root.querySelector<HTMLElement>('.pr-form')!;
  function select(mode:Mode){
    const source=recent.filter(g=>mode==='all'||g.mode===mode);
    const games=source.slice(0,20);
    const r=p.ranked?{w:p.ranked.wins,l:p.ranked.losses,draws:p.ranked.draws}:p.byMode?.ranked;
    const groups=mode==='all'?[r,p.byMode?.online]:[mode==='ranked'?r:p.byMode?.online];
    const sum=(key:'w'|'l'|'draws')=>groups.reduce((n,g)=>n+(g?.[key]??0),0);
    const w=sum('w'),l=sum('l'),d=sum('draws'),total=w+l+d;
    const simulated=(mode!=='online'&&p.byMode?.ranked?.simulated)||(mode!=='ranked'&&p.byMode?.online?.simulated);
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    // Keep the filters in view when switching deep in a narrow timeline.
    const log=feed.parentElement!;
    panel.scrollTop=Math.min(panel.scrollTop,Math.max(0,panel.scrollTop+log.getBoundingClientRect().top-panel.getBoundingClientRect().top));
    form.hidden=!games.length;
    form.innerHTML=games.length?summary(games,w,l,d):'';
    feed.innerHTML=`${simulated?`<small>${simulatedResultsNote()}</small>`:''}
      ${mode==='online'?`<small>${L('フレンドとの対戦を含みます。','Includes friend matches.','친선전 포함')}</small>`:''}
      ${games.length?`<div class="pr-ribbon">${games.map((g,i)=>{
        const title=esc(`${date(g)} · ${g.opp} · ${outcome(g)}`);
        return `<button type="button" class="lds-button ${g.result}" data-game="${i}" title="${title}" aria-label="${title}">${({win:'W',loss:'L',draw:'D'})[g.result]}</button>`;
      }).reverse().join('')}</div>
      <div class="pr-label"><b>${L('対戦履歴','Match history','대전 기록')}</b><small>${cardsLabel()}</small></div>
      <div class="pr-rows">${games.map(match).join('')}</div>
      <button type="button" class="lds-button pr-more"></button>
      <small>${L('勝率は引き分けを含む試合数で計算します。','Win rate includes draws in the total.','무승부를 포함해 승률을 계산합니다.')}</small>`:
      `<p class="pr-empty">${L('まだ対戦記録がありません。','No matches yet.','아직 대전 기록이 없습니다.')}</p>`}`;
    panel.onscroll=null;
    if(!games.length)return;
    const more=feed.querySelector<HTMLButtonElement>('.pr-more')!;
    const rows=feed.querySelector<HTMLElement>('.pr-rows')!;
    const refresh=()=>{
      const left=total-games.length;
      more.hidden=left<=0;
      more.disabled=false;
      const n=Math.min(20,left);
      more.textContent=L(`さらに${n}戦を表示`,`Show ${n} more games`,`${n}경기 더 보기`);
    };
    refresh();
    let failed=false;
    more.onclick=async()=>{
      if(more.disabled||more.hidden)return;
      more.disabled=true;
      more.textContent=L('読み込み中…','Loading…','불러오는 중…');
      const offset=games.length,last=games[offset-1];
      try{
        const next=offset<40?source.slice(offset,offset+20):
          await api.profileHistory(mode,last.endedAt!,last.matchId!);
        if(!more.isConnected)return;
        if(!next.length){more.hidden=true;return;}
        games.push(...next);
        rows.insertAdjacentHTML('beforeend',next.map((g,i)=>match(g,i+offset)).join(''));
        form.innerHTML=summary(games,w,l,d);
        failed=false;
        refresh();
      }catch{
        failed=true;more.disabled=false;
        more.textContent=L('取得できませんでした。再試行','Could not load. Retry','불러오지 못했습니다. 다시 시도');
      }
    };
    panel.onscroll=()=>{
      if(!failed&&more.isConnected&&!more.hidden&&panel.scrollTop>0&&panel.scrollHeight-panel.clientHeight-panel.scrollTop<100)more.click();
    };
    rows.addEventListener('toggle',e=>{
      const row=e.target as HTMLDetailsElement;
      if(row.open&&row.dataset.row&&!row.querySelector('.pr-detail'))row.insertAdjacentHTML('beforeend',breakdown(games[Number(row.dataset.row)]));
    },true);
  }
  root.onclick=e=>{
    const data=(e.target as Element).closest('button')?.dataset;
    if(!data)return;
    if(data.mode&&data.mode in modes)select(data.mode as Mode);
    if(data.game){
      const row=feed.querySelector<HTMLDetailsElement>(`[data-row="${data.game}"]`)!;
      row.open=true;
      row.querySelector('summary')!.focus({preventScroll:true});
      row.scrollIntoView({block:'start'});
    }
    if(data.recordCard){
      const def=definition(data.recordCard);
      if(def)zoomCard({...def,uid:'profile-'+data.recordCard});
    }
  };
  select('all');
}
