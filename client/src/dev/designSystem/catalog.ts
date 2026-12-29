import '../../styles/fonts.css';
import '../../styles/tokens.css';
import '../../styles/card.css';
import '../../styles/passives.css';
import { showLockedNotice } from '../../ui/nocturne/lockedNotice';
import { utility } from '../../ui/nocturne/homeParts';
import { createRiftRecordCount } from '../../ui/riftRecordCount';
import '../../../expedition/client/porcelain-theme.css';
import './catalog.css';
import { icon, iconNames } from '../../../expedition/client/icons.mjs';
import { setLang, getLang, cardName, cardText, esc, type Lang } from '../../i18n';
import { loungeText as L } from '../../ui/loungeText';
import {
  action,
  announcer,
  confirmAction,
  actionIcon,
  optionGroup,
  wallet,
  shardLabel,
  type Variant,
  type Tone,
} from '../../ui/designSystem';
import { cardEl } from '../../ui/cardView';
import { menuRank } from '../../ui/menuRank';
import { tierLabel } from '../../ui/tier';
import { TIERS, GM_TOP, tierWithGm } from '../../shared/rank';
import { DB } from '../../shared/cards';
import { HOME_SOUNDS } from '../../ui/soundAssets';
import { initSound, sfx, stopSounds, warmSounds } from '../../ui/sound';

const version = '1.1';
const root = document.querySelector<HTMLElement>('#catalog')!;
const notify = announcer(document.querySelector<HTMLElement>('#notice')!);
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const css = (name: string) =>
  getComputedStyle(document.body)
    .getPropertyValue('--lore-' + name)
    .trim();
const groups = () => [
  ['overview', 'book', L('概要', 'Overview', '개요')],
  ['palette', 'relic', L('カラー・素材', 'Color & surfaces', '색상과 소재')],
  ['type', 'journal', L('文字・余白', 'Type & spacing', '글자와 간격')],
  ['icons', 'map', L('アイコン', 'Icons', '아이콘')],
  ['buttons', 'play', L('ボタン・タブ', 'Buttons & tabs', '버튼과 탭')],
  ['forms', 'settings', L('入力・選択', 'Form controls', '입력과 선택')],
  ['feedback', 'help', L('通知・ダイアログ', 'Feedback', '알림과 대화창')],
  ['lists', 'chart', L('一覧・ランキング', 'Lists & ranks', '목록과 순위')],
  ['cards', 'cards', L('カード・所持状態', 'Cards & inventory', '카드와 보유 상태')],
  ['rewards', 'save', L('報酬・通貨', 'Rewards & currency', '보상과 재화')],
  ['motion', 'loop', L('モーション・音', 'Motion & sound', '동작과 소리')],
  ['layouts', 'deck', L('画面テンプレート', 'Screen templates', '화면 템플릿')],
];
const colors = [
  'paper',
  'ink',
  'accent',
  'selected',
  'muted',
  'action',
  'field-bg',
  'field-edge',
  'focus',
  'success',
  'warning',
  'danger',
  'rule',
  'scrim',
  'on-action',
];
const unit = () => shardLabel('blue');
const balances = (blue: number, orange: number) =>
  `<div class="lds-balances">${wallet(blue, 'blue')}${wallet(orange, 'orange')}</div>`;
const reset = () => L('リセット', 'Reset', '초기화');
const cancel = () => L('キャンセル', 'Cancel', '취소');
const back = () => L('戻る', 'Back', '뒤로');
const go = () => L('次へ', 'Next', '다음');
const save = () => L('保存', 'Save', '저장');
const del = () => L('削除', 'Delete', '삭제');
const retry = () => L('再試行', 'Retry', '다시 시도');
const close = () => L('閉じる', 'Close', '닫기');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let sounds = false,
  motion = !reduced.matches,
  generation = 0;
