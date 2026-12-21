import {label as translate} from './menuLocale.mjs';
import { mountRails } from './rails.mjs?v=4';
const $ = (s) => document.querySelector(s);
const norm = (s) => s.normalize('NFKC').trim().toLocaleLowerCase('ja');
function portrait(friend) {
  const el = document.createElement('span');
  el.className = 'friend-avatar';
  if (friend.avatar) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = friend.avatar;
    el.append(img);
  } else {
    const initial = document.createElement('span');
    initial.className = 'initial';
    initial.textContent = Array.from(friend.name)[0].toUpperCase();
    el.append(initial);
  }
  return el;
}
export function mountFriends(navigate) {
  let all=[];
  const list = $('#friend-list'),
    query = $('#query'),
    toggle = $('#friends-toggle'),
    panel = $('#friends'),
    search = $('#search-box');
  function showUser(friend) { close();navigate('profile',friend?.userId); }
  function makeRow(friend) {
    const row = document.createElement('button');
    row.className = 'friend';
    row.dataset.status = friend.local
      ? 'local'
      : !friend.online
        ? 'offline'
        : friend.status === 'オンライン'
          ? 'online'
          : friend.status === '離席中'
            ? 'away'
            : 'playing';
    const copy = document.createElement('span'),
      n = document.createElement('b'),
      status = document.createElement('small');
    const label = document.createElement('span'),
      tag = document.createElement('span');
    label.textContent = friend.name;
    tag.className = 'tag';
    tag.textContent = friend.id.slice(friend.name.length);
    n.append(label, tag);
    status.textContent = translate(friend.status);
    copy.append(n, status);
    row.append(portrait(friend), copy);
    row.onclick = () => showUser(friend);
    row.title = friend.id + '　' + friend.status;
    return row;
  }
  const rails = mountRails(render, makeRow);
  function render() {
    const q = norm(query.value);
    const visible = all.filter((f) => norm(f.id).includes(q));
    $('#friend-count').textContent = q ? visible.length + ' / ' + all.length : all.length;
    list.replaceChildren();
    if (!rails.draw(visible))
      for (const [label, filter] of [
        ['追加済み', (f) => f.local],
        ['オンライン', (f) => f.online],
        ['オフライン', (f) => !f.local && !f.online],
      ]) {
        const group = visible.filter(filter);
        if (!group.length) continue;
        const section = document.createElement('details');
        section.open = true;
        const title = document.createElement('summary');
        title.textContent = translate(label) + '　' + group.length;
        section.append(title);
        for (const friend of group) {
          const row = makeRow(friend);
          section.append(row);
        }
        list.append(section);
      }
    if (!visible.length) {
      const note = document.createElement('p');
      note.textContent = translate(q?'一致するフレンドがいません':'フレンドを追加するとここに表示されます');
      list.append(note);
    }
    list.scrollTop = 0;
  }
  function setSearch(open) {
    search.hidden = !open;
    $('#find').setAttribute('aria-expanded', String(open));
    if (open) query.focus();
    else {
      query.value = '';
      render();
    }
  }
  const compactFriends = matchMedia('(max-width:850px)');
  function close() {
    if (compactFriends.matches && !search.hidden) setSearch(false);
    const opened = document.body.classList.contains('opened');
    document.body.classList.remove('opened');
    $('#modes').inert = false;
    toggle.setAttribute('aria-expanded', 'false');
    if (opened) { render(); toggle.focus({ preventScroll: true }); }
  }
  toggle.onclick = () => {
    if (document.body.classList.contains('opened')) return close();
    document.body.classList.add('opened');
    render();
    toggle.setAttribute('aria-expanded', 'true');
    $('#modes').inert = true;
    $('#hide-friends').focus();
  };
  $('#hide-friends').onclick = close;
  document.addEventListener('pointerdown', (e) => {
    if (
      document.body.classList.contains('opened') &&
      !document.querySelector('dialog[open]') &&
      !e.target.closest('#friends,#friends-toggle')
    ) {
      close();
    }
  });
  compactFriends.onchange = () => { if (document.body.classList.contains('home-hud')) close(); };
  matchMedia("(max-width:759px),(max-width:900px) and (max-height:599px)").onchange=close;
  $('.profile').onclick=()=>showUser();
  $('#invite').onclick=()=>{close();navigate('friends');};
  $('#find').onclick=()=>setSearch(search.hidden);
  query.oninput=render;
  render();
  return {
    redraw:render,
    update(data){
      if(data.contacts){
        $('#invite').toggleAttribute('data-pending',data.pending>0);
        $('#invite').title=translate('フレンド追加')+(data.pending?' ('+data.pending+')':'');
        all=data.contacts;
        render();
      }
      if(!data.user)return;
      const u=data.user;
      $('#display-name').textContent=u.name;
      $('#own-tag').textContent=u.tag;
      $('.profile').title=u.name+u.tag;
      $('.who small').textContent='Lv. '+u.level;
      const xp=u.max?'MAX':u.progress+' / '+u.required+' EXP';
      $('.xp-value').textContent=xp;
      $('.xp-track').style.setProperty('--progress', (u.max?100:u.progress/u.required*100)+'%');
      $('.profile').setAttribute('aria-label',translate('プロフィール')+' '+u.name+' Lv. '+u.level+' '+xp);
      $('.portrait').style.backgroundImage='url("'+u.avatar+'")';
      $('#blue').textContent=u.credits.toLocaleString('ja-JP');
      $('.balance.orange b').textContent=(u.orange??0).toLocaleString('ja-JP');
    },
    close,
    escape() {
      if (!search.hidden && panel.contains(document.activeElement)) {
        setSearch(false);
        $('#find').focus();
        return true;
      }
      if (document.body.classList.contains('opened')) {
        close();
        return true;
      }
      return false;
    },
  };
}
