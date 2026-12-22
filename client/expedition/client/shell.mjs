import { mountTableLight } from './tableLight.mjs?v=2';
import { startDualEntry } from './dualEntry.mjs';
import { mountPassages } from './passage.mjs?v=2';
import { loungeNavGlyph } from '../source-reference/home/loungeNavGlyphs.mjs';
import { decorate } from './icons.mjs?v=7';
import { sound } from '../src/sound.mjs';
const $ = (s) => document.querySelector(s),
  body = document.body;
import { mountFriends } from './friends.mjs?v=13';
import {localize,label as translate} from './menuLocale.mjs?v=3';
import { mountFeatures } from './features.mjs';
document.documentElement.lang=localStorage.getItem('lore_lang')||'ja';
localize(document.body);
decorate(document);
const send = (action, userId) => parent.postMessage({type:'lore:client-action', action, userId},location.origin);
const friends = mountFriends(multiAction);
$('.top-up').onclick = () => $('#shard-info').showModal();
$('[data-action=shop]').innerHTML = loungeNavGlyph(5);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let page = 'home', frame, notice, finishEntry;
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
const choices = [...selection.querySelectorAll('button[data-route]')];
const feature = $('.mode-feature');
const features = mountFeatures($('.feature-rail'), translate);
const dualScene = () => design.value === '4';
function applyDesign() {
  // 双景 shares the illustrated destination pages with 選び手の卓.
  body.dataset.design = dualScene() ? '3' : design.value;
  body.classList.toggle('dual-scene', dualScene());
  for (const button of choices) {
    const journey = button.dataset.route === 'rebirth';
    button.className = dualScene() ? 'ticket ' + button.dataset.route : journey ? 'mode left' : 'mode right';
    button.setAttribute('aria-label', translate(journey ? '回帰遊戯' : dualScene() ? '対戦' : 'LORE（PvP / PvE）'));
  }
}
applyDesign();
selection.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  event.preventDefault();
  if (event.target.closest('.feature-rail') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    features.step(event.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  const targets = dualScene() ? [...choices, feature] : choices;
  const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
  const next = (targets.indexOf(event.target.closest('.feature-rail') ? feature : event.target) + step + targets.length) % targets.length;
  targets[next].focus({ preventScroll: true });
});
design.onchange = () => {
  finishEntry?.();
  passages.stop();
  applyDesign();
  localStorage.setItem('client-design', design.value);
  const url = new URL(location.href);
  url.searchParams.set('design', design.value);
  history.replaceState({}, '', url);
  animate();
};
function animate() {
  if (!motion.checked || document.hidden) {
    finishEntry?.();
    passages.stop();
  }
  const enabled = motion.checked && !document.hidden && !frame;
  body.classList.toggle('calm', !motion.checked);
  features.sync(dualScene() && page === 'home', motion.checked && !reduce.matches);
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
// The signed-in LORE app owns PvP, the shop and account mutations.
let multi=false, entrance;
function openMulti(action='multi', userId) {
  multi=true;
  body.classList.add('in-multi');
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
  parent.postMessage({type:'lore:client-layout',width,top,homeHud:body.classList.contains('home-hud'),overlay:body.classList.contains('opened')||!!$('dialog[open]')},location.origin);
}
window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin)return;
  if(e.data?.type==='lore:language'&&['ja','ko','en'].includes(e.data.lang)){
    document.documentElement.lang=e.data.lang;
    for (const element of document.querySelectorAll('#prefs,#shard-info,.feature-info,.subbar,#search-box,.wallet,#modes,.identity > button:not(.profile),header > .multi-back, #friends .rail-head'))localize(element);
    applyDesign();
    features.localize();
    friends.redraw();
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
function frameLoaded(f) {
  if (frame !== f) return;
  const doc = f.contentDocument;
  if (!f.contentWindow.expeditionStatus) {
    const ready = new MutationObserver(() => {
      if (f.contentWindow?.expeditionStatus) {
        ready.disconnect();
        frameLoaded(f);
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
  #app>header .brand{width:auto;font:500 12px 'Noto Sans JP',sans-serif;color:var(--lore-paper);letter-spacing:.04em}
  #app>header .brand:before{content:'旅の拠点'}
  @media(min-width:901px){#app>header{padding-left:117px;padding-right:80px}}
  @media(max-width:900px){#app>header .brand{font-size:11px}#app[data-view=camp] .points{margin-left:auto}}
`;
  doc.head.append(style);
  const target = doc.querySelector('[data-act="prepare"]');
  if (target?.disabled) toast('別のタブで旅を開いています。そちらを閉じてから、もう一度開いてください。');
  doc.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && body.classList.contains('wide')) toggleWide();
  });
}
function toggleWide() {
  const wide = body.classList.toggle('wide');
  $('#full').title = wide ? '元の大きさに戻す' : '画面を広げる';
  $('#full').setAttribute('aria-label', $('#full').title);
}
function enterExpedition() {
  frame = document.createElement('iframe');
  frame.title = translate('回帰遊戯');
  frame.allow = 'fullscreen';
  frame.src = '../?archive='+encodeURIComponent(new URLSearchParams(location.search).get('archive')||'guest');
  const target = frame;
  frame.onload = () => frameLoaded(target);
  $('#slot').replaceChildren(frame);
  $('#crumb').textContent = frame.title;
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
  if (!['home', 'rebirth', 'lore'].includes(name)) return;
  passages.stop();
  document.querySelectorAll('.flying').forEach((el) => el.remove());
  finishEntry?.();
  const prev = page;
  const split = prev === 'home' && name !== 'home' && dualScene() && action === 'multi' &&
    motion.checked && !reduce.matches && !document.hidden &&
    (name === 'rebirth' || window.frameElement?.id === 'mode-client');
  if (multi) closeMulti();
  const play = !dualScene() && passages.enabled && motion.checked && !document.hidden;
  const entry = play && prev === 'home' && name === 'lore' ? passages.capture(name) : null;
  const returning = play && name === 'home' && prev === 'lore';
  if (frame) {
    frame.remove();
    frame = null;
  }
  if (body.classList.contains('wide')) toggleWide();
  friends.close();
  page = name;
  if (split) {
    body.dataset.split = name;
    // Keep the full-size, transparent iframe over the native match menu.
    if (name === 'lore') window.frameElement.setAttribute('data-split', '');
    for (const el of [$('header'), $('#lobby'), $('#content')]) el.inert = true;
  } else body.dataset.page = name;
  // The expedition owns its HOME and save loading. Only LORE uses the lobby pane.
  const inLobby = name !== 'rebirth';
  body.classList.toggle('home-hud', inLobby || split);
  $('#lobby').hidden = !inLobby && !split;
  $('#content').hidden = inLobby;
  $('.focus-pane').hidden = name !== 'lore';
  selection.inert = name !== 'home';
  body.classList.toggle('expedition', !inLobby);
  if (!inLobby) enterExpedition();
  else {
    if (name === 'lore') {
      openMulti(action,userId);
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
  }
  if (split) {
    finishEntry = startDualEntry(name, frame, () => {
      finishEntry = undefined;
      body.dataset.page = name;
      delete body.dataset.split;
      window.frameElement?.removeAttribute('data-split');
      body.classList.toggle('home-hud', inLobby);
      $('#lobby').hidden = !inLobby;
      for (const el of [$('header'), $('#lobby'), $('#content')]) el.inert = false;
      $(inLobby ? '.multi-back' : '#leave').focus({ preventScroll: true });
    });
  }
  animate();
  document.title = 'LORE ｜ ' + { home: 'プレイ', rebirth: translate('回帰遊戯'), lore: 'LORE' }[name];
}
function back() {
  if (multi) return multiAction('leave');
  route('home');
}
$('#leave').onclick = back;
$('#full').onclick = toggleWide;
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  sound(choices.includes(b) ? 'draw' : 'click', !sounds.checked);
  if (b.dataset.multi || b.dataset.route === 'help' || (multi && b.dataset.route === 'home')) {
    b.closest('dialog')?.close();
    multiAction(b.dataset.multi || (b.dataset.route === 'home' ? 'leave' : 'help'));
    return;
  }
  if (b.hasAttribute('data-close') || b.dataset.route) b.closest('dialog')?.close();
  if (b.dataset.route && b.dataset.route !== page) route(b.dataset.route);
  if (b.dataset.action === 'shop') multiAction('shop');
  if (b.dataset.action === 'settings') $('#prefs').showModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (finishEntry) { finishEntry(); return; }
  if (body.classList.contains('wide')) toggleWide();
  else if (friends.escape()) return;
  else if (page !== 'home') back();
});

route('home');

send('ready');