setLang('ja', false);
initSound();
void warmSounds(['click', 'pop', 'error', 'buy', 'coin']);
document.addEventListener(
  'click',
  (e) => {
    if (sounds && !(e.target as Element).closest('#audio, #home-audio') && (e.target as Element).closest('button:enabled,a'))
      sfx('click');
  },
  true,
);
function announce(message: string, tone: Tone = 'info') {
  notify(message, tone);
  if (sounds && tone !== 'info') sfx(tone === 'error' ? 'error' : 'pop');
}
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    announce(L('コピーしました', 'Copied', '복사했습니다') + ' · ' + text.slice(0, 40), 'success');
  } catch {
    window.prompt(L('コピーする内容', 'Copy text', '복사할 내용'), text);
  }
}
function panel(title: string, content: string, more = '') {
  return `<section class="panel"><div class="panel-head"><h2>${title}</h2>${more ? `<a href="#${more}">${L('すべて見る', 'View all', '전체 보기')}${icon('arrow')}</a>` : ''}</div>${content}</section>`;
}
function source(node: HTMLElement) {
  const details = document.createElement('details');
  const button = action(L('コードをコピー', 'Copy markup', '코드 복사'), 'quiet');
  const pre = document.createElement('pre');
  details.innerHTML = '<summary>HTML</summary>';
  details.className = 'example-code';
  details.ontoggle = () => {
    if (details.open) pre.textContent = node.innerHTML.trim();
  };
  button.onclick = () => void copy(node.innerHTML.trim());
  details.append(pre, button);
  node.after(details);
}
function render() {
  generation++;
  notify('');
  document.body.dataset.motion = motion ? 'on' : 'off';
  document.documentElement.lang = getLang();
  document.title = `LORE Design System ${version}`;
  root.classList.remove('expanded');
  const sections = groups();
  const [id, , label] = sections.find(([k]) => location.hash === '#' + k) ?? sections[0];
  const category = (i: number) => (i === 1 ? 'FOUNDATIONS' : i === 4 ? 'COMPONENTS' : i === 8 ? 'GAME UI' : '');
  const motionLabel = L('モーション', 'Motion', '모션');
  const soundLabel = L('効果音', 'Sound', '효과음');
  root.innerHTML = `<aside id="nav">
    <a class="brand" href="#overview"><img src="/art/brand/lore-logo-transparent.webp" alt="LORE"><span>DESIGN SYSTEM</span></a>
    <nav>${sections.map(([key, glyph, title], i) => `${category(i) ? `<small>${category(i)}</small>` : ''}<a href="#${key}" ${key === id ? 'aria-current="page"' : ''}>${icon(glyph)}${title}</a>`).join('')}</nav>
    <div class="seal"><img alt="" src="/art/brand/lore-icon-twin-moons-64.png">LORE &nbsp; / &nbsp; ${version}</div>
  </aside><div id="workspace"><header class="bar">
    <button class="lds-button" id="menu" data-variant="icon" aria-controls="nav" aria-expanded="false" aria-label="${L('目次', 'Menu', '목차')}">${icon('book')}</button>
    <span class="crumb">LORE <i>/</i> ${label}</span>
    <div class="controls">
    <label class="lds-choice"><input id="motion" class="lds-switch" type="checkbox" role="switch" ${motion ? 'checked' : ''} ${reduced.matches ? 'disabled' : ''}>${motionLabel}</label>
    <label class="lds-choice"><input id="sounds" class="lds-switch" type="checkbox" role="switch" ${sounds ? 'checked' : ''}>${soundLabel}</label>
    <select id="lang" aria-label="Language">${[
      ['ja', '日本語'],
      ['en', 'English'],
      ['ko', '한국어'],
    ]
      .map(([code, title]) => `<option value="${code}" ${code === getLang() ? 'selected' : ''}>${title}</option>`)
      .join('')}</select></div>
  </header><main tabindex="-1">${id !== 'overview' ? `<div class="page-title"><small>LORE &nbsp; / &nbsp; ${id.toUpperCase()}</small><h1>${label}</h1></div>` : ''}<div id="samples" class="lds-flow"></div></main></div>`;
  $('#menu').onclick = () => $('#menu').setAttribute('aria-expanded', String(root.classList.toggle('expanded')));
  $('#nav').onclick = (e) => {
    if (!(e.target as Element).closest('a')) return;
    root.classList.remove('expanded');
    $('#menu').setAttribute('aria-expanded', 'false');
  };
  $('#lang').onchange = (e) => {
    setLang((e.target as HTMLSelectElement).value as Lang, false);
    render();
    $('#lang').focus();
  };
  $('#motion').onchange = () => {
    motion = $<HTMLInputElement>('#motion').checked;
    document.body.dataset.motion = motion ? 'on' : 'off';
    if (id === 'motion') renderMotion();
  };
  $('#sounds').onchange = () => {
    sounds = $<HTMLInputElement>('#sounds').checked;
    if (sounds) sfx('pop');
    else stopSounds();
  };
  const pages: Record<string, () => void> = {
    overview,
    palette,
    type: typography,
    icons,
    buttons,
    forms,
    feedback,
    lists,
    cards,
    rewards,
    motion: renderMotion,
    layouts,
  };
  if (id === 'buttons' || id === 'feedback') $('main').classList.add('lds-nocturne');
  pages[id]();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && root.classList.contains('expanded')) {
    root.classList.remove('expanded');
    $('#menu').setAttribute('aria-expanded', 'false');
    $('#menu').focus();
  }
});
window.addEventListener('hashchange', () => {
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  render();
  window.scrollTo(0, 0);
  $('main').focus({ preventScroll: true });
});
reduced.onchange = () => {
  motion = !reduced.matches;
  render();
};

