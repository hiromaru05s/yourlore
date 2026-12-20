import { NODES } from './catalog.mjs';
import { routes, gateForecast, lastRow, region, encounter, connected } from './engine.mjs';

const hints = {
  gather:'エレメンタル 3色', merchant:'購入・売却・予約', forge:'カードを1枚強化', rest:'HP ＋15', heal:'30G で HP ＋50',
  observe:'記録から1枚加入', town:'人間の出会い', treasure:'レリックを選ぶ',
  rune:'研究経験 ＋2〜3', casino:'賭け金 10G',
};

function spread(run) {
  const front = routes(run, true);
  const center = (front[0].col + front.at(-1).col) / 2;
  const cards = [];
  let parents = [];
  for (let depth = 0; depth < 3; depth++) {
    const row = run.map[run.row+1+depth];
    if (!row) break;
    const nodes = depth === 0 ? front : row.filter(n =>
      parents.some(p => connected(p,n)));
    for (const n of nodes) {
      const dx = n.type === 'boss' ? 0 : n.col-center;
      cards.push({n, depth, dx, locked:n.id === run.blocked});
    }
    parents = nodes.filter(n => n.id !== run.blocked);
  }
  return cards;
}

function tile({n,depth,dx,locked}, run, {art,icon}) {
  const node = NODES[n.type], boss = n.type === 'boss';
  const enemy = encounter(run,n);
  const name = boss ? enemy.name : node.name;
  const hp = enemy?.hp;
  const hint = enemy ? (boss ? 'BOSS' : enemy.name)+' · HP '+hp : hints[n.type];
  const tag = depth || locked ? 'div' : 'button';
  const attrs = depth ? 'aria-hidden="true"' : locked ? 'role="img" aria-label="'+name+' 封鎖中"' :
    `data-act="move" data-id="${n.id}" aria-label="${name}　${hint}　${node.desc}"`;
  const img = enemy?.art || node.art;
  return `<${tag} class="path-slot type-${n.type}${locked?' sealed':''}" ${attrs}
      data-node="${n.id}" data-depth="${depth}" data-col="${n.col}"
      style="--depth:${depth};--dx:${dx}">
    <span class="path-face">
      ${art(img,'path-art')}
      <span class="path-engraving"></span>
      <span class="path-crest">${icon(node.glyph)}</span>
      <span class="path-name"><b>${name}</b><small>${hint}</small></span>
      ${locked?'<span class="path-seal">封鎖中</span>':''}
    </span>
  </${tag}>`;
}

export function journey(run,ui) {
  const {btn,icon,reservationNote} = ui;
  const stage = region(run);
  const end = lastRow(run), gate=gateForecast(run);
  const total = Object.values(run.elements).reduce((a,b)=>a+b,0);
  return `<main class="road" data-region="${run.stage}" aria-label="進路を選ぶ">
    <div class="road-status">
      <h1><small>${stage.name}</small>${stage.title}<span>${run.row} / ${end}</span></h1>
      <span class="road-turn${gate.untilNext===1?' late':''}">探索 ${run.turn}手
        <small>${gate.turn+gate.untilNext}手目でBOSS強化</small></span>
      ${btn(icon('map')+'全体マップ','overview','','atlas-open')}
    </div>
    <div class="road-table${run.row===end-1?' final-gate':''}">
      <div class="road-chart"></div>
      <div class="road-field">${spread(run).map(c=>tile(c,run,ui)).join('')}</div>
      ${run.hold?reservationNote(run):''}
    </div>
    <nav class="road-tools" aria-label="探索の操作">
      ${btn(icon('bag')+`<span>持ち物<small>道具 ${run.items.length}/2 ・ エレメンタル ${total}/12</small></span>`,'inventory')}
      <div class="gate-forecast">${icon('crown')}<span>BOSS　HP ${gate.hp}<small>到達予想 ${gate.turn}手 ・ 攻撃 ＋${gate.level}</small></span></div>
      ${btn(icon('book')+`<span>デッキ ${run.deck.length}枚<small>最大マナ ${4+run.runeLevel} ・ 研究 Lv.${run.runeLevel}</small></span>`,'deck')}
    </nav>
  </main>`;
}

