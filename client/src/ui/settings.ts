import { getLang, onLangChange, setLang, type Lang } from '../i18n';
import { icon } from '../../expedition/client/icons.mjs';
import { closeMark } from './inspectionClose';
import { settingsMark } from './nocturne/menuMarks';
import { loungeText as L } from './loungeText';
import { changePreference, preference, type DeviceKey } from './devicePreferences';
import { getMix, getSfxVolume, setMix, setSfxVolume, sfx, unlockSound } from './sound';
import { renderQuality, setRenderQuality } from './renderDensity';

type Key = DeviceKey | 'language' | 'board' | 'master' | 'music' | 'effects' | 'menu';
type Row = {
  key: Key;
  title: string;
  hint: string;
  choices?: Record<string, string>;
  range?: boolean;
};
const glyphs: Record<string, string> = {
  screen: 'M3 4h18v13H3z M8 21h8 M12 17v4',
  audio: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  pointer: 'M4 3l16 10-7 1-4 7z M14 15l5 6',
  account: 'M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M4 21v-2c0-7 16-7 16 0v2',
};
function glyph(name: string) {
  return glyphs[name]
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
        glyphs[name] +
        '"/></svg>'
    : icon(name);
}
function categories() {
  const auto = L('自動', 'Auto', '자동');
  const board: Row = {
    key: 'board',
    title: L('盤面の描画品質', 'Board quality', '보드 그래픽 품질'),
    hint: L(
      '次の対戦から盤面と移動中のカードに適用します。',
      'Applies to the board and moving cards from your next duel.',
      '다음 대전부터 보드와 이동 중인 카드에 적용됩니다.',
    ),
    choices: {
      economy: L('軽量', 'Low', '경량'),
      balanced: L('高精細', 'High', '고해상도'),
      ultra: L('最高（最大4K）', 'Ultra (up to 4K)', '최고 (최대 4K)'),
    },
  };
  const master: Row = {
    key: 'master',
    title: L('マスター音量', 'Master volume', '전체 음량'),
    range: true,
    hint: L(
      'BGMと効果音の音量をまとめて調整します。',
      'Adjust music and effects together.',
      '배경음악과 효과음의 음량을 함께 조절합니다.',
    ),
  };
  const full: Row = {
    key: 'fullscreen',
    title: L('対戦時に全画面表示', 'Fullscreen on duel start', '대전 시작 시 전체 화면'),
    hint: L(
      '対応ブラウザで対戦開始時に全画面に切り替えます。',
      'Enter fullscreen when starting a duel in a supported browser.',
      '지원 브라우저에서 대전 시작 시 전체 화면으로 전환합니다.',
    ),
  };
  const stars: Row = {
    key: 'stars',
    title: L('HOMEの背景アニメーション', 'Home background motion', '홈 배경 애니메이션'),
    hint: L(
      '星空と海の動きを切り替えます。端末の動きの軽減設定を優先します。',
      'Animate the sky and sea. System reduced motion takes priority.',
      '하늘과 바다를 움직입니다. 기기의 동작 줄이기 설정이 우선합니다.',
    ),
  };
  const groups: { name: string; label: string; rows: Row[] }[] = [
    {
      name: 'settings',
      label: L('基本', 'General', '기본'),
      rows: [
        {
          key: 'language',
          title: L('表示言語', 'Language', '표시 언어'),
          hint: L(
            'メニューやカードの表示言語を変更します。',
            'Change the language of menus and cards.',
            '메뉴와 카드의 표시 언어를 변경합니다.',
          ),
          choices: { ja: '日本語', en: 'English', ko: '한국어' },
        },
        board,
        master,
        full,
        stars,
      ],
    },
    {
      name: 'screen',
      label: L('画面', 'Display', '화면'),
      rows: [
        board,
        {
          key: 'sky',
          title: L('HOMEの背景解像度', 'Home resolution', '홈 배경 해상도'),
          hint: L(
            '背景の描画上限です。画面サイズと端末の画素密度に合わせて描画します。',
            'Limit the background resolution according to display size and pixel density.',
            '화면 크기와 픽셀 밀도에 따라 배경 해상도의 상한을 설정합니다.',
          ),
          choices: { auto, '1080': '1080p', '1440': '1440p', '2160': '4K' },
        },
        {
          key: 'fps',
          title: L('HOMEのフレームレート', 'Home frame rate', '홈 프레임 속도'),
          hint: L(
            '背景の動きが重いときは30fpsに下げてください。',
            'Limit the animated background to 30 fps to reduce GPU load.',
            '배경이 끊기면 30fps로 낮춰 주세요.',
          ),
          choices: { '30': '30 fps', '60': '60 fps' },
        },
        {
          key: 'video',
          title: L('ロード中の背景動画', 'Loading video', '로딩 배경 영상'),
          hint: L(
            '次の西橋の映像から適用。端末の対応状況や通信環境により画質を下げます。',
            'For the next West Bridge scene. Device and network limits may lower quality.',
            '다음 서쪽 다리 장면부터 적용됩니다. 기기 및 네트워크에 따라 화질이 낮아질 수 있습니다.',
          ),
          choices: { auto, '1920': '1080p', '3840': '4K', still: L('静止画', 'Still', '정지 화면') },
        },
        stars,
        full,
      ],
    },
    {
      name: 'audio',
      label: L('サウンド', 'Audio', '사운드'),
      rows: [
        master,
        {
          key: 'music',
          title: L('BGM音量', 'Music volume', '배경음악 음량'),
          range: true,
          hint: L(
            'HOMEや対戦中のBGMを調整します。',
            'Adjust music in menus and duels.',
            '홈과 대전 중의 배경음악을 조절합니다.',
          ),
        },
        {
          key: 'effects',
          title: L('効果音量', 'Effects volume', '효과음 음량'),
          range: true,
          hint: L(
            '操作音と対戦中の効果音を調整します。',
            'Adjust interface and duel effects.',
            '조작음과 대전 효과음을 조절합니다.',
          ),
        },
        {
          key: 'hover',
          title: L('モード選択音', 'Mode hover sound', '모드 선택음'),
          hint: L(
            'HOMEで対戦モードにカーソルを合わせたときに音を鳴らします。',
            'Play a sound when highlighting a duel mode on Home.',
            '홈에서 대전 모드에 커서를 올리면 소리가 납니다.',
          ),
        },
        {
          key: 'menu',
          title: L('設定の操作音', 'Settings sounds', '설정 조작음'),
          hint: L(
            '設定やフレンド欄でボタンを押すと音が鳴ります。',
            'Play clicks in settings and the friends panel.',
            '설정과 친구 패널에서 버튼을 누르면 소리가 납니다.',
          ),
        },
      ],
    },
    {
      name: 'pointer',
      label: L('操作', 'Controls', '조작'),
      rows: [
        {
          key: 'tilt',
          title: L('カードの傾き', 'Card tilt', '카드 기울기'),
          hint: L(
            'マウスを重ねた手札や市場のカードがカーソルに合わせて傾きます。',
            'Tilt hand and market cards under the mouse pointer.',
            '마우스를 올리면 손패와 시장 카드가 기울어집니다.',
          ),
        },
        {
          key: 'clicks',
          title: L('クリック時の光', 'Click effects', '클릭 효과'),
          hint: L(
            'マウスを押したときの発光と長押しの演出を表示します。',
            'Show light effects on mouse clicks and holds.',
            '마우스를 클릭하거나 길게 누르면 빛이 나타납니다.',
          ),
        },
        {
          key: 'banners',
          title: L('バナーの自動切り替え', 'Rotate banners', '배너 자동 전환'),
          hint: L(
            'HOMEのお知らせを自動で切り替えます。手動でも切り替えられます。',
            'Rotate Home banners automatically. Manual selection stays available.',
            '홈 배너를 자동으로 전환합니다. 수동 전환도 가능합니다.',
          ),
        },
        full,
      ],
    },
    { name: 'account', label: L('その他', 'More', '기타'), rows: [] },
  ];
  return groups;
}