function overview() {
  $('#samples').innerHTML = `<div class="hero lds-nocturne">
  <div class="overline"><span></span> LORE &nbsp; UI LIBRARY</div>
  <h1>Design System</h1>
  <p>${L('HOMEの見出しからカードの数字まで、実際の画面で使う書体と部品を確認できます。', 'Explore the type, colors and components used across HOME and cards.', '홈의 제목부터 카드의 숫자까지 실제 화면에 쓰이는 글꼴과 구성 요소를 확인하세요.')}</p>
  <div class="lds-row"><a href="#type" class="lds-button" data-variant="primary">${L('書体の見本を見る', 'Explore typography', '글꼴 보기')}${icon('arrow')}</a><span class="version">v${version}</span></div></div>
  <div class="overview-grid">
  ${panel(L('カラー', 'Colors', '색상'), nightSwatches(), 'palette')}
  ${panel(L('タイポグラフィ', 'Typography', '타이포그래피'), `<div class="type-preview"><strong>37</strong><div><b>${L('ランクマッチ', 'Ranked duel', '랭크 매치')}</b><small>RANKED DUEL</small></div></div>`, 'type')}
  ${panel(L('操作サンプル', 'Try the controls', '조작 샘플'), '<div id="playground" class="lds-flow"></div>', 'buttons')}
  ${panel(L('ゲーム内報酬', 'Reward preview', '보상 미리보기'), '<div id="reward"></div>', 'rewards')}
  </div>`;
  bindCopy();
  const play = $('#playground');
  play.closest('.panel')!.classList.add('lds-nocturne');
  const sample = document.createElement('div');
  sample.className = 'lds-row';
  function show(i: number) {
    sample.replaceChildren();
    if (i === 0) {
      for (const [t, v] of [
        [save(), 'primary'],
        [cancel(), 'secondary'],
        [del(), 'danger'],
      ] as const) {
        const b = action(t, v);
        b.onclick = () => void testAction(t, v);
        sample.append(b);
      }
    }
    if (i === 1)
      sample.innerHTML = `<label class="lds-choice"><input type="checkbox" checked>${L('所持のみ', 'Owned only', '보유만')}</label><label class="lds-choice"><input type="checkbox" class="lds-switch" role="switch">${L('通知', 'Notifications', '알림')}</label>`;
    if (i === 2) {
      for (const g of ['deck', 'book', 'duel', 'cards', 'relic', 'loop']) {
        const b = action(g, 'icon', g);
        b.onclick = () => void copy(icon(g));
        sample.append(b);
      }
    }
  }
  play.append(optionGroup([groups()[4][2], groups()[5][2], groups()[3][2]], 0, 'Preview', show), sample);
  show(0);
  rewardDemo($('#reward'));
}
function nightSwatches() {
  const style = getComputedStyle(document.body);
  return `<div class="swatches">${['ink', 'blue', 'ice', 'white', 'amber'].map((name) => {
    const key = '--moon-' + name;
    const color = style.getPropertyValue(key).trim();
    const value = name === 'ink' ? 'rgb(var(--moon-ink))' : `var(${key})`;
    const label = name === 'ink' ? '#' + color.split(' ').map(c => Number(c).toString(16).padStart(2, '0')).join('') : color;
    return `<button data-copy="${value}" title="${key}"><i style="background:${value}"></i><b>${name}</b><small>${label}</small></button>`;
  }).join('')}</div>`;
}
function swatches(names: string[]) {
  return `<div class="swatches">${names.map((name) => `<button data-copy="var(--lore-${name})" title="--lore-${name}"><i style="background:var(--lore-${name})"></i><b>${name}</b><small>${css(name)}</small></button>`).join('')}</div>`;
}
function bindCopy() {
  root.querySelectorAll<HTMLElement>('[data-copy]').forEach((b) => (b.onclick = () => void copy(b.dataset.copy!)));
}
function palette() {
  $('#samples').innerHTML =
    panel(
      L('対戦メニュー · Nocturne', 'Duel menus · Nocturne', '대전 메뉴 · Nocturne'),
      nightSwatches(),
    ) +
    panel(
      L('共通部品 · Porcelain', 'Shared components · Porcelain', '공통 구성 요소 · Porcelain'),
      swatches(colors),
    ) +
    panel(
      L('素材と背景', 'Surfaces', '소재와 배경'),
      `<div class="lds-grid materials"><button data-copy="var(--moon-glass)"><span>--moon-glass</span></button>${['lore-banner', 'archive-window', 'archive-tab', 'archive-page'].map((name) => `<button data-copy="var(--${name})" style="background:var(--${name})">--${name}</button>`).join('')}</div>`,
    ) +
    panel(
      L('文字のコントラスト', 'Text contrast', '텍스트 대비'),
      `<div class="lds-row">${['ink', 'muted', 'accent', 'success', 'warning', 'danger'].map((n) => `<span style="color:var(--lore-${n});background:var(--lore-paper)">Aa · ${n} ${contrast(css(n), css('paper')).toFixed(2)}∶1</span>`).join('')}</div>`,
    );
  bindCopy();
}
function contrast(a: string, b: string) {
  function lum(s: string) {
    return [1, 3, 5]
      .map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
      .reduce(
        (v, c, i) => v + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
        0,
      );
  }
  return (lum(b) + 0.05) / (lum(a) + 0.05);
}
function typography() {
  $('#samples').innerHTML =
    `<section class="type-stage">
      <div class="type-specimens">
        <button data-copy="var(--lore-home-ja)"><span class="ui-support">Hiragino Sans / Noto Sans JP · 800</span><b lang="ja">ランクマッチ</b></button>
        <button data-copy="var(--lore-home-en)"><span class="ui-support">Hiragino Sans / Noto Sans JP · 600 · 0.19em</span><b class="ui-support" lang="en">RANKED DUEL</b></button>
        <button data-copy="var(--lore-numeric)"><span class="ui-support">Exo 2 · 800 Italic</span><b class="card-digits">0123456789</b></button>
        <div class="type-values">${wallet(128650, 'blue')}${wallet(9743, 'orange')}</div>
      </div>
      <div class="type-game"><div class="type-cards"></div>
        <div class="type-rift">${L('リフト', 'Rift', '리프트')}</div>
      </div>
    </section>` +
    panel(
      L('書体の使い分け', 'Type roles', '글꼴 용도'),
      `<div class="scale">
        <button data-copy="var(--lore-interface)"><code>--lore-interface</code>${L('カード面を除く共通UIの文字', 'Interface text outside card faces', '카드 표면을 제외한 공통 UI')}</button>
        <button data-copy="var(--lore-home-en)"><code>--lore-home-en</code>${L('モード名の英字副題', 'English mode subtitles', '모드 이름의 영문 부제')}</button>
        <button data-copy="var(--lore-numeric)"><code>--lore-numeric</code>${L('半角数字のみ。単位と区切り記号は本文の書体を使います。', 'Digits only. Units and separators keep the surrounding typeface.', '반각 숫자에만 적용합니다. 단위와 구분 기호는 본문 글꼴을 유지합니다.')}</button>
      </div>`,
    ) +
    panel(
      L('文字の階層', 'Type scale', '글자 위계'),
      `<div class="scale">${['display', 'heading', 'body', 'label', 'caption', 'number'].map((n) => `<button data-copy="var(--lore-${n})"><code>--lore-${n}</code><span class="${n === 'body' || n === 'caption' ? 'ui-support' : ''}" style="font:var(--lore-${n})">${n === 'number' ? '1,250 / 3,000' : L('ビブリオン魔導図書館', 'Biblion Magic Library', '비블리온 마도 도서관')}</span></button>`).join('')}</div>`,
    ) +
    panel(
      L('余白と操作サイズ', 'Spacing & target size', '간격과 조작 크기'),
      `<div class="scale">${[1, 2, 3, 4, 5, 6, 7]
        .map((i) => 'space-' + i)
        .concat('control-sm', 'control', 'control-lg')
        .map(
          (n) =>
            `<button data-copy="var(--lore-${n})"><code>--lore-${n}</code><i style="width:var(--lore-${n})"></i>${css(n)}</button>`,
        )
        .join('')}</div>`,
    );
  for (const id of ['WORLD_TREE', 'DARK_ELF']) {
    $('.type-cards').append(cardEl({ ...DB[id], uid: 'type-' + id }, { fullArt: true }));
  }
  for (const count of [6, 18, 128]) $('.type-rift').append(createRiftRecordCount(count));
  bindCopy();
}
function crests() {
  const tiers = [...TIERS, { key: 'gm', min: TIERS[TIERS.length - 1].min }];
  return panel(
    L(
      'ランク紋章 · クリックで SVG をコピー',
      'Rank insignia · Click to copy SVG',
      '랭크 문장 · 클릭하여 SVG 복사',
    ),
    `<div class="crests">${tiers
      .map(
        ({ key, min }) => `<button data-crest="${key}" title="${L('SVG をコピー', 'Copy SVG', 'SVG 복사')}">
      ${menuRank(key)}<strong>${tierLabel(key)}</strong><small>${min}+ MMR${key === 'gm' ? ' · TOP ' + GM_TOP : ''}</small>
    </button>`,
      )
      .join('')}</div>`,
  );
}
function bindCrests() {
  root
    .querySelectorAll<HTMLButtonElement>('[data-crest]')
    .forEach((b) => (b.onclick = () => void copy(menuRank(b.dataset.crest!))));
}
function icons() {
  $('#samples').innerHTML =
    panel(
      L('HOME ホバーラベル · 01 水平線', 'HOME labels · 01 Horizon', '홈 호버 라벨 · 01 수평선'),
      `<div id="horizon-demo"><div class="utilities">
        ${utility('system', L('遊び方', 'How to play', '게임 방법'))}
        ${utility('settings', L('設定', 'Settings', '설정'))}
      </div></div>
      <p>${L(
        'アイコンにカーソルを合わせるか、Tab キーで移動すると名前を表示します。押すと表示を固定できます。',
        'Hover or tab to an icon to reveal its label. Press it to pin the label.',
        '아이콘에 마우스를 올리거나 Tab 키로 이동하면 이름이 표시됩니다. 누르면 이름이 고정됩니다.',
      )}</p>`,
    ) +
    crests() +
    panel(L('シャード', 'Shards', '샤드'), shardInventory(1250, 320)) +
    panel(
      L(
        '操作アイコン · クリックで SVG をコピー',
        'Controls · Click to copy SVG',
        '조작 아이콘 · 클릭하여 SVG 복사',
      ),
      `<div class="glyphs">${iconNames.map((name) => `<button data-glyph="${name}">${icon(name)}${name}</button>`).join('')}</div>`,
    ) +
    panel(
      L('ブランド原画', 'Brand artwork', '브랜드 원화'),
      '<div class="art"><img src="/art/brand/lore-icon-twin-moons.png" alt="双月"><img src="/art/brand/lore-logo-transparent.webp" alt="LORE"></div>',
    );
  const demo = $('#horizon-demo');
  const controls = demo.querySelectorAll('button');
  controls.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === 0));
    button.onclick = () => controls.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  });
  source(demo);
  bindCrests();
  root
    .querySelectorAll<HTMLElement>('[data-glyph]')
    .forEach((b) => (b.onclick = () => void copy(icon(b.dataset.glyph!))));
}
async function testAction(label: string, variant: Variant) {
  const target = generation;
  if (variant === 'danger') {
    const accepted = await confirmAction({
      title: L('サンプルを削除しますか？', 'Delete the sample?', '샘플을 삭제할까요?'),
      detail: L(
        'ゲームのデータには影響しません。',
        'Your game data is unaffected.',
        '게임 데이터에는 영향이 없습니다.',
      ),
      cancel: cancel(),
      accept: del(),
      danger: true,
    });
    if (!accepted || generation !== target) return;
  }
  announce(label + ' · ' + L('操作サンプル', 'Sample action', '조작 예시'), 'success');
}
function iconButton(kind: 'refresh' | 'close') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lds-icon-button';
  button.setAttribute('aria-label', kind === 'close' ? close() : L('再読み込み', 'Refresh', '새로고침'));
  button.innerHTML = actionIcon(kind);
  return button;
}
function previewDewdrop() {
  const dialog = document.createElement('dialog');
  dialog.className = 'lds-dialog lds-nocturne dewdrop';
  dialog.setAttribute('aria-labelledby', 'dewdrop-title');
  dialog.innerHTML = `<section>
    <div class="dew-stamp">${icon('mail')}</div>
    <div><small>${L('本日のプレゼント', 'DAILY REWARD', '오늘의 선물')}</small><h2 id="dewdrop-title">${L('ログイン報酬', 'Login reward', '로그인 보상')}</h2></div>
    <div class="dew-bonus"><img src="/art/lounge/icons/shard-blue.svg" alt=""><div>${unit()}<strong>100</strong></div></div>
    <div class="dew-actions"></div>
  </section>`;
  const dismiss = iconButton('close');
  const later = action(L('あとで', 'Later', '나중에'));
  const claim = action(L('受け取る', 'Claim', '받기'), 'primary');
  dismiss.onclick = later.onclick = () => dialog.close();
  claim.onclick = () => {
    dialog.close();
    announce(L('受け取りサンプル', 'Sample claim', '수령 예시') + ' · ' + unit() + ' +100', 'success');
  };
  dialog.append(dismiss);
  dialog.querySelector('.dew-actions')!.append(later, claim);
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
function buttons() {
  $('#samples').innerHTML =
    panel(L('役割別', 'Button roles', '역할별 버튼'), '<div class="lds-row" id="roles"></div>') +
    panel(L('更新と閉じる', 'Refresh & close', '새로고침과 닫기'), '<div class="lds-row" id="iconActions"></div>') +
    panel(L('サイズと状態', 'Sizes & states', '크기와 상태'), '<div class="lds-flow" id="states"></div>') +
    panel(
      L('切り替え · ← → Home End', 'Selection · ← → Home End', '전환 · ← → Home End'),
      '<div id="switcher" class="lds-flow"></div>',
    );
  for (const [t, v, g] of [
    [save(), 'primary', 'save'],
    [cancel(), 'secondary', ''],
    [back(), 'quiet', 'back'],
    [del(), 'danger', ''],
    [close(), 'icon', 'close'],
  ] as const) {
    const b = v === 'icon' ? iconButton('close') : action(t, v, g);
    b.onclick = () => void testAction(t, v);
    $('#roles').append(b);
  }
  const preview = action(L('報酬プレビュー', 'Reward preview', '보상 미리보기'), 'secondary', 'mail');
  preview.id = 'preview-dewdrop';
  preview.setAttribute('aria-haspopup', 'dialog');
  preview.onclick = previewDewdrop;
  $('#roles').closest('section')!.querySelector('.panel-head')!.append(preview);
  source($('#roles'));
  const iconActions = $('#iconActions');
  const change = action(L('変更', 'Replace', '변경'));
  change.insertAdjacentHTML('afterbegin', actionIcon('change'));
  iconActions.append(iconButton('refresh'), iconButton('close'), change);
  iconActions.querySelectorAll('button').forEach(button => {
    button.onclick = () => void testAction(button.getAttribute('aria-label') || button.innerText, 'secondary');
  });
  source(iconActions);
  const states = $('#states');
  states.innerHTML = '<div class="lds-row"></div><div class="lds-row"></div>';
  for (const size of ['sm', 'md', 'lg']) {
    const b = action(size.toUpperCase(), 'primary');
    b.dataset.size = size;
    b.onclick = () => announce(b.offsetHeight + ' px');
    states.firstElementChild!.append(b);
  }
  const toggle = action(L('お気に入り', 'Favorite', '즐겨찾기'));
  toggle.setAttribute('aria-pressed', 'true');
  toggle.onclick = () =>
    toggle.setAttribute('aria-pressed', String(toggle.getAttribute('aria-pressed') !== 'true'));
  const start = L('処理を試す', 'Try loading', '처리 테스트');
  const busy = action(start, 'primary');
  busy.onclick = () => {
    busy.disabled = true;
    busy.setAttribute('aria-busy', 'true');
    busy.textContent = L('処理中…', 'Working…', '처리 중…');
    setTimeout(() => {
      if (!busy.isConnected) return;
      busy.disabled = false;
      busy.removeAttribute('aria-busy');
      busy.textContent = start;
      announce(L('完了', 'Done', '완료'), 'success');
    }, 1100);
  };
  const disabled = action(L('無効', 'Disabled', '비활성'));
  const locked = action(L('未解禁', 'Locked', '잠김'), 'secondary', 'lock');
  locked.disabled = disabled.disabled = true;
  states.lastElementChild!.append(toggle, busy, disabled, locked);
  source(states);
  const options = [L('すべて', 'All', '전체'), L('モンスター', 'Monsters', '몬스터'), L('呪文', 'Spells', '주문')];
  const out = document.createElement('output');
  out.textContent = options[0] + ' · 8';
  $('#switcher').append(
    optionGroup(options, 0, 'Type', (i) => (out.textContent = options[i] + ' · ' + [8, 5, 3][i])),
    out,
  );
  source($('#switcher'));
}
function forms() {
  const title = L('デッキ名', 'Deck name', '덱 이름');
  const required = L('1〜16文字で入力してください', 'Enter 1–16 characters', '1~16자로 입력하세요');
  $('#samples').innerHTML = panel(
    L('デッキ設定', 'Deck settings', '덱 설정'),
    `
    <form class="lds-flow" novalidate>
    <div class="lds-grid"><label class="lds-field">${title}<input id="name" class="lds-input" required aria-describedby="hint" placeholder="${title}"><small id="hint" role="alert"></small></label>
    <label class="lds-field">${L('並び順', 'Sort by', '정렬')}<select class="lds-input"><option>${L('コスト順', 'Cost', '비용순')}</option><option>${L('名前順', 'Name', '이름순')}</option></select></label></div>
    <div class="lds-row"><label class="lds-choice"><input type="checkbox" checked>${L('所持のみ', 'Owned only', '보유만')}</label>
    <label class="lds-choice"><input type="checkbox" role="switch" class="lds-switch">${L('お気に入り', 'Favorite', '즐겨찾기')}</label></div>
    <div class="lds-row">${[L('公開', 'Public', '공개'), L('非公開', 'Private', '비공개')].map((t, i) => `<label class="lds-choice"><input type="radio" name="audience" ${i ? '' : 'checked'}>${t}</label>`).join('')}</div>
    <label class="lds-choice">${L('表示倍率', 'Scale', '배율')}<input type="range" min="80" max="140" step="5" value="100"><output>100%</output></label>
    <div class="lds-row"><button class="lds-button" data-variant="primary">${save()}</button><button class="lds-button" type="reset">${reset()}</button></div></form>`,
  );
  const input = $<HTMLInputElement>('#name');
  const form = $<HTMLFormElement>('form');
  const valid = () => {
    const n = Array.from(input.value.trim()).length;
    const ok = n > 0 && n <= 16;
    input.setAttribute('aria-invalid', String(!ok));
    $('#hint').textContent = ok ? '' : required;
    return ok;
  };
  input.oninput = valid;
  const range = $<HTMLInputElement>('input[type=range]');
  const updateScale = () => {
    const fill = (range.valueAsNumber - Number(range.min)) / (Number(range.max) - Number(range.min));
    range.style.setProperty('--range-fill', fill * 100 + '%');
    $('output').textContent = range.value + '%';
  };
  range.oninput = updateScale;
  updateScale();
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!valid()) {
      input.focus();
      return;
    }
    announce(save() + ' · ' + input.value.trim(), 'success');
  };
  form.onreset = () => {
    input.removeAttribute('aria-invalid');
    $('#hint').textContent = '';
    queueMicrotask(updateScale);
  };
  source(form);
}
function feedback() {
  const states = [
    L('読み込み中…', 'Loading…', '불러오는 중…'),
    L('届けものはありません', 'No new gifts', '새 선물이 없습니다'),
    L('接続できませんでした', 'Connection failed', '연결할 수 없습니다'),
    L('受け取りました', 'Received', '수령 완료'),
  ];
  $('#samples').innerHTML =
    panel(
      L('ダイアログと通知', 'Dialogs & notices', '대화창과 알림'),
      `<div id="dialogs" class="lds-row"><span class="lds-tip" tabindex="0" aria-describedby="tip">${unit()} ⓘ<span id="tip" role="tooltip">${L('ショップで使える通貨です', 'Currency for the shop', '상점에서 사용하는 재화입니다')}</span></span><span class="lds-badge">3</span></div>`,
    ) + panel(L('通信状態', 'Connection states', '통신 상태'), '<div id="network" class="lds-flow"></div>');
  const danger = action(del(), 'danger');
  danger.onclick = () => void testAction(del(), 'danger');
  $('#dialogs').append(danger);
  for (const [tone, t] of [
    ['success', states[3]],
    ['warning', L('残高不足', 'Insufficient funds', '잔액 부족')],
    ['error', states[2]],
  ] as const) {
    const button = action(t);
    button.onclick = () => announce(t, tone);
    $('#dialogs').append(button);
  }
  const box = document.createElement('div');
  box.setAttribute('role', 'status');
  let hop = 0;
  function show(i: number) {
    const turn = ++hop;
    box.className = 'lds-notice lds-row';
    box.dataset.tone = ['info', 'info', 'error', 'success'][i];
    box.textContent = states[i];
    if (!i) box.insertAdjacentHTML('beforeend', '<progress class="lds-progress" aria-label="Loading"></progress>');
    if (i === 2) {
      const b = action(retry(), 'primary');
      b.onclick = () => {
        tabs[0].click();
        setTimeout(() => {
          if (hop === turn + 1 && box.isConnected) tabs[3].click();
        }, 900);
      };
      box.append(b);
    }
  }
  const group = optionGroup(states, 2, 'Network', show);
  const tabs = group.querySelectorAll('button');
  $('#network').append(group, box);
  show(2);
  source($('#network'));
}
function lists() {
  $('#samples').innerHTML =
    crests() +
    panel(
      L('ランキング', 'Ranking', '순위'),
      `<div id="table" class="lds-flow"><div class="lds-toolbar"><label class="lds-row">${icon('search')}<input type="search" aria-label="Search" class="lds-input" placeholder="${L('プレイヤー名', 'Player name', '플레이어 이름')}"></label><label class="lds-choice"><input type="checkbox">${L('フレンドのみ', 'Friends only', '친구만')}</label></div><div class="lds-scroll"></div><div id="pager" class="lds-row"></div></div>`,
    );
  bindCrests();
  const ratings = [1850, 1720, 1590, 1540, 1480, 1420, 1370, 1300, 1240, 1160, 1110, 1080, 1000];
  const names = [
    'Luna',
    'Iris',
    'Sora',
    'Lily',
    'Haru',
    'Aoi',
    'Noah',
    'Rin',
    'Hana',
    'Mio',
    'Kai',
    'Yuna',
    'Sena',
  ];
  const search = $<HTMLInputElement>('[type=search]'),
    filter = $<HTMLInputElement>('#table [type=checkbox]');
  let page = 0;
  function display() {
    const rows = names
      .map((name, i) => ({ name, i }))
      .filter(
        ({ i, name }) =>
          (!filter.checked || i % 2 === 0) && name.toLowerCase().includes(search.value.toLowerCase()),
      );
    const count = Math.ceil(rows.length / 5);
    $('.lds-scroll').innerHTML = rows.length
      ? `<table class="lds-list"><thead><tr><th>#</th><th>${L('プレイヤー', 'Player', '플레이어')}</th><th>MMR</th></tr></thead><tbody>${rows
          .slice(page * 5, page * 5 + 5)
          .map(
            ({ name, i }) =>
              `<tr aria-current="${i === 2}"><td>${i + 1}</td><td><div class="lds-rank" title="${tierLabel(tierWithGm(ratings[i], i + 1))}">${menuRank(tierWithGm(ratings[i], i + 1), true)}${name} ${i === 2 ? '<span class="lds-tag">YOU</span>' : ''}</div></td><td>${ratings[i]}</td></tr>`,
          )
          .join('')}</tbody></table>`
      : L('該当なし', 'No matches', '결과 없음');
    const prev = action(back(), 'quiet', 'back'),
      next = action(go(), 'quiet', 'arrow');
    prev.disabled = !page;
    next.disabled = page + 1 >= count;
    prev.onclick = () => {
      page--;
      display();
    };
    next.onclick = () => {
      page++;
      display();
    };
    $('#pager').replaceChildren(prev, `${count ? page + 1 : 0} / ${count}`, next);
  }
  search.oninput = filter.onchange = () => {
    page = 0;
    display();
  };
  display();
  source($('#table'));
}
function cards() {
  $('#samples').innerHTML = panel(
    L('カードと外観の状態例', 'Cards & cosmetic states', '카드와 외형 상태'),
    '<div id="gallery" class="lds-flow"></div>',
  );
  const demo = document.createElement('div');
  demo.className = 'inventory';
  const states = [
    L('未所持', 'Not owned', '미보유'),
    L('購入可能', 'Available', '구매 가능'),
    L('残高不足', 'Insufficient funds', '잔액 부족'),
    L('所持', 'Owned', '보유'),
    L('装備中', 'Equipped', '장착 중'),
  ];
  const buy = L('購入', 'Purchase', '구매'),
    equip = L('装備', 'Equip', '장착');
  const cards = ['HALF_ELF', 'GRAPE'].map((id) => ({ uid: 'demo-' + id, ...DB[id] }));
  let active = 0;
  const target = generation;
  const inventory = [1, 1];
  function paint(i: number) {
    inventory[active] = i;
    const card = cards[active];
    demo.innerHTML = `<div class="face"></div><div class="lds-flow"><div class="lds-row"><span class="lds-tag">${states[i]}</span><span>${L('所持数', 'Owned', '보유 수')} × ${i >= 3 ? 1 : 0}</span></div><h2>${esc(cardName(card))}</h2><p>${esc(cardText(card))}</p><div class="lds-row" id="trade"></div><small>${L('外観の購入・装備を試すサンプルです。実際の販売内容とは異なります。', 'Sample cosmetic transaction only. No real purchase.', '외형 구매 및 장착 예시입니다. 실제 상품과 다릅니다.')}</small></div>`;
    demo.querySelector('.face')!.append(cardEl(card, { fullArt: true }));
    const b = action(i < 3 ? buy : i === 3 ? equip : states[4], 'primary');
    b.disabled = ![1, 3].includes(i);
    b.onclick = async () => {
      if (
        i === 1 &&
        !(await confirmAction({
          title: buy,
          detail: `${cardName(card)} · 100 ${unit()}`,
          cancel: cancel(),
          accept: buy,
        }))
      )
        return;
      if (target !== generation) return;
      options.querySelectorAll('button')[i === 1 ? 3 : 4].click();
      announce(states[i === 1 ? 3 : 4], 'success');
    };
    demo.querySelector('#trade')!.append(b);
    const other = action(go(), 'quiet', 'arrow');
    other.onclick = () => {
      active = 1 - active;
      options.querySelectorAll('button')[inventory[active]].click();
    };
    demo.querySelector('#trade')!.append(other);
  }
  const options = optionGroup(states, 1, 'Inventory', paint);
  $('#gallery').append(options, demo);
  paint(1);
}
function rewardDemo(node: HTMLElement) {
  let collected = false,
    busy = false;
  const draw = () => {
    node.innerHTML = `<div class="reward"><span class="mail-tile">${icon('mail')}</span><div><b>${L('ログイン報酬', 'Login reward', '로그인 보상')}</b>${wallet(100, 'blue')}</div></div><div class="lds-row"></div>`;
    const claim = action(
      collected ? L('受取済み', 'Received', '수령 완료') : L('受け取る', 'Claim', '받기'),
      'primary',
    );
    const again = action(reset(), 'quiet');
    claim.disabled = collected;
    again.onclick = () => {
      collected = false;
      draw();
    };
    claim.onclick = () => {
      if (collected || busy) return;
      claim.disabled = again.disabled = busy = true;
      claim.setAttribute('aria-busy', 'true');
      claim.textContent = L('確認中…', 'Checking…', '확인 중…');
      setTimeout(() => {
        if (!node.isConnected) return;
        busy = false;
        collected = true;
        draw();

        announce(L('受け取りました', 'Received', '수령 완료') + ' · +100 ' + unit(), 'success');
      }, 600);
    };
    node.querySelector('.lds-row')!.append(claim, again);
    if ($('#header-wallet')) $('#header-wallet').innerHTML = balances(collected ? 1350 : 1250, 320);
    if ($('#balance')) {
      $('#balance').innerHTML = shardInventory(collected ? 1350 : 1250, 320);
      $<HTMLProgressElement>('progress').value = collected ? 100 : 60;
      $('#xp').textContent = collected ? '100 / 100' : '60 / 100';
    }
  };
  draw();
}
function shardInventory(blue: number, orange: number) {
  return `<div class="lds-grid shard-inventory">${(['blue', 'orange'] as const).map((kind) => `<div class="lds-row">${wallet(kind === 'blue' ? blue : orange, kind)}<b>${shardLabel(kind)}</b></div>`).join('')}</div>`;
}
function rewards() {
  $('#samples').innerHTML =
    `<div class="lds-grid">${panel(L('受け取り', 'Claim', '수령'), '<div id="reward"></div>')}${panel(L('所持数・進捗', 'Balance & progress', '보유량과 진행률'), '<div class="lds-flow"><div id="balance"></div><div class="lds-toolbar"><b>Lv. 12</b><output id="xp"></output></div><progress class="lds-progress" aria-label="XP" max="100"></progress></div>')}</div><p class="lds-help">${L('サンプルの残高です。ゲームのデータは変更されません。', 'Demo balance only. Game data is unchanged.', '예시 잔액입니다. 게임 데이터는 변경되지 않습니다.')}</p>`;
  $('#samples').insertAdjacentHTML(
    'beforeend',
    panel(
      L('ガチャの演出ランク', 'Gacha presentation tier', '뽑기 연출 등급'),
      `<div class="lds-row" id="rarity">${['R', 'SR', 'SSR'].map((r) => `<span class="lds-tag" data-rarity="${r}">${r}</span>`).join('')}</div>`,
    ),
  );
  rewardDemo($('#reward'));
  source($('#reward'));
  source($('#rarity'));
}
function playSample(name: Parameters<typeof sfx>[0]) {
  sounds = true;
  $<HTMLInputElement>('#sounds').checked = true;
  sfx(name);
}

