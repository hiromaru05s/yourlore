// 双景一閃 (01). Keep the two real illustrations in place while the route
// mounts. Both the aperture and the silver/amber bevel follow their divider.
const duration = 900;
const mix = (a, b, t) => a + (b - a) * t;
const lerp = ([x, y], [X, Y], k) => [mix(x, X, k), mix(y, Y, k)];
const { sin, PI: pi } = Math;
const clamp = (x) => Math.min(1, Math.max(0, x));

function makePainter(c, selection, content, lore) {
  const stamp = selection.querySelector('.stamp');
  const w = selection.getBoundingClientRect().width,
    H = selection.clientHeight;
  const { x, y, width, height } = stamp.getBoundingClientRect();
  const origin = [x + width / 2, y + height / 2];
  const extent = lore ? w : innerWidth,
    vertical = w / H <= 0.95;
  const unit = Math.min(H / 720, w / 960) ** 0.68;
  const dpi = Math.min(1.75, devicePixelRatio, 2048 / Math.max(H, extent));
  c.canvas.width = Math.ceil(extent * dpi);
  c.canvas.height = Math.ceil(H * dpi);
  c.canvas.style.width = extent + 'px';
  c.canvas.style.height = H + 'px';
  c.setTransform(dpi, 0, 0, dpi, 0, 0);
  const side = lore ? 1 : -1;
  const paint = lore
    ? ['#08234e', '#1368b8', '#80e5ff', '#efffff']
    : ['#42253a', '#b5552a', '#ffbf63', '#fff5be'];
  const tickets = [...selection.querySelectorAll('.ticket')].map((el) => {
    const chosen = el.classList.contains(lore ? 'lore' : 'rebirth');
    const art = el.querySelector('.scenery'),
      ribbon = el.querySelector('.ribbon');
    const veil = document.createElement('i');
    veil.style.cssText = 'position:absolute;inset:0;z-index:1';
    el.append(veil);
    return { chosen, art, ribbon, veil };
  });
  // The full-width HOME has its own account header and friends. Retire the
  // picker's edges with its artwork instead of leaving two sets on screen.
  const hud = lore && parent.document.getElementById('nocturne-home');
  const edges = hud ? [...document.querySelectorAll('body > header, #friends')] : [];
  let t = 0;
  const range = (a, b) => clamp((t - a) / (b - a));
  const go = (a, b) => {
    const u = range(a, b);
    return u * u * (3 - 2 * u);
  };
  const out = (a, b) => 1 - (1 - range(a, b)) ** 3;
  const pulse = (a, b, e) => go(a, b) * (1 - go(b, e));
  function poly(points, fill) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  // In LORE the native match menu is underneath this transparent iframe.
  // In the expedition the embedded title screen lies above the picker.
  function mask(points) {
    const polygon = points.map(([x, y]) => x.toFixed(2) + 'px ' + y.toFixed(2) + 'px');
    if (lore) {
      selection.style.clipPath =
        'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,' + polygon.join(',') + ',' + polygon[0] + ')';
    } else content.style.clipPath = 'polygon(' + polygon.join(',') + ')';
  }
  function star([x, y], r, angle = 0) {
    if (r <= 0.2) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(r, r);
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.12, paint[3]);
    glow.addColorStop(0.35, paint[2] + '8c');
    glow.addColorStop(1, paint[2] + '00');
    c.fillStyle = glow;
    c.fillRect(-1, -1, 2, 2);
    poly(
      [
        [-1.62, 0],
        [-0.12, -0.054],
        [0, -0.72],
        [0.12, -0.054],
        [1.62, 0],
        [0.12, 0.054],
        [0, 0.72],
        [-0.12, 0.054],
      ],
      '#fffef5',
    );
    c.restore();
  }
  function strip(fn, a, b, width, color, n = 32) {
    if (a >= b || width < 0.08) return;
    const top = [],
      bottom = [];
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        p = mix(a, b, u),
        [x, y] = fn(p),
        [xx, yy] = fn(p + 0.0001);
      const dx = xx - x,
        dy = yy - y,
        norm = (width * unit * 0.5 * sin(u * pi) ** 0.75) / (Math.hypot(dx, dy) || 1);
      top.push([x + dy * norm, y - dx * norm]);
      bottom.push([x - dy * norm, y + dx * norm]);
    }
    poly([...top, ...bottom.reverse()], color);
  }
  function edge(a, b, size, offset = 0) {
    const fn = (k) => lerp(a, b, k);
    strip(fn, -0.22, 1.22, size * 2, paint[0] + '44');
    strip(fn, -0.15, 1.15, size, paint[0]);
    strip(fn, -0.1, 1.1, size * 0.68, paint[1]);
    strip(fn, -0.1, 1.1, size * 0.31, paint[2]);
    strip(fn, -0.05, 1.05, size * 0.11, 'white');
    if (offset > 0 && offset < 1) star(fn(offset), unit * size * 1.35 * sin(pi * offset));
  }
  function seam() {
    const [cx, cy] = origin,
      k = go(0.13, 0.81),
      span = vertical ? H : extent;
    const slant = vertical ? H * 0.038 : w * 0.096;
    const line = (sign, u) =>
      vertical
        ? [extent * u, cy + slant * (1 - 2 * u) + sign * k * (span * 0.64)]
        : [
            cx + slant * (1 - 2 * u) + sign * k * ((sign === 1 ? extent - cx : cx) + slant + 60 * unit),
            H * u,
          ];
    if (k > 0) mask([line(-1, -0.1), line(1, -0.1), line(1, 1.1), line(-1, 1.1)]);
    const z = out(0, 0.27),
      shine = pulse(0, 0.27, 0.87);
    for (const sign of [-1, 1]) {
      const a = line(sign, 0.5 - z * 0.55),
        b = line(sign, 0.5 + z * 0.55);
      edge(a, b, (sign === side ? 44 : 19) * shine, sign === side ? z : 1 - z);
      for (let i = 1; i <= 3; i++) {
        const offset = sign * i * 13 * unit * shine;
        const fn = (p) => {
          const q = line(sign, p);
          q[vertical ? 1 : 0] += offset;
          return q;
        };
        strip(
          fn,
          -0.1 + 0.1 * i,
          1.15 - 0.08 * i,
          (i === 2 ? 4 : 1.8) * shine,
          i === 2 ? paint[2] : '#ffffff',
        );
      }
    }
    star(origin, 60 * unit * pulse(0, 0.12, 0.32));
  }
  return {
    draw(progress, controls) {
      t = progress;
      const retreat = 100 * go(0.22, 0.51);
      if (hud) hud.contentDocument?.documentElement.style.setProperty('--entry-controls', String(go(0.51, 0.73)));
      for (const el of edges) {
        el.style.translate = el.id === 'friends' ? `${retreat}% 0` : `0 -${retreat}%`;
      }
      c.clearRect(0, 0, extent, H);
      if (t < 0.81) {
        const shine = go(0, 0.4) * 220;
        for (const { chosen, art, ribbon, veil } of tickets) {
          veil.style.background = chosen
            ? `linear-gradient(116deg, transparent ${shine - 65}%, ${paint[2]}47 ${shine - 36}%, transparent ${shine - 28}%)`
            : `rgba(4,14,42,${out(0, 0.23) * 0.61})`;
          if (chosen) art.style.scale = String(1 + 0.048 * go(0.01, 0.42));
          ribbon.style.opacity = 1 - go(chosen ? 0.17 : 0.01, chosen ? 0.41 : 0.24);
          if (!chosen) ribbon.style.translate = -side * go(0, 0.45) * 23 * unit + 'px 0';
        }
        stamp.style.opacity = 1 - go(0.03, 0.22);
        seam();
      } else if (lore) selection.style.clipPath = 'inset(50%)';
      else content.style.clipPath = 'none';
      controls.forEach((el, i) => {
        const u = out(0.21 + i * 0.063, 0.79 + i * 0.069);
        el.style.opacity = String(u);
        el.style.translate = `${side * (1 - u) * 96 * unit}px ${(1 - u) * 12 * unit}px`;
      });
    },
    clear() {
      if (hud) hud.contentDocument?.documentElement.style.removeProperty('--entry-controls');
      for (const el of edges) el.style.translate = '';
      for (const { art, ribbon, veil } of tickets) {
        veil.remove();
        art.style.scale = ribbon.style.opacity = ribbon.style.translate = '';
      }
      stamp.style.opacity = selection.style.clipPath = content.style.clipPath = '';
    },
  };
}

