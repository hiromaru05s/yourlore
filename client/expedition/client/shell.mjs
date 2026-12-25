import { loungeNavGlyph } from '../source-reference/home/loungeNavGlyphs.mjs';
import { decorate } from './icons.mjs?v=7';
import { sound } from '../src/sound.mjs?v=31';
const $ = (s) => document.querySelector(s),
  body = document.body;
import { mountFriends } from './friends.mjs?v=13';
import { localize } from './menuLocale.mjs?v=3';
if (window === parent) location.replace('/');
document.documentElement.lang=localStorage.getItem('lore_lang')||'ja';
localize(document.body);
decorate(document);
const send = (action, userId) => parent.postMessage({type:'lore:client-action', action, userId},location.origin);
const friends = mountFriends(send);
$('.top-up').onclick = () => $('#shard-info').showModal();
$('[data-action=shop]').innerHTML = loungeNavGlyph(5);
let volume = 0;
const sounds = $('#sound');
sounds.checked = localStorage.getItem('client-sound') === 'yes';
sounds.onchange = () => {
  localStorage.setItem('client-sound', sounds.checked ? 'yes' : 'no');
  sound('click', !sounds.checked, volume);
};
function report(){
  const width=$('#modes').getBoundingClientRect().width;
  const top=$('header').getBoundingClientRect().height;
  parent.postMessage({type:'lore:client-layout',width,top,homeHud:body.classList.contains('home-hud'),overlay:body.classList.contains('opened')||!!$('dialog[open]')},location.origin);
}
window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin)return;
  if(e.data?.type==='lore:volume' && Number.isFinite(e.data.volume)) volume=Math.max(0,Math.min(1,e.data.volume));
  if(e.data?.type==='lore:language'&&['ja','ko','en'].includes(e.data.lang)){
    document.documentElement.lang=e.data.lang;
    for (const element of document.querySelectorAll('#prefs,#shard-info,#search-box,.wallet,.identity > button:not(.profile),header > .multi-back, #friends .rail-head'))localize(element);
    friends.redraw();
  }
  if(e.data?.type==='lore:account')friends.update(e.data);
  if(e.data?.type==='lore:focus') {
    const target=$(e.data.action==='mail'?'[data-multi=mail]':'[data-action=settings]');
    target.focus({preventScroll:true});
  }
});
new ResizeObserver(report).observe($('#modes'));
new MutationObserver(report).observe(body,{attributes:true,subtree:true,attributeFilter:['open','class']});
window.addEventListener('resize',report);
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  // HOME has already sounded the forwarded settings / shard action.
  if (e.isTrusted || !b.matches('[data-action=settings], .top-up')) sound('click', !sounds.checked, volume);
  if (b.hasAttribute('data-close') || b.dataset.multi) b.closest('dialog')?.close();
  if (b.dataset.multi) send(b.dataset.multi);
  if (b.dataset.action === 'shop') send('shop');
  if (b.dataset.action === 'settings') $('#prefs').showModal();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('dialog[open]') && !friends.escape()) send('leave');
});

send('ready');
report();
