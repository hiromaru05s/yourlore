// Positions are in the 960 × 540 composition of dual-records.png. The canvas
// stays inside the moving face, using the same responsive crop as its artwork.
const gold = '#ffad42', ice = '#38baff', tau = Math.PI * 2;
const { sin, cos, PI } = Math;
const cycle = t => t - Math.floor(t);
const pulse = t => Math.max(0, sin(t)) ** 4;

function glow(c, x, y, radius, tint, strength) {
  const light = c.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, tint);
  light.addColorStop(.32, tint + '77');
  light.addColorStop(1, tint + '00');
  c.globalAlpha = strength;
  c.fillStyle = light;
  c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function star(c, x, y, size, tint) {
  glow(c, x, y, size * 2.6, tint, .85);
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.globalAlpha = .98;
  c.fillStyle = '#fffef0';
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.lineTo(1, 0);
    c.quadraticCurveTo(.08, .08, 0, 1);
    c.rotate(PI / 2);
  }
  c.fill();
  c.restore();
}

// A moving, tapered section of a painted contour. A wider coloured stroke
// leads into a fine hot edge and a point of reflected light.
function trace(c, path, phase, length, tint, intensity) {
  const end = phase * (1 + length);
  const head = path(end);
  const fade = Math.min(1, phase * 10, (1 - phase) * 6);
  for (let i = 0; i < 10; i++) {
    const fraction = (i + 1) / 10;
    const from = end - length * (1 - i / 10);
    if (from > 1) break;
    const a = path(from);
    const b = path(from + length / 10);
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = 7 * fraction;
    c.strokeStyle = tint;
    c.globalAlpha = .5 * fraction * fade * intensity;
    c.stroke();
    c.lineWidth = 2.1 * fraction;
    c.globalAlpha = fraction * fade * intensity;
    c.strokeStyle = '#fffde7';
    c.stroke();
  }
  if (end < 1) star(c, head.x, head.y, (4 + 6 * pulse(phase * tau)) * fade * intensity, tint);
}

function contour(d) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const total = path.getTotalLength();
  const points = Array.from({length: 401}, (_, i) => path.getPointAtLength(total * i / 400));
  return p => points[Math.max(0, Math.min(400, Math.round(400 * p)))];
}
const spine = contour('M106 284 L135 218 Q143 214 153 221 L215 248');
const mantle = contour('M150 80 Q171 73 210 108 L249 132 Q256 136 235 142 Q181 164 177 190');
const trim = contour('M170 200 Q201 229 228 253 Q250 276 292 302 L377 356');
const hand = contour('M683 284 L738 363 L835 342 L756 266 L724 271');
const thread = contour('M833 342 C855 302 911 309 943 288 S988 247 994 234');
const hood = contour('M667 147 Q744 92 755 101 Q770 109 797 159 Q800 165 771 174 L741 200');

