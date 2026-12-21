import { mountTableLight } from './tableLight.mjs?v=2';
import { readProgress } from '../src/storage.mjs';
import { mountPassages } from './passage.mjs?v=2';
import { loungeNavGlyph } from '../source-reference/home/loungeNavGlyphs.mjs';
import { icon, decorate } from './icons.mjs?v=7';
import { C, STAGES, UNLOCKS } from '../src/catalog.mjs';
import { fresh, region, lastRow } from '../src/engine.mjs';
import { sound } from '../src/sound.mjs';
const $ = (s) => document.querySelector(s),
  body = document.body;
import { mountFriends } from './friends.mjs?v=13';
import {localize,label as translate} from './menuLocale.mjs';
if(new URLSearchParams(location.search).get('archive')==='local-guest-user'){
  $('.journal-foot').lastChild.textContent='このブラウザに自動保存';
}
document.documentElement.lang=localStorage.getItem('lore_lang')||'ja';
localize(document.body);
decorate(document);
const send = (action, userId) => parent.postMessage({type:'lore:client-action', action, userId},location.origin);
const friends = mountFriends(multiAction);
$('.top-up').onclick = () => $('#shard-info').showModal();
$('[data-action=shop]').innerHTML = loungeNavGlyph(5);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let state = fresh(),
  page = 'home',
  frame,

  notice,
  returnTo = 'home',
  renderedRevision;
const label = {
  solo: '回帰遊戯　/　Solo　人間の旅',
  resume: '回帰遊戯　/　Solo　人間の旅',
  collection: '回帰遊戯　/　保存庫',
  unlocks: '回帰遊戯　/　人間の解禁',
  battle: 'LORE　/　PvE',
  deck: 'LORE　/　デッキ',
  cards: 'LORE　/　カード図鑑',
  help: '遊び方',
  story: 'LORE　/　ストーリー',
};
const expedition = ['solo', 'resume', 'collection', 'unlocks'];
const active = () => !!state.run && state.run.phase !== 'closed';
const motion = $('#motion'),
  sounds = $('#sound');