// Only the second row reacts. Its children become playable after the encounter.
export function bindRoad(board) {
  if (!board) return;
  const ahead = board.querySelectorAll('[data-depth="1"]');
  function preview(slot) {
    for (const card of ahead) {
      const near = slot && (card.classList.contains('type-boss') ||
        Math.abs(Number(card.dataset.col)-Number(slot.dataset.col))<=1);
      card.classList.toggle('connected', Boolean(near));
      card.classList.toggle('distant', Boolean(slot && !near));
    }
  }
  for (const slot of board.querySelectorAll('button.path-slot')) {
    slot.onpointerenter = e => {if(e.pointerType!=='touch') preview(slot);};
    slot.onpointerleave = () => preview(null);
    slot.onfocus = () => preview(slot);
    slot.onblur = () => preview(null);
  }
}

// After saving, carry the actual card into the encounter. Project the remaining
// rows into their next poses using the same perspective as the idle board.
export async function advanceRoad(run, id, ui) {
  const board = document.querySelector('.road-table');
  const pick = board?.querySelector(`[data-node="${id}"]`);
  if (!pick || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
  if(run.phase==='battle'){
    // Bring the selected enemy print forward while the move is committed.
    // Hold its illuminated face if the network takes longer than the strike.
    const from=getComputedStyle(pick).transform;
    const center='translateY('+(board.clientHeight/2-pick.offsetTop-pick.offsetHeight/2)+'px)';
    board.classList.add('advancing','skirmish');
    pick.classList.add('chosen');
    const timing={duration:265,fill:'forwards',easing:'cubic-bezier(.18,.72,.32,1)'};
    pick.querySelector('.path-face').animate([
      {filter:'brightness(1)'},{filter:'brightness(1.32)',offset:.64},{filter:'brightness(1.04)'}
    ],timing);
    const strike=pick.animate([
      {transform:from},{transform:center+' rotateX(0deg) scale(1.09)',offset:.76},
      {transform:center+' scale(1.23)'}
    ],timing);
    await strike.finished.catch(()=>{});
    return;
  }
  const next = run.row===lastRow(run) ? [] : spread(run);
  const timing = {duration:560,fill:'forwards',easing:'cubic-bezier(.21,.66,.29,1)'};
  const field = board.querySelector('.road-field');
  for (const card of next.filter(c=>c.depth===2)) {
    field.insertAdjacentHTML('beforeend',tile(card,run,ui));
    const fresh=field.lastElementChild;
    fresh.style.setProperty('--depth',3);
    fresh.style.opacity=0;
  }
  const poses = Array.from(board.querySelectorAll('.path-slot'), el=>({
    el, from:getComputedStyle(el).transform, opacity:getComputedStyle(el).opacity,
    width:el.offsetWidth, to:next.find(c=>c.n.id===el.dataset.node)
  }));
  board.classList.add('advancing');
  const face = pick.querySelector('.path-face');
  const zoom = Math.max(board.clientWidth/pick.offsetWidth,board.clientHeight/pick.offsetHeight)*1.12;
  // Keep the disappearing side branches clear of the advancing cards.
  for (const {el,to} of poses) {
    if (el===pick) continue;
    el.classList.remove('connected','distant');
    if (to) {
      el.style.setProperty('--depth',to.depth);
      el.style.setProperty('--dx',to.dx);
      el.dataset.depth=to.depth;
    }
  }
  for (const {el,from,to,opacity,width} of poses) {
    if (el===pick) continue;
    if (to) {
      const ratio=width/el.offsetWidth;
      el.animate([{transform:from+' scaleX('+ratio+')',opacity},
        {transform:getComputedStyle(el).transform+' scaleX(1)',opacity:1}],timing);
    } else {
      const exit=el.dataset.depth==='0'?'translateY(65cqh)':
        'translateX('+(Number(el.dataset.col)<run.col?'-':'')+'72cqw)';
      el.animate([{transform:from},{transform:exit,opacity:0}],{...timing,duration:320});
    }
  }
  pick.classList.add('chosen');
  const middle = 'translateY('+(board.clientHeight/2-pick.offsetTop-pick.offsetHeight/2)+'px) rotateX(0deg)';
  const lift = pick.animate([
    {transform:poses.find(p=>p.el===pick).from,easing:'cubic-bezier(.24,.72,.33,1)'},
    {transform:middle,offset:0.49},
    {transform:middle+' scale(1.06)',offset:0.62,easing:'cubic-bezier(.55,.02,.85,.48)'},
    {transform:middle+' scale('+zoom+')'}
  ],{...timing,easing:'linear'});
  face.animate([{filter:'brightness(1)'},{filter:'brightness(1.6)',offset:0.28},
    {filter:'brightness(1.04)',offset:0.65},{filter:'brightness(.32)'}],{...timing,easing:'linear'});
  await lift.finished.catch(()=>{});
}