function record(c, right, t, focus) {
  const tint = right ? ice : gold;
  const beat = pulse(t * 1.45 + (right ? 0 : 2.5));
  const energy = .52 + .28 * beat + .2 * focus;
  c.lineCap = 'round';
  if (right) {
    glow(c, 753, 311, 82, ice, energy * .74);
    trace(c, hand, cycle(t * .29), .28, ice, energy);
    trace(c, hood, cycle(t * .205 + .38), .29, ice, energy);
    // The card's corner feeds the original blue filament and its peeling tip.
    glow(c, 834, 342, 49, ice, energy);
    trace(c, thread, cycle(t * .62 + .28), .48, ice, 1);
    star(c, 834, 342, 6 + 14 * beat + 7 * focus, ice);
    star(c, 753, 310, 4 + 12 * pulse(t * 1.45 + .64), ice);
  } else {
    glow(c, 153, 222, 93, gold, energy);
    trace(c, spine, cycle(t * .34 + .26), .39, gold, 1);
    trace(c, mantle, cycle(t * .23 + .62), .32, gold, energy);
    trace(c, trim, cycle(t * .23 + .91), .36, gold, energy);
    star(c, 169, 199, 5 + 14 * beat + 7 * focus, gold);
  }
  // Wind unfurls fine ribbons from the page block / the tip of the playing card.
  for (let i = 0; i < 3; i++) {
    const p = cycle(t * .39 + i / 3);
    const x = right ? 834 : 135, y = right ? 342 : 218;
    const dx = (right ? 146 : -114) * p;
    const dy = (right ? -102 : -172) * p;
    const bend = (16 + i * 9) * sin(t * 2 + i) * p;
    c.globalAlpha = sin(PI * p) * energy;
    c.fillStyle = right ? '#85eaff' : '#ffdf8c';
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + bend, y + dy * .55, x + dx - bend, y + dy * .45, x + dx, y + dy);
    c.bezierCurveTo(x + dx - bend + 3, y + dy * .46, x + bend + 4, y + dy * .55, x, y);
    c.fill();
  }
  for (let i = 0; i < 19; i++) {
    const p = cycle(t * (.21 + i % 5 * .035) + i * .618);
    const x = (right ? 834 + 99 * p : 139 - 93 * p) + (16 + p * 56) * sin(6 * p + i * 3.6);
    const y = (right ? 342 : 218) - p * (120 + i % 6 * 18);
    const r = (2 + i % 4 + focus * 2) * sin(p * PI);
    glow(c, x, y, r * 2.5, tint, energy * .72);
    c.fillStyle = '#fffde2';
    c.globalAlpha = .92;
    c.beginPath();
    c.ellipse(x, y, .42 * r, .9 * r, i + t * 2, 0, tau);
    c.fill();
  }
}

// Sunlit leaves turning on their long axis, with a shadow that tightens
// and catches up as the leaf descends towards the felt.
function leaf(c, t, i, width, height) {
  const p = cycle(.09 * t + .237 * i);
  const angle = 9 * p + 3 * i;
  const x = width * (.035 + .098 * i + .276 * p) - 46 * cos(angle);
  const y = (height + 70) * p - 35 + 19 * sin(angle);
  const lift = 1 - p;
  const size = .63 + .17 * (i % 3);
  glow(c, x + lift * 38, y + lift * 45, 24 * size, '#01091a', .36);
  c.save();
  c.translate(x, y);
  c.rotate(.85 + sin(angle) + p * tau);
  c.scale(size, size * cos(angle * 1.9));
  c.globalAlpha = .88;
  c.beginPath();
  c.moveTo(-13, 0);
  c.quadraticCurveTo(-6, -9, 13, -2);
  c.quadraticCurveTo(-6, 10, -13, 0);
  c.fillStyle = '#dc8930';
  c.fill();
  c.beginPath();
  c.moveTo(-13, 0);
  c.quadraticCurveTo(-6, -9, 13, -2);
  c.quadraticCurveTo(-2, -2, -13, 0);
  c.fillStyle = '#ffedab';
  c.fill();
  c.restore();
}

function windowLight(c, t, width, height) {
  // Backlit cloth, anchored at the window on the top left of the table.
  const wind = sin(t * .72) + .42 * sin(t * 1.32);
  const wash = c.createLinearGradient(0, 0, 220, 440);
  wash.addColorStop(0, '#ffe4a8');
  wash.addColorStop(.45, '#ffba6952');
  wash.addColorStop(1, '#ffcf8a00');
  for (let i = 0; i < 7; i++) {
    const x = i * 48 - 108 + wind * 7;
    const drift = i * 24 + wind * 35 + 95;
    const width = 8 + (i * 29) % 54;
    c.globalAlpha = .105 + .068 * sin(t * 1.1 + i);
    c.fillStyle = wash;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + width, 0);
    c.lineTo(x + width * 2 + drift, 470);
    c.lineTo(x + drift, 470);
    c.fill();
  }
  glow(c, 120 + 46 * wind, 65, 280, '#ffce83', .25 + .11 * sin(t * 1.27));
  for (let i = 0; i < 35; i++) {
    const x = cycle(.618 * i) * 346 - 65 + 15 * sin(t + i);
    const y = 110 + 310 * cycle(.383 * i) - .3 * x + wind * 8;
    c.save();
    c.translate(x, y);
    c.rotate(.45 + .32 * sin(i + t));
    c.scale(1, .44);
    glow(c, 0, 0, 18 + i % 6 * 4, '#ffc377', .24 * pulse(t * .83 + i));
    c.restore();
  }
  for (let i = 0; i < 4; i++) leaf(c, t, i, width, height);
  for (let i = 0; i < 50; i++) {
    const p = cycle(t * (.054 + .008 * (i % 7)) + .317 * i);
    const x = (width - 60) * cycle(i * .618) + p * 96 + 18 * sin(t + i);
    const y = (height + 32) * p - 16 + 12 * sin(t * .63 + i);
    const r = sin(PI * p) * (.55 + .37 * (i % 6));
    const warm = cycle(i * .618) < .5;
    glow(c, x, y, r * 5, warm ? gold : ice, .26);
    c.fillStyle = warm ? '#ffedb3' : '#b7ecff';
    c.globalAlpha = .43 + .37 * sin(t * 2 + i);
    c.beginPath();
    c.ellipse(x, y, r * (.64 + .3 * sin(i + t * 3)), r, i + t, 0, tau);
    c.fill();
  }
}