sounds.checked = localStorage.getItem('client-sound') === 'yes';
motion.checked = localStorage.getItem('client-motion') !== 'off' && !reduce.matches;
const design = $('#design');
const requested = new URLSearchParams(location.search).get('design');
const preference = requested || localStorage.getItem('client-design');
design.value = ['2', '3'].includes(preference) ? preference : '4';
const passages = mountPassages($('#modes'));
const tableLight = mountTableLight($('#modes'));
const selection = $('#selection');
const choices = [...selection.querySelectorAll('button')];
const dualScene = () => design.value === '4';
function applyDesign() {
  // 双景 shares the illustrated destination pages with 選び手の卓.
  body.dataset.design = dualScene() ? '3' : design.value;
  body.classList.toggle('dual-scene', dualScene());
  for (const button of choices) {
    const journey = button.dataset.route === 'rebirth';
    button.className = dualScene() ? 'ticket ' + button.dataset.route : journey ? 'mode left' : 'mode right';
    button.setAttribute('aria-label', translate(dualScene()
      ? (journey ? '回帰遊戯' : 'LORE')
      : (journey ? '回帰遊戯（Solo / Co-op）' : 'LORE（PvP / PvE）')));
  }
}
applyDesign();
selection.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  choices.find((button) => button !== event.target)?.focus({ preventScroll: true });
});
design.onchange = () => {
  passages.stop();
  applyDesign();
  localStorage.setItem('client-design', design.value);
  const url = new URL(location.href);
  url.searchParams.set('design', design.value);
  history.replaceState({}, '', url);
  animate();
};
function animate() {
  if (!motion.checked || document.hidden) passages.stop();
  const enabled = motion.checked && !document.hidden && !frame;
  body.classList.toggle('calm', !motion.checked);
  tableLight(enabled && design.value === '3' && page === 'home');
  $('.glint').style.backgroundImage = enabled && design.value === '2' ? 'url(dual-records.gif)' : 'none';
}
motion.onchange = () => {
  localStorage.setItem('client-motion', motion.checked ? 'on' : 'off');
  animate();
};
sounds.onchange = () => {
  localStorage.setItem('client-sound', sounds.checked ? 'yes' : 'no');
  sound('click', !sounds.checked);
};
reduce.onchange = () => {
  motion.checked = !reduce.matches && localStorage.getItem('client-motion') !== 'off';
  animate();
};
document.addEventListener('visibilitychange', animate);
function toast(str) {
  clearTimeout(notice);
  $('#message').textContent = str;
  notice = setTimeout(() => ($('#message').textContent = ''), 4200);
}
let refreshId = 0;
async function refresh() {
  const id = ++refreshId;
  try {
    const progress = await readProgress();
    if (id !== refreshId) return;
    state = progress;
  } catch (error) {
    if (id !== refreshId) return;
    $('#progress').textContent = error.message;
    renderedRevision = undefined;
    toast(error.message);
    return;
  }
  if (renderedRevision === state.revision && $('#progress').children.length) return;
  renderedRevision = state.revision;
  const p = state.profile,
    r = active() ? state.run : null,
    stage = r ? region(r) : STAGES[0];
  const cards = [...new Set(r ? r.deck.map((c) => c.id) : p.lastLoadout)]
    .map((id) => C[id])
    .filter(Boolean)
    .slice(0, 4);
  $('#progress').innerHTML = `
 <div class="journal-title">${icon('map')}回帰遊戯</div>
 <button class="land" data-route="${r ? 'resume' : 'solo'}"><small>${r ? translate('続きから') + ' · ' + translate(stage.name) + ' ' + r.row + '/' + lastRow(r) + translate('段') : '人間の旅　·　第一境域'}</small><strong>${stage.title}</strong>${icon('chev')}</button>
 <div class="stats"><div><small>旅の回数</small><strong>${p.runs}<em>回</em></strong></div><div><small>人間ポイント</small><strong>${p.points}<em>pt</em></strong></div></div>
 <div class="journal-title">${icon('deck')}${r ? '旅のデッキ' : '出発時のデッキ'}</div>
 <div class="cards">${cards.map((c) => '<img src="/art/cards/' + c.art + '.webp" alt="' + c.name + '" title="' + c.name + '">').join('')}</div>
 <button class="row" data-route="collection">保存庫<span>${p.cards.length} ${translate('枚')}</span>${icon('chev')}</button>
 <button class="row" data-route="unlocks">人間の解禁<span>${p.unlocks.length} / ${UNLOCKS.length}</span>${icon('chev')}</button>
`;
  localize($('#progress'));
  if (page === 'rebirth') options(page);
}
// The signed-in LORE app owns PvP, the shop and account mutations.
let multi=false, entrance;
function openMulti(action='multi', userId) {
  multi=true;
  body.classList.add('in-multi');
  $('#mode-options').replaceChildren();
  clearTimeout(entrance);
  const show=()=>{
    body.classList.add('multi-ready');
    send(action,userId);
    report();
  };
  if(action==='multi'&&motion.checked&&!dualScene())entrance=setTimeout(show,630);
  else show();
}
function closeMulti(){
  clearTimeout(entrance);
  multi=false;
  body.classList.remove('in-multi','multi-ready');
  send('closed');
}
function multiAction(action,userId){
  if(frame?.contentWindow?.expeditionStatus?.busy)return toast('保存が終わるまでお待ちください。');
  if(!multi && !frame && action==='mail')return send(action);
  if(!multi){
    route('lore',action,userId);
    return;
  }
  if(!body.classList.contains('multi-ready'))return route('home');
  send(action,userId);
}
function report(){
  const width=$('#modes').getBoundingClientRect().width;
  const top=$('header').getBoundingClientRect().height;
  parent.postMessage({type:'lore:client-layout',width,top,overlay:body.classList.contains('opened')||!!$('dialog[open]')},location.origin);
}
window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin)return;
  if(e.data?.type==='lore:language'&&['ja','ko','en'].includes(e.data.lang)){
    document.documentElement.lang=e.data.lang;
    for (const element of document.querySelectorAll('#prefs,#journal,#shard-info,#mode-options,.subbar,#search-box,.wallet,#modes,.identity > button:not(.profile),header > .multi-back, #friends .rail-head'))localize(element);
    applyDesign();
    friends.redraw();
    if(page==='rebirth')options();
  }
  if(e.data?.type==='lore:account')friends.update(e.data);
  if(e.data?.type==='lore:home')route('home');
  if(e.data?.type==='lore:focus') {
    const target=$(e.data.action==='mail'?'[data-multi=mail]':'[data-action=settings]');
    target.focus({preventScroll:true});
  }
});
new ResizeObserver(report).observe($('#modes'));
new MutationObserver(report).observe(body,{attributes:true,subtree:true,attributeFilter:['open','class']});
window.addEventListener('resize',report);
function options() {
  $('#mode-options').innerHTML = `<p class="eyebrow">RETURN TO BIBLION</p>
    <h1>回帰遊戯</h1>
    <p class="intro">五つの境域を巡り、集めたカードで戦う。<br>持ち帰った記録は、次の旅へ。</p>
    <button class="option" data-route="solo"><b>Solo</b><span>人間の旅<small>${active()?'続きから ／ 最初から':'旅の編成を選ぶ'}</small></span>${icon('arrow')}</button>
    <button class="option" disabled><b>Co-op</b><span>協力プレイ<small>準備中</small></span>${icon('lock')}</button>
    <button class="link" data-action="journal">${icon('journal')}シーカー手帳${icon('chev')}</button>`;
  localize($('#mode-options'));
}
function frameLoaded(f, name) {
  if (frame !== f) return;
  const doc = f.contentDocument;
  if (expedition.includes(name)) {
    if (!f.contentWindow.expeditionStatus) {
      const ready = new MutationObserver(() => {
        if (f.contentWindow?.expeditionStatus) {
          ready.disconnect();
          frameLoaded(f, name);
        }
      });
      ready.observe(doc.body, { childList: true, subtree: true });
      setTimeout(() => ready.disconnect(), 15000);
      return;
    }
    const style = doc.createElement('style');
    style.textContent = `
    #app .chronicle .home-wordmark{display:none}
    #app .chronicle .title-top{justify-content:flex-end}
    @media(min-width:901px){#app .chronicle .title-top{height:72px;padding-right:78px}}
    #app>header .brand img,#app[data-view=camp]>header .brand{display:none}
    #app>header .brand{width:auto;font:500 12px 'Noto Sans JP',sans-serif;color:#ebd5ae;letter-spacing:.04em}
    #app>header .brand:before{content:'旅の拠点'}
    @media(min-width:901px){#app>header{padding-left:117px;padding-right:80px}}
    @media(max-width:900px){#app>header .brand{font-size:11px}#app[data-view=camp] .points{margin-left:auto}}
  `;
    doc.head.append(style);
    const target = doc.querySelector('[data-act="prepare"]');
    if (target?.disabled) toast('別のタブで旅を開いています。そちらを閉じてから、もう一度開いてください。');
    else if (name !== 'solo') doc.querySelector('[data-act="' + name + '"]:not(:disabled)')?.click();
  }
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && body.classList.contains('wide')) toggleWide();
  });
}
function toggleWide() {
  const wide = body.classList.toggle('wide');
  $('#full').title = wide ? '元の大きさに戻す' : '画面を広げる';
  $('#full').setAttribute('aria-label', $('#full').title);
}
function enter(name) {
  frame = document.createElement('iframe');
  frame.title = translate(label[name]);
  frame.allow = 'fullscreen';
  frame.src = '../?archive='+encodeURIComponent(new URLSearchParams(location.search).get('archive')||'guest');
  const target = frame;
  frame.onload = () => frameLoaded(target, name);
  $('#slot').replaceChildren(frame);
  $('#crumb').textContent = translate(label[name]);
  $('#leave').focus({ preventScroll: true });
}
function route(name,action='multi',userId) {
  clearTimeout(notice);
  $('#message').textContent = '';
  if (frame?.contentWindow?.expeditionStatus?.busy) {
    toast('保存が完了するまでお待ちください。');
    return;
  }
  if (frame && page === name) return;
  if (!['home', 'rebirth', 'lore', ...Object.keys(label)].includes(name)) return;
  passages.stop();
  document.querySelectorAll('.flying').forEach((el) => el.remove());
  const prev = page;
  if (multi) closeMulti();
  const play = !dualScene() && passages.enabled && motion.checked && !document.hidden;
  const entry = play && prev === 'home' && ['rebirth', 'lore'].includes(name) ? passages.capture(name) : null;
  const returning = play && name === 'home' && ['rebirth', 'lore'].includes(prev);
  if (label[name])
    returnTo = ['rebirth', 'lore'].includes(prev) ? prev : expedition.includes(name) ? 'rebirth' : 'home';
  if (frame) {
    frame.remove();
    frame = null;
  }
  if (body.classList.contains('wide')) toggleWide();
  friends.close();
  page = body.dataset.page = name;
  const inLobby = !label[name];
  body.classList.toggle('home-hud', inLobby);
  $('#lobby').hidden = !inLobby;
  $('#content').hidden = inLobby;
  $('.focus-pane').hidden = !['rebirth', 'lore'].includes(name);
  selection.inert = name !== 'home';
  body.classList.toggle('expedition', expedition.includes(name));
  if (!inLobby) enter(name);
  else {
    if (name !== 'home') {
      if (name === 'lore') openMulti(action,userId);
      else options(name);
      $('.multi-back').focus({ preventScroll: true });
      if (entry) passages.enter(entry);
      else if (!dualScene() && !passages.enabled && prev === 'home' && motion.checked) {
        const pane = $('#mode-options');
        pane.getAnimations().forEach((a) => a.cancel());
        const side = name === 'rebirth' ? -1 : 1;
        const table = design.value === '3';
        const face = $(side === -1 ? '.left .face' : '.right .face');
        if (table) {
          const bounds = face.getBoundingClientRect(),
            to = pane.getBoundingClientRect();
          const leaf = face.cloneNode();
          leaf.classList.add('flying');
          Object.assign(leaf.style, {
            width: face.offsetWidth + 'px',
            height: face.offsetHeight + 'px',
            left: bounds.x + (bounds.width - face.offsetWidth) / 2 + 'px',
            top: bounds.y + (bounds.height - face.offsetHeight) / 2 + 'px',
            backgroundPosition: getComputedStyle(face).backgroundPosition,
            backgroundSize: getComputedStyle(face).backgroundSize,
          });
          body.append(leaf);
          const dx = to.x + to.width / 2 - (bounds.x + bounds.width / 2),
            dy = to.y + to.height / 2 - (bounds.y + bounds.height / 2);
          const turn = leaf.animate(
            [
              { transform: 'perspective(1400px) rotate(' + side * 6 + 'deg)' },
              {
                transform:
                  'perspective(1400px) translate(' + dx + 'px,' + dy + 'px) rotateY(' + side * 90 + 'deg)',
              },
            ],
            { duration: 360, easing: 'cubic-bezier(.45,0,.82,.6)', fill: 'forwards' },
          );
          turn.onfinish = turn.oncancel = () => leaf.remove();
        }
        pane.animate(
          [
            {
              transform: 'perspective(1400px) rotateY(' + (table ? -side * 90 : side * 28) + 'deg)',
              opacity: 0,
            },
            { transform: 'perspective(1400px) rotateY(0deg)', opacity: 1 },
          ],
          {
            duration: 460,
            delay: table ? 355 : 30,
            easing: 'cubic-bezier(.17,.74,.22,1)',
            fill: 'backwards',
          },
        );
      }
    } else if (prev !== 'home')
      choices.find((button) => button.dataset.route === prev)?.focus({ preventScroll: true });
    if (returning) passages.returnToTable(prev);
    refresh();
  }
  animate();
  document.title = 'LORE ｜ ' + (label[name] || { home: 'プレイ', rebirth: '回帰遊戯', lore: 'LORE' }[name]);
}
function go(name) {
  if (name === page) return;
  if (!frame) return route(name);
  if (expedition.includes(page)) {
    if (frame.contentWindow.expeditionStatus?.busy) return toast('保存が終わるまでお待ちください。');
    return route(name);
  }
}
function back() {
  if (multi) return multiAction('leave');
  go(frame ? returnTo : 'home');
}
$('#leave').onclick = back;
$('#full').onclick = toggleWide;
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  sound(selection.contains(b) ? 'draw' : 'click', !sounds.checked);
  if (b.dataset.multi || b.dataset.route === 'help' || (multi && b.dataset.route === 'home')) {
    b.closest('dialog')?.close();
    multiAction(b.dataset.multi || (b.dataset.route === 'home' ? 'leave' : 'help'));
    return;
  }
  if (b.hasAttribute('data-close') || b.dataset.route) b.closest('dialog')?.close();
  if (b.dataset.route) go(b.dataset.route);
  if (b.dataset.action === 'shop') multiAction('shop');
  if (b.dataset.action === 'settings') $('#prefs').showModal();
  if (b.dataset.action === 'journal') {
    refresh();
    $('#journal').showModal();
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (body.classList.contains('wide')) toggleWide();
  else if (friends.escape()) return;
  else if (page !== 'home') back();
});
window.addEventListener('focus', () => {
  if (!frame) refresh();
});
route('home');

send('ready');