function read(key: Key) {
  switch (key) {
    case 'language':
      return getLang();
    case 'board':
      return renderQuality();
    case 'master':
      return String(Math.round(getSfxVolume() * 100));
    case 'effects':
    case 'music':
      return String(Math.round(getMix()[key] * 100));
    case 'menu':
      try {
        return localStorage.getItem('client-sound') === 'yes' ? 'on' : 'off';
      } catch {
        return 'off';
      }
    default:
      return preference(key);
  }
}
function apply(key: Key, value: string) {
  switch (key) {
    case 'language':
      setLang(value as Lang);
      break;
    case 'board':
      setRenderQuality(value);
      break;
    case 'master':
      setSfxVolume(Number(value) / 100);
      break;
    case 'music':
    case 'effects':
      setMix(key, Number(value) / 100);
      break;
    case 'menu':
      localStorage.setItem('client-sound', value === 'on' ? 'yes' : 'no');
      break;
    default:
      changePreference(key, value);
  }
}

function control({ key, title, choices, range }: Row) {
  const value = read(key);
  const attrs = 'id="pref-' + key + '" aria-labelledby="title-' + key + '" aria-describedby="hint-' + key + '"';
  if (range)
    return (
      '<div class="pref-scale"><input type="range" ' +
      attrs +
      ' min="0" max="100" value="' +
      value +
      '" style="--level:' +
      value +
      '%"><output>' +
      value +
      '%</output></div>'
    );
  if (!choices)
    return (
      '<input type="checkbox" class="lds-switch" role="switch" ' + attrs + (value === 'on' ? ' checked' : '') + '>'
    );
  const prev = L('前の値', 'Previous value', '이전 값'),
    next = L('次の値', 'Next value', '다음 값');
  return (
    '<div class="pref-choice"><button data-step="-1" aria-label="' +
    title +
    ' · ' +
    prev +
    '">' +
    icon('chev') +
    '</button><span>' +
    choices[value] +
    '</span><select ' +
    attrs +
    '>' +
    Object.entries(choices)
      .map(
        ([id, text]) =>
          '<option value="' + id + '"' + (id === value ? ' selected' : '') + '>' + text + '</option>',
      )
      .join('') +
    '</select><button data-step="1" aria-label="' +
    title +
    ' · ' +
    next +
    '">' +
    icon('chev') +
    '</button></div>'
  );
}

