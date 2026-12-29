// Angles, displacement and light all sample the same damped motion.
// Coordinates are multiples of the short edge. The glass is z=0.
export function floatCard(stage: HTMLElement) {
  const [pitch, yaw, depth, lift, travel, speed, dragBoost] = [13, 17, 0.174, 0.155, 0.05, 18, 1.3];
  const [lx, ly, softness, darkness] = [0.53, 0.7, 0.21, 0.69];
  const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const abort = new window.AbortController();
  const on = (el: EventTarget, name: string, fn: EventListener) =>
    el.addEventListener(name, fn, { signal: abort.signal });
  const ground = stage.parentElement!.querySelector<HTMLElement>('.ground')!;
  const print = stage.querySelector<HTMLElement>('.print')!;
  const shadow = ground.querySelector<HTMLElement>('.shadow')!;
  const air = ground.querySelector<HTMLElement>('.aerial')!;
  let width = 0;
  function measure() {
    width = stage.offsetWidth;
    ground.style.cssText =
      '--card-w:' +
      stage.offsetWidth +
      'px;width:' +
      stage.offsetWidth +
      'px;height:' +
      stage.offsetHeight +
      'px;left:' +
      stage.offsetLeft +
      'px;top:' +
      stage.offsetTop +
      'px';
    paint();
  }
  const value = [0, 0, 0],
    velocity = [0, 0, 0],
    goal = [0, 0, 0];
  let frame = 0,
    last = 0,
    drag: { x: number; y: number } | null = null;
  const { sin, cos, PI } = Math;
  function paint() {
    const [x, y, h] = value,
      w = width;
    const a = (-y * pitch * PI) / 180,
      b = (x * yaw * PI) / 180;
    const z = depth + h * lift,
      u = travel * x,
      v = travel * y - 0.035 * h;
    print.style.transform =
      'translate3d(' + u * w + 'px,' + v * w + 'px,' + z * w + 'px) rotateX(' + a + 'rad) rotateY(' + b + 'rad)';
    // Project the rotated basis onto the glass along the direction of the light.
    // Far corners throw a longer shadow, near corners shrink the penumbra.
    const dx = cos(b) - lx * cos(a) * sin(b),
      dy = sin(a) * sin(b) - ly * cos(a) * sin(b);
    const ex = lx * sin(a),
      ey = cos(a) + ly * sin(a);
    shadow.style.transform = 'matrix(' + [dx, dy, ex, ey, (u + z * lx) * w, (v + z * ly) * w].join(',') + ')';
    shadow.style.filter = 'blur(' + w * z * softness + 'px)';
    shadow.style.opacity = String(darkness * (1 - h * 0.32));
    air.style.transform =
      'translate(' +
      (u * 0.6 + z * lx * 0.46) * w +
      'px,' +
      (v * 0.5 + z * ly * 0.53) * w +
      'px) scale(' +
      (1.08 + h * 0.08) +
      ')';
    air.style.opacity = String(0.52 - h * 0.13);
    const set = (k: string, n: string) => print.style.setProperty('--' + k, n);
    set('gx', 50 + x * 32 + y * 7 + '%');
    set('gy', 43 + y * 30 + '%');
    set('sheen', (0.016 + h * 0.6).toFixed(3));
    set('bearing', 114 + 19 * x - 10 * y + 'deg');
    set('shift', 48 + 30 * x + 17 * y + '%');
    set('edge', (0.22 + h * 0.76).toFixed(3));
    set('shadowEdge', (Math.max(Math.abs(x), Math.abs(y)) * 0.15).toFixed(3));
  }
  function tick(now: number) {
    const dt = Math.max(0.001, Math.min(0.045, (now - last) / 1000));
    last = now;
    let settled = true;
    for (let i = 0; i < 3; i++) {
      const omega = i === 2 ? speed - 2 : speed,
        delta = value[i] - goal[i],
        v = velocity[i] + omega * delta;
      const drop = Math.exp(-dt * omega);
      velocity[i] = (velocity[i] - omega * v * dt) * drop;
      value[i] = goal[i] + (delta + dt * v) * drop;
      if (Math.abs(delta) > 0.0003 || Math.abs(velocity[i]) > 0.004) settled = false;
    }
    if (settled)
      for (let i = 0; i < 3; i++) {
        value[i] = goal[i];
        velocity[i] = 0;
      }
    paint();
    frame = settled ? 0 : requestAnimationFrame(tick);
  }
  function update(x: number, y: number, h: number) {
    goal[0] = x;
    goal[1] = y;
    goal[2] = h;
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function move(e: PointerEvent) {
    if (motion?.matches || !e.isPrimary || (e.pointerType === 'touch' && !drag)) return;
    const box = stage.getBoundingClientRect(),
      limit = (n: number) => Math.max(-1, Math.min(1, n));
    const x = ((e.clientX - box.left) / box.width) * 2 - 1,
      y = ((e.clientY - box.top) / box.height) * 2 - 1;
    const tx = drag ? ((e.clientX - drag.x) / box.width) * 1.35 : 0,
      ty = drag ? ((e.clientY - drag.y) / box.height) * 1.35 : 0;
    const k = drag ? dragBoost : 1;
    update(limit(x + tx) * k, limit(y + ty) * k, drag ? 1 : 0.68);
  }
  function clear() {
    drag = null;
    stage.classList.remove('held');
    update(0, 0, 0);
  }
  on(stage, 'pointerenter', move as EventListener);
  on(stage, 'pointermove', move as EventListener);
  on(stage, 'pointerdown', (event) => {
    const e = event as PointerEvent;
    if (e.button || !e.isPrimary || motion?.matches) return;
    drag = { x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('held');
    move(e);
  });
  on(stage, 'pointerleave', () => {
    if (!drag) clear();
  });
  on(stage, 'pointerup', clear);
  on(stage, 'pointercancel', clear);
  on(stage, 'lostpointercapture', clear);
  on(window, 'blur', clear);
  on(window, 'resize', measure);
  if (motion) on(motion, 'change', clear);
  measure();
  return () => {
    abort.abort();
    if (frame) window.cancelAnimationFrame(frame);
    stage.classList.remove('held');
  };
}
