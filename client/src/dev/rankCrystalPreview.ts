import '../styles/duel-opening.css';
import '../styles/popupSilver.css';
import '../styles/porcelain.css';
import './rankCrystalPreview.css';
import { playDuelOpening } from '../ui/duelOpeningDirector';
import { animateDraw } from '../ui/anim';
import { winModal, closeOverlay } from '../ui/modal';
import { RankPresentation } from '../ui/rankPresentation';
import { rankEmblem } from '../ui/rankEmblem';
import { revealEmblem, CRYSTAL_REVEAL_MS } from '../ui/rankEmblemMotion';
import { tierLabel } from '../ui/tier';
import { tierOf, type RankChange } from '../shared/rank';

type Scene = 'opening' | 'still' | 'result' | 'detail' | 'slow' | 'board';
export function mountCrystalPreview(samples: Record<string, {winner: number | null; change: RankChange}>) {
  const params = new URLSearchParams(location.search);
  const bar = document.createElement('nav');
  bar.className = 'crystal-controls';
  bar.ariaLabel = '晶刃のプレビュー';
  const picker = document.createElement('select');
  picker.ariaLabel = 'ランク変動';
  const cases = {bronze:'ブロンズ昇格', silver:'シルバー昇格', promotion:'ゴールド昇格',
    platinum:'プラチナ昇格', diamond:'ダイヤモンド昇格', master:'マスター昇格', gm:'GM昇格',
    win:'勝利・維持', defeat:'敗北・維持', draw:'引き分け', demotion:'シルバー降格', gmExit:'GM降格'};
  for (const [id, label] of Object.entries(cases)) picker.add(new Option(label, id));
  picker.value = params.get('scenario') || 'gm';
  if (!picker.value) picker.value = 'gm';
  bar.append(picker);
  const scenes:Record<Scene, string> = {opening:'対戦開始', still:'紹介で停止', result:'勝敗・昇格', detail:'紋章拡大', slow:'0.5×', board:'盤面'};
  let scene: Scene = 'result';
  for (const [key, title] of Object.entries(scenes)) {
    const b = document.createElement('button');
    b.textContent = title;
    b.dataset.scene = key;
    b.onclick = () => play(key as Scene);
    bar.append(b);
  }
  const stage = document.createElement('section');
  stage.className = 'crystal-detail';
  let opening: AbortController | undefined;
  let rank: RankPresentation | undefined;
  let raf = 0;
  function clear() {
    opening?.abort();
    rank?.destroy();
    cancelAnimationFrame(raf);
    stage.remove();
    document.body.append(bar);
    closeOverlay();
  }
  function play(key: Scene) {
    clear();
    scene = key;
    const url = new URL(location.href);
    url.searchParams.set('scene', key);
    url.searchParams.set('scenario', picker.value);
    history.replaceState(null, '', url);
    for (const b of bar.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.scene === key));
    const {change, winner} = samples[picker.value];
    const before = change.tierBefore ?? tierOf(change.before);
    const after = change.tierAfter ?? tierOf(change.after);
    if (key === 'board') return;
    if (key === 'opening' || key === 'still') {
      opening = new AbortController();
      const signal = opening.signal;
      void playDuelOpening({
        root:document.querySelector('#app')!, firstIsMe:true, ranked:true, signal,
        me:{name:'シーカー', avatar:'SEEKER_BLUE', level:24, rating:{tier:before, mmr:change.before}},
        opp:{name:'レイ', avatar:'SEEKER_RED', level:37, rating:{tier:after, mmr:change.after}},
        sampleMs:key === 'still' ? 1260 : undefined,
        onDeal:async signal => {await Promise.all([animateDraw(document.getElementById('hand'),3,'me',{signal}),animateDraw(document.getElementById('oppHand'),3,'opp',{signal})]);},
      }).then(() => {if (!signal.aborted) play('board');});
    } else if (key === 'result') {
      winModal(winner === null ? null : winner === 0, '', () => play('result'), () => play('board'), () => play('board'));
      rank = new RankPresentation();
      rank.set(change);
      rank.mount(document.querySelector('#winRankDelta')!);
      document.querySelector('.result-ceremony')!.append(bar);
    } else {
      stage.innerHTML = `<div class="rank-medal"><div class="rank-old">${rankEmblem(before)}</div><div class="rank-new">${rankEmblem(after)}</div></div><p>${tierLabel(before)}　→　${tierLabel(after)}</p>`;
      document.body.append(stage);
      const prev = stage.querySelector<HTMLElement>('.rank-old')!;
      const next = stage.querySelector<HTMLElement>('.rank-new')!;
      const start = performance.now();
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function draw(now:number) {
        const ms = reduced ? CRYSTAL_REVEAL_MS : Math.max(0, (now-start)*(key==='slow'?.5:1)-480);
        if (before !== after) revealEmblem(prev, next, ms, change.after < change.before);
        if (ms < CRYSTAL_REVEAL_MS && before !== after) raf=requestAnimationFrame(draw);
      }
      draw(start);
    }
  }
  picker.onchange = () => play(scene === 'board' ? 'result' : scene);
  const first = params.get('scene') || 'result';
  play(Object.hasOwn(scenes, first) ? first as Scene : 'result');
  window.addEventListener('pagehide', clear, {once:true});
}
