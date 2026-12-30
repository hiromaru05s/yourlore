import type { App } from '../../router';
import { getLang, esc, cardName } from '../../i18n';
import { loungeText as L } from '../loungeText';
import { BOOK_CHAPTERS, BOOK_PAGES, bookReference, bookStorageKey } from '../../shared/seekerBook';
import { DB, STARTERS } from '../../shared/cards';
import { zoomCard } from '../cardInspection';
import { closeMark } from '../inspectionClose';
import { artUrl } from '../cardArt';
import { sigil } from './sigil';
import { glyphs } from './flash/type';
import { folioMarks } from './navPlates';
import css from './howToPlay.css?inline';

const arrow =
  '<svg aria-hidden="true" class="arrow" viewBox="0 0 40 18"><path fill="currentColor" d="M0 8h29l-5-7h4L40 9 26 17h-4l7-7H0Z"/></svg>';
const search =
  '<svg aria-hidden="true" viewBox="0 0 32 32" stroke="currentColor" stroke-width="3.4" fill="none"><circle cx="13" cy="13" r="9"/><path d="M20 20 29 29"/></svg>';
const num = (n: number) => String(n).padStart(2, '0');
function titleArt() {
  let x = 17;
  const paths = [...'GUIDE'].map((letter) => {
    const [w, path] = glyphs[letter];
    const d = `<path transform="translate(${x})" d="${path}"/>`;
    x += w + 6;
    return d;
  });
  return `<svg class="word" aria-hidden="true" viewBox="0 0 ${x} 112"><g transform="skewX(-8)" fill="currentColor" fill-rule="evenodd">${paths.join('')}</g></svg>`;
}