export function mountTableLight(table) {
  const layers = [table.querySelector('.keyart'), ...table.querySelectorAll('.mode .face')].map((host, i) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'table-light';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    return { host, canvas, ctx, button: host.closest('.mode'), right: i === 2, focus: 0 };
  });
  function size() {
    for (const layer of layers) {
      const { canvas, host, button } = layer;
      const w = host.clientWidth, h = host.clientHeight;
      const scale = button ? Math.min(2, devicePixelRatio + .35, 780 / w) : Math.min(1, 1200 / w, 1200 / h);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      if (button) {
        const style = getComputedStyle(host);
        const [sx, sy] = style.backgroundSize.split(' ').map(v => parseFloat(v) / 100);
        const align = parseFloat(style.backgroundPositionX) / 100;
        layer.transform = [canvas.width * sx / 960, 0, 0, canvas.height * sy / 540, canvas.width * (1 - sx) * align, 0];
      } else {
        // Keep the dust and leaf silhouettes round on tall or wide screens.
        const unit = Math.sqrt(canvas.width * canvas.height / (960 * 540)) || 1;
        layer.transform = [unit, 0, 0, unit, 0, 0];
        layer.width = canvas.width / unit;
        layer.height = canvas.height / unit;
      }
    }
  }
  let raf, last, time = 0;
  function paint(now) {
    raf = requestAnimationFrame(paint);
    if (now - last < 32) return;
    const dt = Math.min(.08, (now - last) / 1000);
    last = now;
    time += dt;
    for (const layer of layers) {
      const { canvas, ctx, transform, button, right } = layer;
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(...transform);
      if (button) {
        layer.focus += (Number(button.matches(':hover,:focus-visible')) - layer.focus) * dt * 9;
        record(ctx, right, time, layer.focus);
        // Reflected light races along the foil as the illustration brightens.
        ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / 460, 0, 0);
        const p = cycle(time * .22 + (right ? .5 : 0));
        const x = right ? 400 * (1 - p) : 400 * p;
        const tint = right ? ice : gold;
        glow(ctx, x, 0, 78, tint, .34 + layer.focus * .28);
        star(ctx, x, 2, (7 + 11 * layer.focus) * sin(PI * p), tint);
      } else windowLight(ctx, time, layer.width, layer.height);
    }
  }
  const resize = new ResizeObserver(size);
  return enabled => {
    if (enabled === !!raf || layers.some(layer => !layer.ctx)) return;
    if (enabled) {
      for (const { host, canvas } of layers) {
        host.append(canvas);
        resize.observe(host);
      }
      size();
      last = performance.now() - 33;
      paint(performance.now());
    } else {
      cancelAnimationFrame(raf);
      raf = undefined;
      resize.disconnect();
      for (const layer of layers) {
        layer.focus = 0;
        layer.canvas.remove();
        layer.canvas.width = 0;
      }
    }
  };
}
