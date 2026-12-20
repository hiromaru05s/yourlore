const settle = 'cubic-bezier(.18,.75,.2,1)';
const surge = 'cubic-bezier(.65,.015,.24,1)';
const clamp = (t) => Math.min(1, Math.max(0, t));
const sweep = (from, to) => [{ transform: from }, { transform: to }];

export function mountPassages(table) {
  const nav = table.querySelector('#passages'),
    pane = table.querySelector('.focus-pane');
  const buttons = [...nav.querySelectorAll('button')];
  let take, run;
  function choose(index) {
    take = index;
    document.body.dataset.passage = take;
    nav.hidden = !compare;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.take === take)));
  }
  const params = new URL(location.href).searchParams;
  const compare = params.get('compare') === '1';
  const query = params.get('transition');
  choose(compare && buttons.some((b) => b.dataset.take === query) ? query : '2');
  nav.addEventListener('click', (e) => {
    const item = e.target.closest('[data-take]');
    if (!item) return;
    stop();
    choose(item.dataset.take);
    const url = new URL(location.href);
    url.searchParams.set('transition', take);
    history.replaceState({}, '', url);
  });
  function stop() {
    if (!run) return;
    cancelAnimationFrame(run.raf);
    run.tracks.forEach((a) => a.cancel());
    run.nodes.forEach((n) => n.remove());
    pane.style.removeProperty('clip-path');
    delete table.dataset.enter;
    run = null;
  }
  window.addEventListener('resize', stop);
  function start() {
    const session = (run = { tracks: [], nodes: [] });
    function add(parent, cls, tag = 'div') {
      const n = document.createElement(tag);
      n.className = cls;
      parent.append(n);
      session.nodes.push(n);
      return n;
    }
    function play(el, frames, duration, delay = 0, easing = settle) {
      const a = el.animate(frames, { duration, delay, easing, fill: 'both' });
      session.tracks.push(a);
      return a;
    }
    function finish() {
      Promise.allSettled(session.tracks.map((a) => a.finished)).then(() => {
        if (run === session) stop();
      });
    }
    return { table, pane, play, add, finish, session };
  }
  function capture(name) {
    const side = name === 'lore' ? 1 : -1;
    const button = table.querySelector('[data-route="' + name + '"]');
    const other = table.querySelector('.mode:not([data-route="' + name + '"])');
    const face = button.querySelector('.face');
    const rect = face.getBoundingClientRect(),
      room = table.getBoundingClientRect();
    const style = getComputedStyle(face);
    const [sx, sy] = style.backgroundSize.split(' ').map(parseFloat);
    return {
      button,
      face,
      other,
      side,
      angle: parseFloat(getComputedStyle(button).getPropertyValue('--tilt')),
      x: rect.x + rect.width / 2 - room.x,
      y: rect.y + rect.height / 2 - room.y,
      w: face.offsetWidth,
      h: face.offsetHeight,
      W: room.width,
      H: room.height,
      sx: sx / 100,
      sy: sy / 100,
      align: parseFloat(style.backgroundPositionX) / 100,
    };
  }
  function enter(source) {
    const fx = { ...start(), ...source };
    const { play, button, other, side, finish } = fx;
    table.dataset.enter = take;
    const duration = take === '1' ? 800 : take === '2' ? 990 : 1020;
    play(
      other,
      [
        { translate: '0 0', opacity: 1 },
        { translate: -side * 20 + '% 6%', opacity: 0 },
      ],
      duration * 0.58,
      45,
    );
    play(button.querySelector('.caption'), [{ opacity: 1 }, { opacity: 0 }], 160);
    play(
      button.querySelector('.face'),
      [{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }],
      260,
    );
    if (take === '1') immerse(fx);
    if (take === '2') deal(fx);
    if (take === '3') flow(fx);
    const items = [...pane.querySelector('#mode-options').children];
    items.forEach((item, i) => {
      play(
        item,
        [
          { opacity: 0, transform: 'translateX(' + -side * 28 + 'px)' },
          { opacity: 1, transform: 'none' },
        ],
        355,
        duration * 0.6 + i * 53,
      );
    });
    play(pane.querySelector('.back'), [{ opacity: 0 }, { opacity: 1 }], 240, duration * 0.7);
    play(
      pane.querySelector('.haze'),
      [{ opacity: 0.07 }, { opacity: 0.48 }, { opacity: 0.19 }],
      620,
      duration * 0.51,
    );
    finish();
  }
  function returnToTable(name) {
    const { add, play, finish } = start();
    const old = add(table, 'vista recede ' + (name === 'lore' ? 'was-lore' : ''));
    old.innerHTML = pane.querySelector('.vista').innerHTML;
    play(
      old,
      [
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(.94)' },
      ],
      320,
    );
    for (const el of table.querySelectorAll('.mode')) {
      const dir = el.classList.contains('left') ? -1 : 1;
      play(
        el,
        [
          { translate: dir * 12 + '% 12%', opacity: 0, scale: 0.85 },
          { translate: '0 0', opacity: 1, scale: 1 },
        ],
        385,
        el.dataset.route === name ? 65 : 15,
      );
    }
    play(nav, [{ opacity: 0 }, { opacity: 1 }], 240, 120);
    finish();
  }
  return {
    capture,
    enter,
    returnToTable,
    stop,
    get enabled() {
      return !!take && document.body.dataset.design === '3';
    },
  };
}

