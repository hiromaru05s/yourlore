import '../styles/cardInspection.css';
import { cardName, cardText, getLang } from '../i18n';
import { cardDisplayType } from '../shared/cardPresentation';
import { playCost } from '../shared/cardStats';
import { CARD_RULE_GLOSSARY, glossaryParagraphs } from '../shared/cardRuleGlossary';
import type { CardInst } from '../shared/types';
import { folioMarks } from './nocturne/navPlates';
import { starPath } from './nocturne/dial';
import { silverTypeMark } from './silverCard';
import { floatCard } from './inspectionTilt';

function node<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = text;
  return el;
}
function label(ja: string, ko: string, en: string) {
  return { ja, ko, en }[getLang()];
}
function stats(c: CardInst) {
  const values = node('div', 'values');
  function stat(title: string, n: number | undefined, icon: string, short = title) {
    if (n === undefined) return;
    const row = node('div', 'stat');
    row.dataset.short = short;
    const mark = node('i', '');
    mark.innerHTML = icon;
    const img = mark.querySelector('img');
    if (img) mark.style.setProperty('--shape', 'url(' + img.getAttribute('src') + ')');
    row.append(mark, title, node('strong', '', String(n)));
    values.append(row);
  }
  const pc = playCost(c),
    star = `<svg viewBox="0 0 40 40" aria-hidden="true" class="glyph"><path fill-rule="evenodd" fill="currentColor" d="${starPath}"/></svg>`;
  if (pc === c.cost) stat(label('コスト', '비용', 'Cost'), c.cost, star);
  else {
    stat(label('購入コスト', '구매 비용', 'Buy cost'), c.cost, star, label('購入', '구매', 'Buy'));
    stat(label('発動コスト', '발동 비용', 'Play cost'), pc, star, label('発動', '발동', 'Play'));
  }
  if (c.t === 'mon') {
    stat(label('攻撃力', '공격력', 'ATK'), c.atk, '<img alt="" src="/art/biblion/moon/attack.svg">');
    stat(label('体力', '체력', 'HP'), c.def, '<img alt="" src="/art/biblion/moon/health.svg">');
  }
  values.classList.add('count' + values.childElementCount);
  return values;
}
const closeMark = `<svg class="seal-D" viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">
 <path d="M6 8 16 10 32 27 48 10 58 8 36.6 32 58 56 48 54 32 37 16 54 6 56 27.4 32Z"/>
 <path d="M4 14 24 33 4 50 21 33ZM60 14 40 33 60 50 43 33Z" fill="#417998"/>
 <path transform="translate(25.5 25.5) scale(.325)" fill="white" d="${starPath}"/></svg>`;