// A slow save read must not reveal an empty frame. Hold the initial glint
// briefly, then hand off to the expedition's own loading/error view.
export function startDualEntry(name, frame, complete) {
  const lore = name === 'lore';
  const selection = document.querySelector('#selection'),
    content = document.querySelector('#content');
  const canvas = document.createElement('canvas');
  canvas.className = 'dual-entry';
  canvas.tabIndex = -1;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    complete();
    return;
  }
  document.body.append(canvas);
  let painter;
  const controls = [];
  let start,
    previous,
    request,
    finished = false,
    ready = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(request);
    window.removeEventListener('resize', finish);
    window.removeEventListener('pagehide', finish);
    painter?.clear();
    for (const el of controls) el.style.opacity = el.style.translate = '';
    canvas.remove();
    complete();
  };
  function bind() {
    const doc = lore ? parent.document : frame.contentDocument;
    const hud = lore && doc?.querySelector('#nocturne-home');
    if (hud) {
      ready = hud.style.visibility === 'visible';
      return;
    }
    const selectors = lore
      ? ['#ranked', '#online', '.home-deck']
      : ['.book-title', '.home-actions', '.cel-links', '.cel-tools'];
    const nodes = selectors.map((s) => doc?.querySelector(s));
    if (!nodes.every(Boolean)) return;
    controls.push(...nodes);
    if (lore) {
      ready = true;
      return;
    }
    const title = doc.querySelector('.book-title img');
    const hall = new frame.contentWindow.Image();
    hall.src = '/art/expedition/hall-daylight.webp';
    Promise.allSettled([hall.decode(), title.decode()]).then(() => { ready = true; });
  }
  let elapsed = 0;
  function tick(now) {
    try {
      painter ??= makePainter(ctx, selection, content, lore);
      start ??= now;
      if (!ready && !controls.length) bind();
      elapsed += now - (previous ?? now);
      previous = now;
      if (!ready && now - start < 1250) elapsed = Math.min(elapsed, duration * 0.12);
      if (elapsed >= duration) return finish();
      painter.draw(elapsed / duration, controls);
      request = requestAnimationFrame(tick);
    } catch (error) {
      finish();
      console.warn('Dual scene entrance skipped', error);
    }
  }
  window.addEventListener('resize', finish);
  window.addEventListener('pagehide', finish);
  canvas.focus({ preventScroll: true });
  request = requestAnimationFrame(tick);
  return finish;
}