// The artwork in the face and the panorama is the same sheet. Match its crop in table coordinates.
function registerMural({ pane, add, play, x, y, w, h, W, sx, sy, align, side }, delay, duration, easing) {
  const mural = pane.querySelector('.mural'),
    m = mural.getBoundingClientRect();
  const originX = side < 0 ? 0 : W - m.width;
  const startX = x - w / 2 + w * (1 - sx) * align;
  const t =
    'translate(' +
    (startX - originX) +
    'px,' +
    (y - h / 2) +
    'px) scale(' +
    (w * sx) / m.width +
    ',' +
    (h * sy) / ((m.width * 941) / 1672) +
    ')';
  const base = add(mural, 'face-shade');
  play(base, [{ opacity: 1 }, { opacity: 0 }], duration * 0.72, delay);
  play(
    mural,
    [
      { transformOrigin: '0 0', transform: t },
      { transformOrigin: '0 0', transform: 'translate(0px,0px) scale(1,1)' },
    ],
    duration,
    delay,
    easing,
  );
}
function immerse(fx) {
  const { pane, button, add, play, x, y, w, h, W, H, angle } = fx;
  registerMural(fx, 85, 675, surge);
  const cut =
    'inset(' +
    (y - h / 2) +
    'px ' +
    (W - x - w / 2) +
    'px ' +
    (H - y - h / 2) +
    'px ' +
    (x - w / 2) +
    'px round ' +
    w * 0.03 +
    'px)';
  const tilt = 'rotate(' + angle + 'deg)';
  play(
    pane,
    [
      { clipPath: cut, transform: tilt },
      { clipPath: 'inset(0px 0px 0px 0px round 0px)', transform: 'rotate(0deg)' },
    ],
    675,
    85,
    surge,
  );
  play(pane, [{ transformOrigin: x + 'px ' + y + 'px' }, { transformOrigin: x + 'px ' + y + 'px' }], 760);

  play(pane, [{ opacity: 0 }, { opacity: 1 }], 100, 60);
  const rim = add(pane, 'inlay');
  play(
    rim,
    [
      { backgroundPosition: '100% 50%', opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { backgroundPosition: '0% 50%', opacity: 0 },
    ],
    630,
    75,
    'ease-in-out',
  );
  play(button, [{ opacity: 1 }, { opacity: 0 }], 220, 135);
}

// Three leaves peel up from the same stack and sweep across the table, in depth order.
function deal({ pane, button, face, add, play, x, y, w, h, W, H, side, angle }) {
  const style = getComputedStyle(face);
  const back = button.querySelectorAll('.stack i');
  for (let i = 0; i < 3; i++) {
    const leaf = add(pane.parentElement, 'fan-leaf');
    const sheet = i === 0 ? face : back[2 - i];
    Object.assign(leaf.style, {
      left: x - w / 2 + 'px',
      top: y - h / 2 + 'px',
      width: w + 'px',
      height: h + 'px',
      zIndex: 5 - i,
    });
    const front = add(leaf, i === 0 ? 'face' : 'recto');
    if (i === 0) front.style.background = style.background;
    const reverse = add(leaf, 'verso');
    const glint = add(reverse, 'inlay');
    const delay = 85 + i * 85;
    const radius = Math.max(W / w, H / h);
    const pose = (dx, dy, a, turn, s) =>
      'perspective(' +
      W * 1.45 +
      'px) translate(' +
      dx +
      'px,' +
      dy +
      'px) rotate(' +
      a +
      'deg) rotateY(' +
      -side * turn +
      'deg) scale(' +
      s +
      ')';
    play(sheet, [{ opacity: 1 }, { opacity: 0 }], 1, delay);
    // Opacity on the 3D parent would flatten the two sides during the turn.
    play(leaf, [{ visibility: 'hidden' }, { visibility: 'visible' }], 1, delay);
    play(
      leaf,
      [
        { transform: pose(side * i * w * 0.045, i * h * 0.027, angle + side * i * 5, 0, 1), offset: 0 },
        { transform: pose(-side * w * 0.1, -h * 0.065, side * 8, 36, 1.16), offset: 0.22 },
        {
          transform: pose(W / 2 - x, -h * 0.04, -side * 8, 163, Math.max(1.46, radius * 0.48)),
          offset: 0.49,
        },
        {
          transform: pose(W / 2 - x - side * W * 0.22, H / 2 - y, -side * 22, 180, radius * 1.19),
          offset: 0.73,
        },
        { transform: pose(W / 2 - x - side * W * 1.5, H * 0.18, -side * 38, 184, radius * 1.21), offset: 1 },
      ],
      730,
      delay,
      'cubic-bezier(.43,.05,.48,.97)',
    );
    play(glint, [{ backgroundPosition: '100% 50%' }, { backgroundPosition: '0% 50%' }], 400, delay + 170);
  }
  play(
    pane,
    [{ clipPath: side < 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }],
    365,
    539,
    surge,
  );
  play(pane.querySelector('.mural'), sweep('scale(1.13)', 'scale(1)'), 660, 445);
}

// A single scalloped boundary clips the new world and draws its wet, tapering ink edge.
function flow(fx) {
  const { session, pane, button, face, table, play, add, x, y, w, h, W, H, side, angle } = fx;
  const canvas = add(table, 'ink-wave', 'canvas');
  const resolution = Math.min(1.5, devicePixelRatio, 1700 / W);
  canvas.width = Math.round(W * resolution);
  canvas.height = Math.round(H * resolution);
  const ctx = canvas.getContext('2d');
  if (!ctx) return immerse(fx);
  ctx.scale(resolution, resolution);
  const palette =
    side < 0
      ? ['#281834', '#834338', '#e3934a', '#ffdc89', '#fff6ce']
      : ['#081639', '#20418a', '#448ad5', '#80e9ff', '#e4fbff'];
  const r = Math.hypot(Math.max(W - x, x), Math.max(H - y, y)) * 1.26;
  const ink = add(face, 'inlay');
  play(
    ink,
    [
      { backgroundPosition: '100% 50%', opacity: 0 },
      { opacity: 1 },
      { backgroundPosition: '0% 50%', opacity: 0 },
    ],
    390,
  );
  play(button, [{ opacity: 1 }, { opacity: 0 }], 280, 380);
  registerMural(fx, 105, 745, 'cubic-bezier(.27,.45,.24,1)');
  const clock = play(canvas, [{ opacity: 1 }, { opacity: 1 }], 1000, 0, 'linear');
  const spin = (angle * Math.PI) / 180;
  const tau = 2 * Math.PI;
  const size = Math.min(w, h);
  const count = 160;
  function paint() {
    const time = clock.currentTime || 0;
    const u = clamp((time - 115) / 820);
    const t = u * u * (3 - 2 * u);
    const flare = Math.sin(t * Math.PI);
    ctx.clearRect(0, 0, W, H);
    const path = [];
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      const src = 0.483 / Math.pow(Math.pow(ca / w, 12) + Math.pow(sa / h, 12), 1 / 12);
      const b = a + spin + side * t * 0.46;
      const wave =
        Math.sin(5 * a + u * 5) +
        0.69 * Math.sin(9 * a - u * 8) +
        0.32 * Math.cos(17 * a + u * 7) +
        0.16 * Math.sin(29 * a - u * 12);
      const reach = src + (r - src) * t + wave * flare * size * 0.135;
      const px = x + Math.cos(b) * reach,
        py = y + Math.sin(b) * reach;
      path.push([px, py, b]);
    }
    pane.style.clipPath =
      'polygon(' + path.map(([a, b]) => a.toFixed(1) + 'px ' + b.toFixed(1) + 'px').join(',') + ')';
    ctx.lineJoin = 'round';
    const outline = new Path2D();
    for (const [px, py] of path) outline.lineTo(px, py);
    outline.closePath();
    const thickness = 1 + flare * size * 0.052;
    ctx.shadowColor = palette[2];
    ctx.shadowBlur = 12 * flare;
    for (const [factor, color] of [
      [2.2, palette[0]],
      [1.8, palette[1]],
      [1.25, palette[2]],
      [0.57, palette[3]],
      [0.13, palette[4]],
    ]) {
      ctx.lineWidth = factor * thickness;
      ctx.strokeStyle = color;
      ctx.stroke(outline);
      ctx.shadowBlur = 0;
    }
    // Broad tongues split into narrow nibs on the outer edge, sharing the front's velocity.
    for (let n = 0; n < 28; n++) {
      const [cx, cy, heading] = path[Math.floor((n * count) / 28)];
      const length = size * flare * (0.1 + 0.12 * (1 + Math.sin(n * 4 + 7 * u)));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      ctx.scale(length, length * (n % 2 ? 1 : -1));
      for (const [weight, tone] of [
        [1, 0],
        [0.91, 1],
        [0.75, 2],
        [0.42, 3],
        [0.15, 4],
      ]) {
        ctx.fillStyle = palette[tone];
        ctx.beginPath();
        ctx.moveTo(-0.12, -0.35 * weight);
        ctx.bezierCurveTo(0.42, -0.25 * weight, 0.45, 0.65 * weight, 1, 0.18);
        ctx.bezierCurveTo(0.45, 0.8 * weight, 0.3, 0.24 * weight, -0.12, 0.24 * weight);
        ctx.fill();
      }
      ctx.restore();
      const ribbon = new Path2D();
      const start = Math.floor((n * count) / 28) % count;
      const span = 5 + (n % 9);
      for (let j = 0; j <= 2 * span; j++) {
        const k = j <= span ? j : 2 * span - j;
        const [px, py, b] = path[(start + k) % count];
        const q = k / span;
        const z =
          (n % 3 === 0 ? -1 : 1) *
          thickness *
          (1 + Math.sin(q * Math.PI) * ((n % 5) + 1) * (j <= span ? 1 : 0.68));
        ribbon.lineTo(px + Math.cos(b) * z, py + Math.sin(b) * z);
      }
      ctx.fillStyle = palette[1 + (n % 4)];
      ctx.fill(ribbon);
    }
    if (time < 1000) session.raf = requestAnimationFrame(paint);
  }
  pane.style.clipPath = 'inset(50%)';
  play(pane, [{ opacity: 0 }, { opacity: 1 }], 185, 105);
  play(canvas, [{ opacity: 0 }, { opacity: 1 }], 142, 20);
  paint();
}