function homeAudio() {
  void warmSounds(HOME_SOUNDS);
  const labels = [
    L('H　ホバー', 'H · Hover', 'H · 호버'),
    L('⑪　決定', '⑪ · Confirm', '⑪ · 결정'),
    L('X2　操作不可', 'X2 · Unavailable', 'X2 · 조작 불가'),
  ];
  HOME_SOUNDS.forEach((name, i) => {
    const button = action(labels[i], 'secondary', 'play');
    button.dataset.cue = name;
    button.onclick = () => playSample(name);
    $('#home-samples').append(button);
  });
  const modes = [
    [L('カード', 'Cards', '카드'), 'cards', null],
    [L('ストーリー（準備中）', 'Story (coming soon)', '스토리 (준비 중)'), 'lock', 'story'],
    [L('リーグ戦（準備中）', 'League (coming soon)', '리그전 (준비 중)'), 'lock', 'league'],
  ] as const;
  for (const [label, glyph, locked] of modes) {
    const button = action(label, 'secondary', glyph);
    button.onpointerenter = (event) => {
      if (sounds && event.pointerType === 'mouse') sfx('home-hover');
    };
    button.onfocus = () => {
      if (sounds && button.matches(':focus-visible')) sfx('home-hover');
    };
    button.onclick = () => {
      playSample(locked ? 'home-blocked' : 'home-confirm');
      if (locked) showLockedNotice(locked);
    };
    $('#home-try').append(button);
  }
}

