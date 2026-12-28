// Fetch only the selected high-resolution plate. The live lens keeps its
// smaller mipmapped textures throughout, including while the plate is open.
const plates = [
  '/art/home/observations/rank.webp',
  '/art/home/observations/normal.webp',
  '/art/home/observations/story.webp',
  '/art/home/observations/league.webp',
  '/art/home/observations/bag.webp',
  '/art/home/observations/mail.webp',
  '/art/home/observations/achievements.webp',
  '/art/home/observations/pass.webp',
  '/art/home/observations/quests.webp',
];
const japanese = [
  'ビブリオン闘技場',
  '図書館の親善戦',
  'ビブリオン王国',
  '八つの玉座',
  'リオの鞄',
  '郵便受付',
  '記録の書庫',
  '演習場',
  'ギルドの依頼所',
];
function button(css: string, name: string, path: string) {
  return (
    '<button class="' +
    css +
    '" aria-label="' +
    name +
    '"><svg viewBox="0 0 24 24"><path d="' +
    path +
    '"/></svg></button>'
  );
}
export function observer(previews: string[]) {
  const lang = document.documentElement.lang;
  const L = (ja: string, en: string, ko: string) => (lang === 'ja' ? ja : lang === 'ko' ? ko : en);
  const names =
    lang === 'ja'
      ? japanese
      : lang === 'ko'
        ? [
            '비블리온 투기장',
            '도서관 친선전',
            '비블리온 왕국',
            '여덟 개의 왕좌',
            '리오의 가방',
            '우편 창구',
            '기록의 서고',
            '연습장',
            '길드 의뢰소',
          ]
        : [
            'Biblion Arena',
            'Friendly Duel at the Library',
            'Kingdom of Biblion',
            'Eight Thrones',
            'Rio’s Satchel',
            'Post Office',
            'Hall of Records',
            'Training Grounds',
            'Guild Hall',
          ];
  const dialog = document.createElement('dialog');
  dialog.id = 'observation';
  dialog.ariaLabel = L('アチューンの眼差し', 'Attune’s Gaze', '아튠의 시선');
  dialog.innerHTML =
    '<div class="wash"></div><div class="plate"><img draggable="false"></div>' +
    button('exit', L('閉じる', 'Close', '닫기'), 'M6 6L18 18M18 6L6 18') +
    button(
      'magnify',
      L('拡大・縮小', 'Zoom', '확대 및 축소'),
      'M18 18l4 4 M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M7 10h6M10 7v6',
    ) +
    '<div class="tools">' +
    button('prev', L('前の景色', 'Previous artwork', '이전 장면'), 'M15 5L8 12L15 19') +
    '<div class="plate-title" aria-live="polite"></div>' +
    button('next', L('次の景色', 'Next artwork', '다음 장면'), 'M9 5L16 12L9 19') +
    '</div>';
  document.body.append(dialog);
  const get = (s: string) => dialog.querySelector<HTMLElement>(s)!;
  const frame = get('.plate'),
    img = get('img') as HTMLImageElement;
  let current = 0,
    zoom = 1,
    x = 0,
    y = 0,
    drag = false,
    startX = 0,
    startY = 0,
    lastX = 0,
    lastY = 0,
    revision = 0;
  function fit() {
    const edge = Math.min(innerWidth, innerHeight) * zoom;
    const bound = (a: number, l: number) =>
      Math.sign(a) * Math.min(Math.abs(a), Math.max(0, (edge - l) * 0.5));
    x = bound(x, innerWidth);
    y = bound(y, innerHeight);
    frame.classList.toggle('expanded', zoom > 1);
    img.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
  }
  function toggle(cx = innerWidth / 2, cy = innerHeight / 2) {
    zoom = zoom > 1 ? 1 : Math.max(2, Math.min(5, 4096 / Math.min(innerWidth, innerHeight)));
    x = (innerWidth / 2 - cx) * zoom;
    y = (innerHeight / 2 - cy) * zoom;
    fit();
  }
  function show(number: number) {
    current = (number + names.length) % names.length;
    const i = current,
      ticket = ++revision;
    zoom = 1;
    fit();
    img.alt = names[i];
    img.src = previews[i];
    get('.wash').style.backgroundImage = 'url("' + previews[i] + '")';
    const title = get('.plate-title');
    title.innerHTML = '<small>0' + (i + 1) + '  /  09</small>' + names[i];
    const hq = new Image();
    hq.onload = () => {
      if (ticket !== revision) return;
      img.src = hq.src;
      title.querySelector('small')!.textContent =
        '0' + (i + 1) + '  /  09     ·     ' + hq.naturalWidth + ' PX';
    };
    hq.src = plates[i];
  }
  get('.next').onclick = () => show(current + 1);
  get('.prev').onclick = () => show(current - 1);
  get('.exit').onclick = () => dialog.close();
  get('.magnify').onclick = () => toggle();
  frame.onpointerdown = (e) => {
    frame.setPointerCapture(e.pointerId);
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    drag = true;
  };
  frame.onpointermove = (e) => {
    if (!drag || zoom === 1) return;
    x += e.clientX - lastX;
    y += e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    fit();
  };
  frame.onpointerup = (e) => {
    if (!drag) return;
    drag = false;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) < 6) toggle(e.clientX, e.clientY);
    else if (zoom === 1 && Math.abs(e.clientX - startX) > 42) show(current + (e.clientX < startX ? 1 : -1));
  };
  frame.onpointercancel = () => (drag = false);
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      show(current + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  dialog.onclose = () => {
    revision++;
    img.removeAttribute('src');
    get('.wash').style.backgroundImage = '';
    drag = false;
  };
  window.addEventListener('resize', () => {
    if (dialog.open) fit();
  });
  return (i: number) => {
    show(i);
    dialog.showModal();
  };
}