export function mountInspectionSheet(
  wrap: HTMLElement,
  c: CardInst,
  details: HTMLElement,
  face: HTMLElement,
  type: HTMLElement,
  close: HTMLButtonElement,
  back: HTMLButtonElement | null,
  resume: HTMLButtonElement,
  dismissPreview: () => void,
) {
  const lang = getLang();
  wrap.lang = lang;
  wrap.classList.add('inspection-sheet');
  wrap.innerHTML =
    '<div class="pane"><div class="glass"></div><div class="reflection"></div><div class="ground"><div class="aerial"></div><div class="shadow"></div></div></div><div class="sheet"></div>' +
    folioMarks;
  const stage = node('div', 'stage3d');
  stage.innerHTML =
    '<div class="print zoom-card-stage"><div class="thickness"></div><div class="rim"></div><div class="coating"><div class="foil"></div></div></div>';
  face.inert = true;
  stage.querySelector('.print')!.prepend(face);
  const article = node('article', '');
  const header = node('header', '');
  const meta = node('div', 'meta'),
    kind = node('div', 'kind');
  kind.innerHTML = silverTypeMark(cardDisplayType(c)).innerHTML;
  kind.append(type);
  const title = node('div', 'name');
  const n = cardName(c);
  title.append(node('h1', n.length > 10 ? 'long' : n.length > 6 ? 'mid' : '', n));
  if (c.nameEn && c.nameEn !== n && lang !== 'en') {
    const english = node('span', '', c.nameEn);
    english.lang = 'en';
    title.append(english);
  }
  meta.append(kind, title, stats(c));
  header.append(meta);
  const powers = node('div', 'powers');
  for (const chip of details.querySelectorAll<HTMLElement>('.card-key-label[data-ability-group="owned"]')) {
    const group = chip.closest('.card-key-group');
    chip.classList.add('power');
    chip.lastElementChild?.classList.add('skillname');
    powers.append(chip);
    if (!group?.querySelector('button')) group?.remove();
  }
  if (powers.childElementCount) header.append(powers);
  close.classList.add('close');
  close.innerHTML = closeMark;
  wrap.append(stage, article, close);
  if (back) {
    back.classList.add('back');
    wrap.append(back);
  }
  const nav = node('nav', 'tabs');
  nav.setAttribute('aria-label', label('カード情報', '카드 정보', 'Card information'));
  details.classList.add('text', 'inspection-scroll');
  article.append(header, nav, details);
  const effects = node('div', 'copy'),
    terms = node('div', 'glossary'),
    related = node('div', 'family');
  const definitions = new Map<string, HTMLElement>();
  for (const item of details.querySelectorAll<HTMLElement>('.psv-item')) {
    definitions.set('passive:' + item.dataset.psv, item);
    item.classList.add('definition');
    terms.append(item);
  }
  details.querySelector('.zoom-psv')?.remove();
  for (const group of details.querySelectorAll('.zoom-related,.zoom-tribe-cards')) related.append(group);
  effects.append(...details.childNodes);
  const synergy = effects.querySelector('.inspect-synergy');
  if (synergy) effects.append(synergy);
  const blocks = effects.querySelectorAll('.card-effect-section');
  for (const block of blocks) block.classList.add('block');
  if (blocks.length > 3 || cardText(c).length > 193) effects.classList.add('dense');
  details.append(effects, terms, related);
  // Use the same glossary as hover hints. Keep related-card anchors independent.
  for (const link of wrap.querySelectorAll<HTMLButtonElement>('button[data-rule-term]')) {
    const id = link.dataset.ruleTerm!;
    let row = definitions.get(id);
    if (!row) {
      const entry = CARD_RULE_GLOSSARY.find((e) => e.id === id);
      if (!entry) continue;
      row = node('section', 'definition');
      row.tabIndex = -1;
      row.id = 'inspect-term-' + id;
      const h = node('h3', 'psv-name', entry.names[lang]);
      h.prepend(node('i', ''));
      row.append(h);
      for (const r of glossaryParagraphs(id, lang)) {
        const p = node('p', '');
        if (r.label) p.append(node('b', '', r.label));
        p.append(r.text);
        row.append(p);
      }
      terms.append(row);
      definitions.set(id, row);
    }
    link.setAttribute('aria-controls', row.id);
    const target = row;
    link.onclick = (e) => {
      e.stopPropagation();
      jump(link, target);
    };
  }
  const notes = effects.querySelector('.card-rule-notes');
  if (notes && definitions.size) terms.append(notes);
  const rules = effects.querySelector('.card-rules');
  if (
    rules &&
    !rules.querySelector(
      '.card-effect-section,.card-key-group,.attune-added-effects,.card-rule-notes,.card-rules--empty',
    ) &&
    !rules.classList.contains('card-rules--empty')
  ) {
    rules.append(node('p', '', label('追加効果なし', '추가 효과 없음', 'No additional effect')));
  }
  let current: HTMLElement = effects;
  const positions = new Map<HTMLElement, number>();
  const panels = new Map<HTMLElement, HTMLButtonElement>();
  function tab(panel: HTMLElement, name: string, count?: number) {
    panel.hidden = panel !== effects;
    if (count === 0) return;
    const b = node('button', '', name);
    if (count) b.append(node('em', '', String(count)));
    b.onclick = () => {
      resume.hidden = true;
      show(panel);
    };
    nav.append(b);
    panels.set(panel, b);
  }
  tab(effects, label('カード効果', '카드 효과', 'Effects'));
  tab(terms, label('キーワード', '키워드', 'Keywords'), definitions.size);
  tab(related, label('関連カード', '관련 카드', 'Related'), related.querySelectorAll('.related-card-item').length);
  resume.classList.add('resume');
  resume.setAttribute('aria-label', resume.textContent!);
  resume.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 4 7 12l8 8"/></svg>';
  resume.append(label('戻る', '뒤로', 'Back'));
  nav.append(resume);
  function fade() {
    details.classList.toggle('more', details.scrollTop + details.clientHeight < details.scrollHeight - 3);
  }
  function measure() {
    const top = details.scrollTop;
    details.classList.remove('fit');
    if (current === effects && details.scrollHeight > details.clientHeight + 2) details.classList.add('fit');
    details.scrollTop = top;
    fade();
  }
  function show(panel: HTMLElement) {
    dismissPreview();
    positions.set(current, details.scrollTop);
    current = panel;
    for (const [p, b] of panels) {
      p.hidden = p !== panel;
      b.classList.toggle('active', p === panel);
      b.setAttribute('aria-pressed', String(p === panel));
    }
    measure();
    details.scrollTop = positions.get(panel) ?? 0;
    fade();
  }
  function jump(link: HTMLElement, target: HTMLElement) {
    if (current !== terms) {
      const origin = current;
      resume.hidden = false;
      resume.onclick = () => {
        resume.hidden = true;
        show(origin);
        link.focus({ preventScroll: true });
        dismissPreview();
      };
    }
    show(terms);
    details.scrollTop += target.getBoundingClientRect().top - details.getBoundingClientRect().top - 5;
    target.focus({ preventScroll: true });
    terms.querySelector('.notice')?.classList.remove('notice');
    void target.offsetWidth;
    target.classList.add('notice');
    target.onanimationend = () => target.classList.remove('notice');
  }
  details.onscroll = fade;
  show(effects);
  let stop: (() => void) | undefined;
  function pause() {
    stop?.();
    stop = undefined;
    window.removeEventListener('resize', measure);
  }
  function play() {
    stop = floatCard(stage);
    window.addEventListener('resize', measure);
    measure();
  }
  play();
  return { pause, play };
}