function renderMotion() {
  const steps = ['hover', 'press', 'tab', 'open', 'page', 'reward'];
  $('#samples').innerHTML =
    panel(
      L('動きの時間', 'Timings', '재생 시간'),
      `<div class="scale">${steps.map((n) => `<button data-motion-key="${n}"><code>--lore-${n}</code><i></i>${css(n)}</button>`).join('')}</div>`,
    ) +
    panel(
      L('HOME の操作音', 'HOME controls', 'HOME 조작음'),
      `<div id="home-audio" class="lds-flow">
        <div class="lds-row" id="home-samples"></div>
        <p class="lds-help">${L(
          '音を選ぶと試聴がオンになります。下のボタンを行き来してホバー音を、押して決定音と操作不可音を確認できます。画面は移動しません。',
          'Play a sample to enable sound. Move between the buttons below to hear the hover cue. Press them to compare confirmation and unavailable sounds without leaving this page.',
          '소리를 선택하면 효과음이 켜집니다. 아래 버튼 사이를 이동하면 호버 소리가 나고, 누르면 화면 전환 없이 결정과 조작 불가 소리를 비교할 수 있습니다.',
        )}</p>
        <div class="lds-row" id="home-try"></div>
      </div>`,
    ) +
    panel(L('その他の効果音', 'Other effects', '기타 효과음'), '<div id="audio" class="lds-row"></div>') +
    `<p class="lds-help">${L('OS の動きを減らす設定とゲームの消音設定を優先します。', 'System reduced motion and game mute preferences take precedence.', '시스템의 동작 줄이기와 게임 음소거 설정을 우선합니다.')}</p>`;
  root.querySelectorAll<HTMLElement>('[data-motion-key]').forEach(
    (b) =>
      (b.onclick = () => {
        const tile = b.querySelector('i')!;
        tile.getAnimations().forEach((a) => a.cancel());
        tile.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
          duration: parseFloat(css(b.dataset.motionKey!)),
          easing: css('ease'),
        });
      }),
  );
  homeAudio();
  for (const name of ['click', 'pop', 'error', 'buy', 'coin'] as const) {
    const b = action(name, 'secondary', 'play');
    b.onclick = () => playSample(name);
    $('#audio').append(b);
  }
}
function layouts() {
  $('#samples').innerHTML = panel(
    L('表示幅を切り替える', 'Resize preview', '미리 보기 너비'),
    '<div class="lds-flow" id="layout"></div>',
  );
  const view = document.createElement('div');
  view.className = 'frame';
  const stage = document.createElement('div');
  stage.className = 'lds-surface lds-flow';
  view.append(stage);
  const widths = ['100%', '768px', '360px'];
  $('#layout').append(
    optionGroup(['Auto', '768', '360'], 0, 'Width', (i) => (view.style.maxWidth = widths[i])),
    view,
  );
  const tabs = [groups()[9][2], groups()[5][2], groups()[3][2]];
  stage.innerHTML = `<header class="lds-toolbar"><b>${L('シーカー手帳', 'Seeker journal', '시커 수첩')}</b><div id="header-wallet">${balances(1250, 320)}</div></header><div class="split"><nav></nav><article class="lds-flow"></article></div>`;
  const area = stage.querySelector('article')!;
  function show(i: number) {
    stage.querySelectorAll('nav button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    area.innerHTML = '<h2>' + tabs[i] + '</h2>';
    if (i === 0) {
      const node = document.createElement('div');
      area.append(node);
      rewardDemo(node);
    }
    if (i === 1)
      area.insertAdjacentHTML(
        'beforeend',
        `<label class="lds-choice"><input class="lds-switch" type="checkbox" checked>${L('お知らせ', 'Notifications', '알림')}</label>`,
      );
    if (i === 2)
      area.insertAdjacentHTML('beforeend', '<div class="lds-row">' + iconNames.map(icon).join('') + '</div>');
  }
  tabs.forEach((t, i) => {
    const b = action(t, 'quiet', ['save', 'settings', 'map'][i]);
    b.onclick = () => show(i);
    stage.querySelector('nav')!.append(b);
  });
  show(0);
  source(view);
  const stress = document.createElement('label');
  stress.className = 'lds-choice';
  stress.innerHTML = '<input type="checkbox">' + L('長い見出しで確認', 'Test a long heading', '긴 제목 확인');
  const heading = stage.querySelector('header b')!,
    original = heading.textContent;
  stress.onchange = () =>
    (heading.textContent = stress.querySelector('input')!.checked
      ? L(
          'ビブリオン魔導図書館からシーカーへのお知らせ',
          'Announcements from the Magic Library of Biblion to all Seekers',
          '비블리온 마도 도서관에서 시커 여러분께 전하는 공지사항',
        )
      : original);
  view.before(stress);
}
render();
