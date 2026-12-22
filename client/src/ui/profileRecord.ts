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
    <div class="pr-between"><span>${date(g,true)} · ${esc(g.opp)}</span>${r?`<b>${r.before} → ${r.after} MMR</b>`:''}</div>
    ${g.deck?.length?`<h4>${L('初期デッキ','Starting deck','시작 덱')}</h4><div class="pr-tiles pr-deck">${g.deck.map(id=>tile(id,'')).join('')}</div>`:''}
    <h4>${cardsLabel()}</h4><div class="pr-tiles">${g.purchases==null?L('記録なし','Not recorded','기록 없음'):
      g.purchases.map(c=>tile(c.id,'×'+c.count)).join('')||L('購入なし','No purchases','구매 없음')}</div>
  </div>`;
}

function match(g:ProfileMatch,i:number){
  const cards=g.purchases?.filter(c=>definition(c.id)).slice(0,4)??[];
  const hero=cards[0]?.id??g.deck?.find(id=>definition(id)&&!id.startsWith('STARTER_'));
  const turns=g.turns==null?'':L(g.turns+'ターン',g.turns+' turns',g.turns+'턴');
  const delta=g.rating?signed(g.rating.after-g.rating.before):'—';
  return `<details class="pr-game ${g.result}" data-row="${i}">
    <summary>
      <span class="pr-verdict">${outcome(g)}</span>
      <span class="pr-cut" ${hero?`style="background-image:url('${artUrl.sm(hero)}')"`:''}></span>
      <span class="pr-who"><b>${esc(g.opp)}</b><small>${date(g)}${g.mode==='ranked'&&turns?' · '+turns:''}</small></span>
      <span class="pr-buys">${cards.map(c=>`<img loading="lazy" alt="" src="${artUrl.xs(c.id)}">`).join('')}</span>
      <span class="pr-change">${g.mode==='ranked'?`${delta}<small>MMR</small>`:`${g.turns??'—'}<small>TURN</small>`}</span>
    </summary>
  </details>`;
}

function overview(games:ProfileMatch[],previous?:ProfileMatch){
  const n=games.length,w=games.filter(g=>g.result==='win').length,l=games.filter(g=>g.result==='loss').length;
  const last=w-Number(games[0].result==='win')+Number(previous?.result==='win');
  const streak=games.findIndex(g=>g.result!=='win');
  const run=streak<0?n:streak;
  const streakCount=streak<0&&previous?.result==='win'?n+'+':String(run);
  return `<div class="pr-form">
    <div class="pr-ring" style="--rate:${w*100/n}%;--loss:${(w+l)*100/n}%"><div>${rate(w,n)}</div></div>
    <div class="pr-series"><div class="pr-between"><b>${score(w,l,n-w-l)}</b>
      <small>${previous?`${rate(last,n)} → ${rate(w,n)}`:L(`直近${n}戦`,`Last ${n}`,`최근 ${n}전`)}
      ${run>1?L(`　${streakCount}連勝`,` · ${streakCount} straight`,`　${streakCount}연승`):''}</small></div>
      <div class="pr-ribbon">${games.map((g,i)=>{
        const title=esc(`${date(g)} · ${g.opp} · ${outcome(g)}`);
        return `<button type="button" class="lds-button ${g.result}" data-game="${i}" title="${title}" aria-label="${title}">${({win:'W',loss:'L',draw:'D'})[g.result]}</button>`;
      }).reverse().join('')}</div>
    </div></div>`;
}

/** Personal record only. Public profile popups retain their existing scope. */
export function renderProfileRecord(root:HTMLElement,p:Profile){
  const ranked=(p.recent??[]).filter(g=>g.mode==='ranked');
  const online=(p.recent??[]).filter(g=>g.mode==='online');
  const avatar=characterAppearance(p.avatar);
  let mode:'ranked'|'online'='ranked', count=20;
  root.innerHTML=`<aside>
    <div class="pr-blue">
      <img class="pr-seeker" alt="" src="${avatar.daylightPoster??avatar.home}">
      <div class="pr-tier">
        <small>SEASON　${esc(p.season?.replace('-',' / ')??'—')}</small>
        ${p.tier?menuRank(p.tier):''}
        <b>${p.tier?tierLabel(p.tier):L('未参加','Unranked','미배치')}</b>
        <span><strong>${p.mmr??'—'}</strong> MMR</span>
        <small>${L('シーズン順位','Season rank','시즌 순위')}　<b>${place(p.rank)}</b></small>
      </div>
      <div class="pr-trend"></div>
    </div>
    ${p.id==='local-guest-user'?'':`<details class="pr-fold pr-seasons">
      <summary>${L('過去シーズンの順位','Past season ranks','지난 시즌 순위')}</summary><div aria-live="polite"></div>
    </details>`}
    ${p.ranked?.purchases.cards.length?`<details class="pr-fold pr-top"><summary>${L('ランク購入率 TOP 5','Top 5 ranked purchases','랭크 구매율 TOP 5')}</summary>
      <small>${L(`購入記録のある${p.ranked.purchases.sampleGames}戦が対象`,`Across ${p.ranked.purchases.sampleGames} games with records`,`구매 기록이 있는 ${p.ranked.purchases.sampleGames}전 기준`)}</small>
      <div class="pr-tiles">${p.ranked.purchases.cards.map(c=>tile(c.id,Math.round(c.rate*100)+'%')).join('')}</div></details>`:''}
  </aside>
  <section class="pr-log">
    <div class="pr-between">
      <div class="pr-modes">
        <button type="button" class="lds-button" data-mode="ranked">${L('ランクマ','Ranked','랭크')}</button>
        <button type="button" class="lds-button" data-mode="online">${L('ノーマル','Normal','일반')}</button>
      </div>
      <div class="pr-filter">${[10,20].map(n=>`<button type="button" class="lds-button" data-count="${n}">${L(`直近${n}戦`,`Last ${n}`,`최근 ${n}전`)}</button>`).join('')}</div>
    </div>
    <div class="pr-feed"></div>
  </section>`;
  const history=root.querySelector<HTMLDetailsElement>('.pr-seasons');
  if(history)seasons(history);
  const feed=root.querySelector<HTMLElement>('.pr-feed')!;
  const paint=()=>{
    const isRanked=mode==='ranked', all=isRanked?ranked:online, games=all.slice(0,count);
    const totals=p.byMode?.[mode];
    const {w,l,draws=0}=isRanked&&p.ranked?{w:p.ranked.wins,l:p.ranked.losses,draws:p.ranked.draws}:totals??{w:0,l:0};
    root.querySelectorAll<HTMLButtonElement>('[data-mode],[data-count]').forEach(btn=>{
      btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode||Number(btn.dataset.count)===count));
    });
    root.querySelector<HTMLElement>('.pr-trend')!.innerHTML=trend(p,ranked,count);
    feed.innerHTML=`<div class="pr-total"><span>${isRanked?L('ランク通算','All ranked','랭크 통산'):L('ノーマル通算','All normal','일반 통산')}</span>
        <b>${score(w,l,draws)}</b><strong>${rate(w,w+l+draws)}</strong></div>
      ${totals?.simulated?`<small>${simulatedResultsNote()}</small>`:!isRanked?`<small>${L('フレンドとの対戦を含みます。','Includes friend matches.','친선전 포함')}</small>`:''}
      ${games.length?`${overview(games,all[count])}
        <div class="pr-label"><b>${L('対戦履歴','Match history','대전 기록')}</b><small>${cardsLabel()}</small></div>
        ${games.slice(0,5).map(match).join('')}
        ${games.length>5?`<details class="pr-fold pr-more"><summary>${L(`さらに${games.length-5}戦を表示`,`${games.length-5} more games`,`${games.length-5}경기 더 보기`)}</summary>
          ${games.slice(5).map((g,i)=>match(g,i+5)).join('')}</details>`:''}
        <small>${L('勝率は引き分けを含む試合数で計算します。','Win rate includes draws in the total.','무승부를 포함해 승률을 계산합니다.')}</small>`:
        `<p class="pr-empty">${L('まだ対戦記録がありません。','No matches yet.','아직 대전 기록이 없습니다.')}</p>`}`;
    feed.querySelectorAll<HTMLDetailsElement>('[data-row]').forEach(row=>{
      row.ontoggle=()=>{
        if(!row.open)return;
        row.ontoggle=null;
        row.insertAdjacentHTML('beforeend',breakdown(games[Number(row.dataset.row)]));
      };
    });
  };
  root.onclick=e=>{
    const btn=(e.target as Element).closest('button');
    if(!btn)return;
    const data=btn.dataset;
    if(data.mode==='ranked'||data.mode==='online'){mode=data.mode;paint();}
    if(data.count){count=Number(data.count);paint();}
    if(data.game){
      const row=feed.querySelector<HTMLDetailsElement>(`[data-row="${data.game}"]`)!;
      const more=row.closest<HTMLDetailsElement>('.pr-more');
      if(more)more.open=true;
      row.open=true;
      row.querySelector('summary')!.focus({preventScroll:true});
      row.scrollIntoView({block:'center'});
    }
    if(data.recordCard){
      const def=definition(data.recordCard);
      if(def)zoomCard({...def,uid:'profile-'+data.recordCard});
    }
  };
  paint();
}