export function openGuide(app: App, frame: HTMLIFrameElement, onClose: () => void) {
  if (document.getElementById('guide-page')) return;
  const lang = getLang();
  const title = L('遊び方', 'How to play', '게임 방법');
  const rules = L('ルール総覧', 'Rule index', '규칙 총람');
  const sections = [
    {
      id: 'play',
      icon: 'swords',
      art: 'normal',
      en: 'TUTORIAL',
      title: L('デュエルの基本', 'Duel basics', '듀얼의 기본'),
      text: L(
        '召喚・攻撃・購入を<wbr>盤面で練習する',
        'Practice summoning, attacking and buying',
        '소환·공격·구매를 연습해요',
      ),
    },
    {
      id: 'deck',
      icon: 'collection',
      art: 'bag',
      en: 'DECK BUILDING',
      title: L('デッキ作りの実習', 'Deck building', '덱 만들기 실습'),
      text: L(
        'スターターを集めて<wbr>デッキを組む',
        'Collect starters and build your deck',
        '스타터를 모아 덱을 만들어요',
      ),
    },
    {
      id: 'book',
      icon: 'story',
      art: 'achievements',
      en: 'HANDBOOK',
      title: L('シーカー修練書', 'Seeker’s Companion', '시커 수련서'),
      text: L(
        '章ごとに詳しい<wbr>ルールを読む',
        'Explore the rules chapter by chapter',
        '각 장에서 규칙을 살펴봐요',
      ),
    },
  ];
  const host = document.createElement('section');
  host.id = 'guide-page';
  host.lang = lang;
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', title);
  const root = host.attachShadow({ mode: 'open' });
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  root.innerHTML = `<style>${css}</style><main class="gallery">
    <div class="stage"></div>
    <button class="close" data-go="close" aria-label="${L('閉じる', 'Close', '닫기')}">${closeMark}</button>
  </main>`;
  // Keep the current screen mounted, including unsaved edits and scroll position.
  const stage = $('.stage');
  const inactive = [
    app.root,
    frame.parentElement,
    document.querySelector<HTMLElement>('#mode-client'),
    document.querySelector<HTMLElement>('.home-shortcuts'),
  ].filter((e): e is HTMLElement => !!e && !e.inert);

  function dismiss() {
    if (!host.isConnected) return;
    host.remove();
    onClose();
    inactive.forEach((e) => (e.inert = false));
    frame.contentDocument?.querySelector<HTMLButtonElement>('[data-a=system]')?.focus({ preventScroll: true });
  }
  const key = bookStorageKey(app.user?.id);
  let page = 0;
  try {
    const saved = localStorage.getItem(key);
    page = Math.max(
      0,
      BOOK_PAGES.findIndex((p) => p.id === saved && p.chapter !== 'reference'),
    );
  } catch {}
  let view = 'menu',
    returnView = 'menu';
  const indexButton = `<button class="lookup" data-go="rules">${search}${rules}</button>`;
  const logo = `<div class="headline">${titleArt()}<h1>${title}</h1></div>`;
  const back = `<button class="back" data-go="back">${arrow}${L('戻る', 'Back', '뒤로')}</button>`;
  function menu() {
    view = 'menu';
    stage.className = 'stage lobby';
    stage.innerHTML = `<section class="paper">
        <header>${logo}${indexButton}</header>
        <div class="choices">${sections
          .map(
            (s, i) => `
          <button class="choice" data-go="${s.id}">
            <img src="/art/home/flash/${s.art}.webp" alt="">
            <span class="number">${num(i + 1)}</span>
            <span class="caption"><i>${sigil(s.icon)}</i>
              <span class="info"><small>${s.en}</small><strong>${s.title}</strong><span>${s.text}</span></span>
              ${arrow}
            </span>
          </button>`,
          )
          .join('')}</div>
        ${folioMarks}
      </section>`;
    host.focus({ preventScroll: true });
  }
  function book(n: number, save = true) {
    if (n === BOOK_PAGES.length - 1) return reference();
    if (!BOOK_PAGES[n]) return;
    view = 'book';
    page = n;
    const current = BOOK_PAGES[n];
    if (save)
      try {
        localStorage.setItem(key, current.id);
      } catch {}
    const chapter = BOOK_CHAPTERS.findIndex((c) => c.id === current.chapter);
    const card = DB[current.art] ?? STARTERS[current.art];
    const name = card ? esc(cardName({ ...card, uid: 'guide' })) : '';
    stage.className = 'stage volume';
    stage.innerHTML = `
      <header>${back}
        <div class="links">${sections
          .slice(0, 2)
          .map((s) => `<button data-go="${s.id}">${sigil(s.icon)}${s.title}</button>`)
          .join('')}${indexButton}</div>
      </header>
      <div class="spread">
        <nav aria-label="${sections[2].title}"><h2>${sigil('story')}${sections[2].title}</h2>
          ${BOOK_CHAPTERS.slice(0, -1)
            .map(
              (c, i) =>
                `<button data-go="chapter" data-index="${i}" ${i === chapter ? 'aria-current="page"' : ''}><b>${num(i + 1)}</b>${esc(c.title[lang])}</button>`,
            )
            .join('')}
        </nav>
        <article class="paper">
          <div class="running"><span>CHAPTER　${num(chapter + 1)}</span> ${esc(BOOK_CHAPTERS[chapter].title[lang])}</div>
          <div class="reading">
            ${card ? `<button class="art" data-go="inspect" data-id="${card.id}"><img src="${artUrl.full(card.id)}" alt=""><span>${name} ${search}</span></button>` : ''}
            <div class="prose" tabindex="0">
              <h2 tabindex="-1">${esc(current.title[lang]).replace('9枚から。', '<span style="white-space:nowrap">9枚から。</span>')}</h2>
              ${current.figure ? `<strong>${esc(current.figure[lang])}</strong>` : ''}
              ${current.body[lang]
                .split('\n')
                .map((t) => `<p>${esc(t)}</p>`)
                .join('')}
              ${current.route ? `<button class="route" data-go="${current.route === 'shop' ? 'shop' : 'builder'}">${current.route === 'shop' ? L('ショップを開く', 'Open shop', '상점 열기') : L('デッキを開く', 'Open deck', '덱 열기')} ${arrow}</button>` : ''}
            </div>
          </div>
          <footer><button data-go="prev" ${page === 0 ? 'disabled' : ''}>${arrow}${L('前へ', 'Previous', '이전')}</button>
          <span>${num(page + 1)} <small>/ ${BOOK_PAGES.length - 1}</small></span>
          <button data-go="next">${page === BOOK_PAGES.length - 2 ? rules : L('次へ', 'Next', '다음')}${arrow}</button></footer>
          ${folioMarks}
        </article>
      </div>`;
    $('nav [aria-current]').scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('.prose h2').focus({ preventScroll: true });
  }
  function reference() {
    returnView = view;
    view = 'rules';
    const entries = bookReference(lang);
    const kinds: Record<string, string> = {
      rules: L('共通ルール', 'Rules', '공통 규칙'),
      passives: L('パッシブ', 'Passives', '패시브'),
      tribes: L('種族', 'Tribes', '종족'),
      cards: L('カード', 'Cards', '카드'),
    };
    const placeholder = L('用語・カード名・効果を検索', 'Find a rule, card or effect', '용어·카드명·효과 검색');
    stage.className = 'stage reference';
    stage.innerHTML = `<header>${back}<h1>${rules}</h1></header>
      <article class="paper">
        <div class="tools"><label>${search}<input type="search" aria-label="${placeholder}" placeholder="${placeholder}"></label>
        <select aria-label="${L('分類', 'Category', '분류')}"><option value="">${L('すべて', 'All', '전체')}</option>${Object.entries(
          kinds,
        )
          .map(([k, v]) => `<option value="${k}">${v}</option>`)
          .join('')}</select></div>
        <div class="matches"></div>${folioMarks}
      </article>`;
    const input = $<HTMLInputElement>('input'),
      select = $<HTMLSelectElement>('select');
    const norm = (s: string) => s.normalize('NFKC').toLowerCase().trim();
    function filter() {
      const q = norm(input.value);
      const list = $('.matches');
      list.innerHTML =
        entries
          .filter(
            (e) =>
              (!select.value || select.value === e.kind) &&
              (!q || norm([e.title, ...e.body].join(' ')).includes(q)),
          )
          .map(
            (e) => `<details><summary><small>${kinds[e.kind]}</small>${esc(e.title)}</summary>
          ${e.body.map((t) => `<p>${esc(t)}</p>`).join('')}
          ${e.cardId ? `<button class="route" data-go="inspect" data-id="${esc(e.cardId)}">${L('カード詳細', 'Card details', '카드 상세')}${arrow}</button>` : ''}</details>`,
          )
          .join('') ||
        `<p role="status">${L('該当する項目がありません。', 'No results found.', '검색 결과가 없어요.')}</p>`;
      list.scrollTop = 0;
    }
    input.oninput = filter;
    select.onchange = filter;
    filter();
    input.focus();
  }
  function previous() {
    if (view === 'rules' && returnView === 'book') book(page, false);
    else if (view !== 'menu') menu();
    else dismiss();
  }
  root.addEventListener('click', (event) => {
    const b = (event.target as Element).closest<HTMLElement>('[data-go]');
    if (!b) return;
    switch (b.dataset.go) {
      case 'close':
        dismiss();
        break;
      case 'back':
        previous();
        break;
      case 'play':
        dismiss();
        app.tutorialPart(0);
        break;
      case 'deck':
        dismiss();
        app.onboarding();
        break;
      case 'shop':
        dismiss();
        app.shop();
        break;
      case 'builder':
        dismiss();
        app.deck();
        break;
      case 'book':
        book(page, false);
        break;
      case 'rules':
        reference();
        break;
      case 'prev':
        book(page - 1);
        break;
      case 'next':
        book(page + 1);
        break;
      case 'chapter':
        book(BOOK_PAGES.findIndex((p) => p.chapter === BOOK_CHAPTERS[Number(b.dataset.index)].id));
        break;
      case 'inspect': {
        const card = DB[b.dataset.id!] ?? STARTERS[b.dataset.id!];
        if (card) {
          host.onfocus = () => {
            host.onfocus = null;
            b.focus({ preventScroll: true });
          };
          zoomCard({ ...card, uid: 'guide' });
        }
      }
    }
  });
  host.tabIndex = -1;
  host.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Tab') {
      const controls = [
        ...root.querySelectorAll<HTMLElement>('button:enabled, input, select, summary, [tabindex="0"]'),
      ].filter((el) => el.getClientRects().length);
      const first = controls[0],
        last = controls.at(-1);
      if (e.shiftKey && (!root.activeElement || root.activeElement === first)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && root.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      previous();
    }
    if (view === 'book' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      book(page + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  inactive.forEach((e) => (e.inert = true));
  document.body.append(host);
  menu();
  return dismiss;
}
