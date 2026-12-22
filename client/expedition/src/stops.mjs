import {C,COLOR,COLORS,NODES,R,UPGRADES} from './catalog.mjs';
import {stats} from './engine.mjs';
import {baseCard,cardHTML,esc} from './cards.mjs';
import {crystal,tools} from './cel.mjs';
import {sound} from './sound.mjs';

const skip='<button data-act="event" data-choice="skip">立ち去る</button>';
const commit=(name,attrs='',blocked=false)=>`<button class="commit" data-act="event" ${attrs} ${blocked?'disabled':''}>${name}</button>`;
const select=(key,current)=>`aria-pressed="${key===current}"`;
const hint=text=>`<p class="stop-note">${text}</p>`;
const rooms={
  forge:['鍛冶工房','1枚を選び、強化する。この旅で1枚につき2回まで。'],
  observe:['星の観測所','星に映った記録を1枚、デッキに加える。'],
  treasure:['遺物庫','旅のお供に、遺物をひとつ持ち出せる。'],
  town:['城下町',''],
  rest:['焚き火のそば','火が消えるまで、少しだけ目を閉じよう。'],
  heal:['治癒の聖堂','湧き水に手を浸すと、傷の痛みが和らいでいく。'],
  rune:['ルーン研究','古い文字を読み解き、魔力の器を広げる。'],
  casino:['賽の間','賽をひとつ振り、出た目に応じてゴールドを得る。']
};
function forgeInfo(r,uid){
  const c=r.deck.find(x=>x.uid===uid), d=C[c.id], v=stats(c);
  const capped=c.up>=2;
  const preview={
    power:d.kind==='monster'?`攻撃 ${v.attack} → ${v.attack+2}　体力 ${v.health} → ${v.health+1}`:d.polishable?`効果 ${v.value} → ${v.value+2}`:'研磨できない記録',
    cost:c.costDown?'軽量化済み':v.cost?`マナ ${v.cost} → ${v.cost-1}`:'すでに0マナ',
    ward:c.ward?'護符を付与済み':'使用するたびに防壁 ＋3'
  };
  const blocked={power:!d.polishable,cost:!!c.costDown||!v.cost,ward:c.ward};
  return `<div class="forge-name"><button data-act="detail" data-uid="${uid}">${d.name}</button><small>強化　${c.up} / 2</small></div>
    ${capped?hint('強化の上限です。別のカードを選んでください。'):Object.entries(UPGRADES).map(([kind,u])=>
      `<button class="stop-line" data-act="event-upgrade" data-kind="${kind}" data-uid="${uid}" ${blocked[kind]?'disabled':''}><b>${u.name}</b><small>${preview[kind]}</small></button>`).join('')}`;
}
function forge(r,uid){
  const focus=uid||r.deck.find(c=>c.up<2&&C[c.id].polishable)?.uid||r.deck[0].uid;
  const paging=r.deck.length>6;
  return `<div class="anvil-rack">
    ${paging?'<button data-act="page-forge" data-step="-1" aria-label="前のカード">‹</button>':''}
    <div class="smith-hand">${r.deck.map(c=>cardHTML(c,{action:'forge-card',dim:c.up>=2,extra:select(c.uid,focus)})).join('')}</div>
    ${paging?'<button data-act="page-forge" data-step="1" aria-label="次のカード">›</button>':''}
  </div><div class="stop-focus" aria-live="polite">${forgeInfo(r,focus)}</div>
  <div class="stop-foot">${skip}<small>持ち帰ると初期性能に戻る</small></div>`;
}
function readChoice(r,id){
  const relic=r.event.type==='treasure', d=relic?R[id]:C[id];
  return `<h2>${d.name}</h2><p>${esc(d.text)}</p>
    <div class="stop-foot">${commit(relic?'携えていく':'記録を再現する',`data-id="${id}"`)}</div>`;
}
function records(r,uid){
  const ids=r.event.options, focus=uid||ids[0], relic=r.event.type==='treasure';
  if(!ids.length)return hint('持ち出せる遺物はもうない。')+commit('25 G を受け取る');
  const choices=ids.map(id=>relic?
    `<button class="medallion" data-act="pick-stop" data-uid="${id}" ${select(id,focus)}><img alt="" src="/art/cards/${R[id].art}.webp"><span>${R[id].name}</span></button>`
    :cardHTML(baseCard(id),{action:'pick-stop',extra:select(id,focus)}));
  return `<div class="stop-options">${choices.join('')}</div><div class="stop-focus" aria-live="polite">${readChoice(r,focus)}</div>`;
}
function town(r){
  const choice=(name,gain,attrs,disabled=false)=>`<button class="stop-line" data-act="event" ${attrs} ${disabled?'disabled':''}><b>${name}</b><small>${gain}</small></button>`;
  const company=r.event.town==='alliance';
  return `<div class="town-offers">
    ${choice('仕事を手伝う','＋25 G','data-choice="work"')}
    ${choice('食卓を囲む','HP ＋8','data-choice="rest"')}
    <h2>${company?'旅の仲間':'結晶の露店'}</h2>
    ${company?['goblin','elf','mage'].map(id=>choice(C[id].name,'同行　15 G',`data-choice="ally" data-id="${id}"`,r.gold<15)).join(''):
      hint('20 G で永続エレメンタルを1個買う。各色4個まで。')+
      `<div class="town-stones">${COLORS.map(c=>`<button data-act="event" data-choice="trade" data-color="${c}" ${r.gold<20||r.permanent[c]>=4?'disabled':''}>${crystal(c)}<span>${COLOR[c].name}</span><small>${r.permanent[c]} / 4</small></button>`).join('')}</div>`}
  </div>`;
}
function recovery(r,paid){
  const after=Math.min(r.maxHp,r.hp+(paid?50:15));
  return `<div class="life-before"><small>HP</small> ${r.hp}<i>→</i><strong>${after}</strong><small> / ${r.maxHp}</small></div>
    <div class="life-line" style="--now:${100*r.hp/r.maxHp}%;--next:${100*after/r.maxHp}%"></div>
    ${hint(paid&&r.gold<30?'治療費にあと'+(30-r.gold)+' G必要です。':r.hp===after?'HP は満タンです。':`HP を ${after-r.hp} 回復する。`)}
    <div class="stop-foot">${paid?skip:''}${commit(paid?'治癒を受ける　30 G':'朝まで休む','',paid&&(r.gold<30||r.hp===after))}</div>`;
}
function rune(r){
  const max=r.runeLevel>=3, goal=4*(r.runeLevel+1);
  return `<h2>研究 Lv. ${r.runeLevel}　<small>最大マナ ${r.runeLevel+4}</small></h2>
    ${max?hint('研究は最高レベルに達した。'):
    `<div class="ink-meter">${Array.from({length:goal},(_,i)=>`<i class="${i<r.runeXP?'known':i<r.runeXP+2?'reading':''}"></i>`).join('')}</div>
    ${hint(`経験 ${r.runeXP} / ${goal}　　次のレベルで最大マナ ＋1`)}
    ${hint('経験 ＋2　　25% の確率で ＋3')}`}
    <div class="stop-foot">${commit('記録を読み解く')}</div>`;
}
function casino(r){
  return `<div class="throws">${[0,0,10,20,30,50].map((p,i)=>`<div><span>${String.fromCodePoint(0x2680+i)}</span><small>${p} G</small></div>`).join('')}</div>
    ${hint(r.gold<10?'参加費にあと'+(10-r.gold)+' G必要です。':'参加費は先払い。1と2は払い戻しなし。')}
    <div class="stop-foot">${skip}${commit('賽を振る　10 G','',r.gold<10)}</div>`;
}
const bodies={forge,observe:records,treasure:records,town,rest:r=>recovery(r,false),heal:r=>recovery(r,true),rune,casino};
export function eventScreen(r,selected){
  const {type,town}=r.event;
  const [title,lead]=rooms[type];
  const market={festival:'祭りの広場',caravan:'旅商人の市',alliance:'出会いの広場'};
  return `<main class="cel stop" data-scene="${type}" data-stop="${type}" aria-label="${NODES[type].name}">
    ${tools(true)}
    <section class="stop-body">
      <div class="stop-status">第${r.stage}境域　${r.row}段　　HP ${r.hp} / ${r.maxHp}　　${r.gold} G</div>
      <h1>${title}</h1>
      ${hint(type==='town'?market[town]:lead)}
      ${bodies[type](r,selected)}
    </section>
  </main>`;
}
export function selectAtStop(r,id){
  const main=document.querySelector('.stop');
  const forge=r.event.type==='forge';
  const choice=main.querySelectorAll(forge?'[data-act=forge-card]':'[data-act=pick-stop]');
  for(const el of choice)el.setAttribute('aria-pressed',String(el.dataset.uid===id));
  if(forge)main.querySelector('.smith-hand [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
  main.querySelector('.stop-focus').innerHTML=forge?forgeInfo(r,id):readChoice(r,id);
}
// The hot billet and the selected card are two endpoints of the same stroke.
function temper(host,card){
  const root=host.getBoundingClientRect();
  const world=host.querySelector('.cel-bg').getBoundingClientRect();
  const slot=card.getBoundingClientRect();
  const a=world.left+world.width*.757-root.left, b=world.top+world.height*.542-root.top;
  const x=slot.left+slot.width*.5-root.left, y=slot.top+slot.height*.45-root.top;
  const bend=Math.max(36,(a-x)*.16);
  const path=`M${a} ${b} C${a-42} ${b-bend} ${x+55} ${y-bend} ${x} ${y}`;
  host.insertAdjacentHTML('beforeend',`<svg class="forge-stroke" viewBox="0 0 ${root.width} ${root.height}" aria-hidden="true">
    <path d="${path}" pathLength="1" stroke="#ff9a42" stroke-width="5"/>
    <path d="${path}" pathLength="1" stroke="#fff3cd" stroke-width="2"/>
    <g transform="translate(${x} ${y})">${Array.from({length:13},(_,i)=>`<path transform="rotate(${i*137})" pathLength="1" stroke="#ffdf98" stroke-width="1.6" d="M8 0 l${slot.width*(.48+.38*(i%4))} ${i%3*6}"/>`).join('')}</g>
  </svg>`);
}
export async function finishStop(before,after,choice,muted){
  const host=document.querySelector('.stop');
  if(!host||choice.choice==='skip'||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden)return;
  const kind=before.event.type;
  const target=host.querySelector('[aria-pressed=true]')||host.querySelector('.life-line,.ink-meter,.throws')||host.querySelector('button:focus');
  host.classList.add('resolving');
  if(kind==='forge'){
    temper(host,target);
    sound('summon',muted);
    const upgraded=after.deck.find(c=>c.uid===choice.uid);
    const badge=document.createElement('strong');
    badge.className='temper';badge.textContent=UPGRADES[choice.kind].name+' ＋'+upgraded.up;
    host.querySelector('.forge-name').replaceChildren(badge);
    const face=target.querySelector('.card');
    const finalCard=document.createElement('template');
    finalCard.innerHTML=cardHTML(upgraded);
    face.after(finalCard.content.querySelector('.card'));
    face.classList.add('before-hit');
  }
  if(kind==='casino'){
    const total=after.gold-before.gold+10;
    const rolled=after.notice.match(/出目(\d)/)?.[1];
    const result=document.createElement('div');
    result.className='roll-result';result.textContent=`出目 ${rolled}　${total} G`;
    target.children[Number(rolled)-1]?.classList.add('rolled');
    target.after(result);
  }
  if(target)await target.animate(kind==='forge'?
    [{transform:'translateY(0)'},{transform:'translateY(-9%) scale(1.1)',offset:.33},{transform:'translateY(3%) scale(.94)',filter:'brightness(2.2)',offset:.44},{transform:'translateY(-4%) scale(1.05)',offset:.57},{transform:'translateY(0)'}]:
    [{filter:'brightness(1)'},{filter:'brightness(1.48)',offset:.45},{filter:'brightness(1)'}],
    {duration:kind==='forge'?890:kind==='casino'?1150:540,easing:kind==='forge'?'linear':'ease-out'}).finished.catch(()=>{});
}