function shortcuts() {
  return [
    [
      'settings',
      'account',
      L('アカウント・公開設定・クーポン', 'Account, privacy & coupons', '계정・공개 설정・쿠폰'),
    ],
    ['invite', 'add', L('友達を招待', 'Invite friends', '친구 초대')],
    ['help', 'book', L('遊び方', 'How to play', '게임 방법')],
    ['inquiry', 'journal', L('お問い合わせ', 'Contact support', '고객 지원')],
  ]
    .map(
      ([action, name, label]) =>
        '<button class="pref-link" data-multi="' +
        action +
        '">' +
        glyph(name) +
        label +
        icon('chev') +
        '</button>',
    )
    .join('');
}

// The shell owns the modal and navigation. The parent owns language, sound and screen lifetimes.
export function mountSettings(dialog: HTMLDialogElement, signal: AbortSignal) {
  const doc = dialog.ownerDocument;
  dialog.dataset.design = '3';
  let active = 0;
  function render() {
    const groups = categories();
    const group = groups[active];
    const close = L('閉じる', 'Close', '닫기');
    const title = L('設定', 'Settings', '설정');
    const section = L('設定項目', 'Settings categories', '설정 항목');
    const symbol = `<svg class="pref-gear" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${settingsMark}</svg>`;
    dialog.innerHTML =
      '<div class="pref-wrap"><div class="pref-head">' +
      symbol +
      '<h2 id="pref-title" tabindex="-1" autofocus>' +
      title +
      '</h2><i aria-hidden="true">SYSTEM</i><button class="pref-close" data-close aria-label="' +
      close +
      '">' +
      closeMark +
      '</button></div>' +
      '<div class="pref-nav" role="tablist" aria-label="' +
      section +
      '">' +
      groups
        .map(
          ({ name, label }, i) =>
            '<button role="tab" aria-controls="pref-panel" id="pref-tab-' +
            i +
            '" aria-selected="' +
            (active === i) +
            '" tabindex="' +
            (active === i ? 0 : -1) +
            '" data-tab="' +
            i +
            '">' +
            glyph(name) +
            '<span>' +
            label +
            '</span></button>',
        )
        .join('') +
      '</div>' +
      '<div class="pref-panel" id="pref-panel" role="tabpanel" aria-labelledby="pref-tab-' +
      active +
      '">' +
      group.rows
        .map(
          ({ key, title, hint }, i) =>
            '<div class="pref-item" data-key="' +
            key +
            '"><div class="pref-copy"><label id="title-' +
            key +
            '" for="pref-' +
            key +
            '">' +
            title +
            '</label><div class="pref-detail ui-support" id="hint-' +
            key +
            '">' +
            hint +
            '</div></div>' +
            control(group.rows[i]) +
            '</div>',
        )
        .join('') +
      (group.name === 'account' ? shortcuts() : '') +
      (group.name === 'audio'
        ? '<button class="pref-test" data-test>' +
          icon('play') +
          L('効果音を試す', 'Test sound', '효과음 듣기') +
          '</button>'
        : '') +
      '</div>' +
      '<div class="pref-hint ui-support" aria-hidden="true"></div><div class="pref-foot"><span class="pref-status" role="status">' +
      icon('check') +
      L('この端末に自動保存', 'Autosaved on this device', '이 기기에 자동 저장') +
      '</span>' +
      (group.rows.length
        ? '<button data-reset>' + icon('undo') + L('初期値に戻す', 'Reset tab', '기본값 복원') + '</button>'
        : '') +
      '</div></div>';
    const rows = Array.from(dialog.querySelectorAll<HTMLElement>('.pref-item'));
    function highlight(el: HTMLElement) {
      dialog.querySelector<HTMLElement>('.pref-hint')!.textContent = el.querySelector('.pref-detail')!.textContent;
      for (const row of rows) row.classList.toggle('current', row === el);
    }
    for (const row of rows) {
      row.onpointerenter = () => highlight(row);
      row.onpointerdown = () => highlight(row);
      row.addEventListener('focusin', () => highlight(row));
      const key = row.dataset.key as Key;
      const input = row.querySelector<HTMLInputElement | HTMLSelectElement>('input,select')!;
      const save = () => {
        const value =
          input.type === 'checkbox' ? ((input as HTMLInputElement).checked ? 'on' : 'off') : input.value;
        try {
          apply(key, value);
          if (read(key) !== value) throw new Error();
          if (input.type === 'range') {
            input.style.setProperty('--level', value + '%');
            row.querySelector('output')!.textContent = value + '%';
          } else if (input.tagName === 'SELECT') {
            row.querySelector('.pref-choice span')!.textContent = (
              input as HTMLSelectElement
            ).selectedOptions[0].text;
          }
        } catch {
          reportError();
        }
      };
      if (input.type === 'range') input.oninput = save;
      else input.onchange = save;
      for (const button of row.querySelectorAll<HTMLButtonElement>('[data-step]'))
        button.onclick = () => {
          const select = input as HTMLSelectElement;
          select.selectedIndex =
            (select.selectedIndex + Number(button.dataset.step) + select.length) % select.length;
          save();
        };
    }
    if (rows.length) highlight(rows[0]);
    for (const tab of dialog.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
      tab.onclick = () => openTab(Number(tab.dataset.tab));
      tab.onkeydown = (e) => {
        const step = ['ArrowUp', 'ArrowLeft'].includes(e.key)
          ? -1
          : ['ArrowDown', 'ArrowRight'].includes(e.key)
            ? 1
            : 0;
        if (!step && !['Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        openTab(step ? (active + step + groups.length) % groups.length : e.key === 'Home' ? 0 : groups.length - 1);
      };
    }
    const test = dialog.querySelector<HTMLButtonElement>('[data-test]');
    if (test)
      test.onclick = () => {
        unlockSound();
        sfx('impact');
      };
    const reset = dialog.querySelector<HTMLButtonElement>('[data-reset]');
    if (reset)
      reset.onclick = () => {
        const status = dialog.querySelector<HTMLElement>('.pref-status')!;
        status.textContent =
          active === 0
            ? L('言語以外を戻しますか？', 'Reset except language?', '언어를 제외하고 초기화할까요?')
            : L('このタブの設定を戻しますか？', 'Reset this tab?', '이 탭을 초기화할까요?');
        const cancel = doc.createElement('button');
        cancel.textContent = L('キャンセル', 'Cancel', '취소');
        cancel.onclick = () => openTab(active);
        reset.before(cancel);
        reset.textContent = L('戻す', 'Reset', '복원');
        reset.onclick = () => {
          try {
            for (const { key } of group.rows) {
              if (key === 'language') continue;
              if (key === 'board') apply(key, 'balanced');
              else if (key === 'master') apply(key, '70');
              else if (key === 'music' || key === 'effects') apply(key, '100');
              else if (key === 'menu') apply(key, 'off');
              else localStorage.removeItem('lore-pref-' + key);
            }
            openTab(active);
          } catch {
            reportError();
          }
        };
        cancel.focus();
      };
  }
  function reportError() {
    render();
    dialog.querySelector<HTMLElement>('.pref-status')!.textContent = L(
      '保存できませんでした',
      'Could not save',
      '저장 실패',
    );
  }
  function openTab(i: number) {
    active = i;
    render();
    dialog.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus({ preventScroll: true });
  }
  dialog.addEventListener('pointerdown', unlockSound, { signal });
  dialog.addEventListener(
    'close',
    () => {
      document.dispatchEvent(new Event('lore:settings-close'));
      if (!doc.querySelector('dialog[open]')) {
        const home = document.querySelector<HTMLIFrameElement>('#nocturne-home');
        home?.contentDocument?.querySelector<HTMLElement>('[data-a=settings]')?.focus({ preventScroll: true });
      }
    },
    { signal },
  );
  doc.querySelector('[data-action=settings]')!.addEventListener('click', render, { signal });
  signal.addEventListener(
    'abort',
    onLangChange(() => {
      if (!dialog.open) return;
      const focus = doc.activeElement as HTMLElement | null;
      const step = focus?.dataset.step;
      render();
      dialog
        .querySelector<HTMLElement>(step ? '[data-key=language] [data-step="' + step + '"]' : '#pref-language')
        ?.focus();
    }),
    { once: true },
  );
}
