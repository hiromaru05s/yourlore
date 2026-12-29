import assert from 'node:assert/strict';
import { apiFixture } from './helpers/api-fixture.mjs';
import { profileSamples } from './fixtures/publicProfile.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5374';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const fallback of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await apiFixture(page, ({ url }) => profileSamples(url.replace('/api/', '/')));
    await page.addInitScript(() => {
      if (window !== window.top) return;
      const trace = window.openingTrace = { solo: false, frozen: false };
      const pattern = CanvasRenderingContext2D.prototype.createPattern;
      CanvasRenderingContext2D.prototype.createPattern = function (source, repeat) {
        // The glass is cached at 100%. A snapshot containing the motes
        // would leave an immobile duplicate over the moving sky.
        if (this.canvas.matches('.rift-pane') && source.matches?.('.rift-current')) trace.frozen = true;
        return pattern.call(this, source, repeat);
      };
      // Sample at paint time so removal and insertion in one task cannot
      // masquerade as a visible dissolve during the progress bar.
      document.addEventListener('DOMContentLoaded', () => {
        function sample() {
          const root = document.getElementById('startup');
          if (!root) return;
          const progress = root.querySelector('progress')?.value;
          const dial = root.querySelector('.loading-dial');
          if (document.querySelector('[data-asucraft]') && dial?.style.opacity && +dial.style.opacity > 0) {
            const bar = root.querySelector('.rift-meter');
            if (!root.querySelector('.rift-current') || !Number(bar?.style.opacity)) trace.solo = true;
          }
          if (root.querySelector('.rift-mana') && progress > 0) trace.erosion ??= progress;
          if (root.querySelector('.rift-mana')) trace.lastLogo = progress;
          if (root.querySelector('.rift-residue')) trace.residue ??= progress;
          if (root.querySelector('.rift-start')) { trace.ready = progress; return; }
          requestAnimationFrame(sample);
        }
        sample();
      });
    });
    if (fallback) await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' && window !== window.top ? null : get.call(this, kind, ...args);
      };
    });
    if (!fallback) await page.addInitScript(() => {
      // Record the nine main faces separately from the paired secondary plates.
      const proto = WebGL2RenderingContext.prototype, locations = new WeakSet();
      const lookup = proto.getUniformLocation, submit = proto.uniform4f;
      proto.getUniformLocation = function (program, name) {
        const loc = lookup.call(this, program, name);
        if (name === 'style' && loc) locations.add(loc);
        return loc;
      };
      proto.uniform4f = function (loc, ink, light, scale, id) {
        if (locations.has(loc)) {
          if (id === -2) this.canvas.fractureSteps = (this.canvas.fractureSteps ?? 0) + 1;
          if (id < 0) this.canvas.faces = null;
          else {
            const entry = (this.canvas.faces ??= {})[id] ??= { ink, scale, count: 0 };
            entry.count++;
          }
        }
        return submit.call(this, loc, ink, light, scale, id);
      };
    });
    await page.goto(origin + '/?from=home&lang=ja', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.openingTrace.ready === 100);
    const trace = await page.evaluate(() => window.openingTrace);
    assert(!trace.solo, 'The emblem must not appear before the sky and bar');
    assert(!trace.frozen, 'Do not bake moving snow into the static glass');
    assert(trace.erosion >= 0 && trace.erosion < 20, 'Start dissipating before the bar finishes');
    // A slow frame can skip 65%. Check the two paints bracketing the threshold.
    assert(trace.lastLogo < 65 && trace.residue >= 65 && trace.residue < trace.ready,
      'Twin Moons must disappear on the first paint at or above 65%: ' + JSON.stringify(trace));
    // Check the actual silver snow draws on both sides of the frame boundary.
    // Wait past the old 714ms expiry on one path, start immediately on the other.
    if (fallback) await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const frame = document.querySelector('#nocturne-home');
      const back = document.querySelector('.rift-current').getContext('2d');
      const home = frame.contentDocument.querySelector('.home-sky canvas:last-of-type').getContext('2d');
      const launch = frame.loreHome.launchRift;
      const handoff = window.snowHandoff = { before: [], after: [] };
      const draw = back.drawImage;
      back.drawImage = function (source, ...args) {
        if (source.width === 64 && source.height === 64) handoff.before.push([...args, this.globalAlpha]);
        else handoff.before.length = 0;
        draw.call(this, source, ...args);
      };
      frame.loreHome.launchRift = function (mesh, sheet, grains, time) {
        handoff.count = grains.filter(g => g.born <= time).length;
        const paint = home.drawImage;
        home.drawImage = function (source, ...args) {
          if (source.width === 64 && source.height === 64) handoff.after.push([...args, this.globalAlpha]);
          if (handoff.after.length === handoff.count) home.drawImage = paint;
          paint.call(this, source, ...args);
        };
        frame.loreHome.launchRift = launch;
        back.drawImage = draw;
        return launch(mesh, sheet, grains, time);
      };
    });
    await page.locator('.rift-start').press(fallback ? 'Space' : 'Enter');
    await page.locator('#startup').waitFor({state: 'detached'});
    await page.waitForSelector('#nocturne-stage:not([hidden]):not([inert])');
    const snow = await page.evaluate(() => window.snowHandoff);
    assert.equal(snow.count, 87, 'Expected the tuned release count at 1440×900');
    assert(snow.after.length === snow.count, 'Missing logo particles after launch');
    assert.deepEqual(snow.after, snow.before.slice(0, snow.count), 'Position, size and luminosity must carry through');
    console.log('Snow handoff', snow.count, 'particles');
    const home = page.frameLocator('#nocturne-home');
    const mode = i => home.locator('[data-a="play:' + i + '"]');
    const sky = home.locator('.home-sky canvas').first();
    await mode(0).waitFor();
    assert.equal(await sky.evaluate(el => el.hidden), fallback);
    if (!fallback) assert(await sky.evaluate(el => el.fractureSteps > 60), 'HOME must render the opening glass');
    // Read what the live renderer actually submitted. Do not advance its clock.
    const sample = () => sky.evaluate((el) => {
      if (el.hidden) {
        const photos = [...document.querySelectorAll('.sky-library img')];
        const incoming = photos.find(img => img.style.zIndex === '1');
        const aperture = document.querySelector('.sky-library');
        const details = document.querySelectorAll('.sky-library > i:not([hidden])').length;
        const rows = [...document.querySelectorAll('.rift-type > div')].map(el => Number(el.style.scale));
        return { rows, details, visible: photos.flatMap((img, i) => Number(img.style.opacity) > 0 ? [i] : []),
          size: parseFloat(aperture.style.width), coverage: Number(incoming?.style.opacity ?? 1),
          scale: incoming ? new DOMMatrix(incoming.style.transform).a : 1 };
      }
      const gl = el.getContext('webgl2'), program = gl.getParameter(gl.CURRENT_PROGRAM);
      const read = name => Array.from(gl.getUniform(program, gl.getUniformLocation(program, name)));
      const next = read('runs')[2], faces = el.faces;
      const visible = Object.keys(faces).filter(id => Number(id)<10 && faces[id].ink > 0).map(Number);
      return { visible, details: faces[next+10]?.count ?? 0, size: read('across')[0], coverage: faces[next].ink / .68,
        scale: faces[next].scale,
        rows: read('rowInk').slice(0, 3), solid: read('rowInk')[3], optics: read('optics'), gaze: read('gaze'), eye: read('eyeShift') };
    });
    await page.waitForTimeout(600);
    const before = await mode(0).boundingBox();
    await page.mouse.move(40, 50);
    await page.waitForTimeout(550);
    const left = await sample();
    await page.mouse.move(1370, 835);
    await page.waitForTimeout(550);
    const right = await sample();
    assert.deepEqual(before, await mode(0).boundingBox());
    if (!fallback) assert(left.gaze.every(x => x < 0) && right.gaze.every(x => x > 0));
    assert.equal(await mode(0).evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    // Sample the actual rim and the incoming texture on both rendering paths.
    await mode(1).focus();
    const samples = [];
    for (let i = 0; i < 28; i++) {
      samples.push(await sample());
      await page.waitForTimeout(12);
    }
    await page.waitForTimeout(200);
    const settled = await sample();
    assert.deepEqual(settled.visible, [1]);
    assert.equal(settled.details, 2);
    assert.equal(settled.scale, 1);
    assert(Math.abs(settled.size / right.size - .978) < .001);
    const peak = Math.max(...samples.map(s => s.size)) / settled.size;
    assert(peak > 1.03 && peak <= 1.041, 'Rim peaks at 104% of the destination size, then settles: ' + peak);
    const blend = samples.filter(s => s.coverage > 0 && s.coverage < 1);
    assert(blend.some(s => s.scale > 1.1 && s.visible.length === 2), 'Fade in the enlarged scene over the last one');
    assert(blend.every((s, i) => !i || s.coverage >= blend[i - 1].coverage));
    if (!fallback) {
      assert.notDeepEqual(right.eye, settled.eye);
      assert(samples.some(s => s.eye[2] < Math.min(right.eye[2], settled.eye[2])));
      assert(samples.some(s => s.optics[0] > .15 && s.optics[1] > .3));
      assert(samples.every((s, i) => !i || s.optics[2] >= samples[i - 1].optics[2]));
    }
    assert(samples.some(s => s.rows[0] < .85 && s.rows[1] > 1.06 && s.rows[2] < .9));
    if (!fallback) {
      const highlights = [...samples, settled];
      for (let i = 0; i < 12 && !highlights.some(s => s.solid > .7); i++) {
        await page.waitForTimeout(20);
        highlights.push(await sample());
      }
      assert(highlights.some(s => s.solid > .7));
    }
    // Sample while the camera lands, then catch the decaying movement
    // on all three lines. A hold after arrival would leave these equal.
    for (const [i, signs] of [[0, [1, -1, 1]], [2, [1, -1, 1]], [3, [-1, 1, -1]], [4, [1, -1, 1]]]) {
      // Read the renderer in the same frame. Playwright's action can
      // resolve several frames after the pointer enters, especially on CI.
      await mode(i).evaluate(el => {
        window.inkTrace = [];
        el.addEventListener('pointerover', () => {
          const start = performance.now();
          const canvas = document.querySelector('.home-sky canvas');
          const gl = !canvas.hidden && canvas.getContext('webgl2');
          const program = gl && gl.getParameter(gl.CURRENT_PROGRAM);
          const ink = gl && gl.getUniformLocation(program, 'rowInk');
          const alpha = gl && gl.getUniformLocation(program, 'typeEnter');
          function capture() {
            const age = performance.now() - start;
            const flat = document.querySelector('.rift-type');
            const visible = gl ? gl.getUniform(program, alpha) : Number(flat.style.opacity) / .45;
            const values = gl ? Array.from(gl.getUniform(program, ink)).slice(0, 3) :
              Array.from(flat.children, row => Number(row.style.scale));
            window.inkTrace.push({age, visible, values});
            if (age < 1250) requestAnimationFrame(capture);
          }
          requestAnimationFrame(capture);
        }, {once: true});
      });
      await mode(i).hover();
      await page.waitForFunction(() => document.querySelector('#nocturne-home').contentWindow.inkTrace.at(-1)?.age >= 1250);
      const frames = await mode(i).evaluate(() => window.inkTrace);
      const entry = frames.find(f => f.age > 200 && f.visible >= .99);
      assert(entry && entry.values.every((v, j) => (v - 1) * signs[j] > .04),
        'Entry pose ' + i + ' ' + JSON.stringify(entry));
      const moving = frames.find(f => f.age > entry.age + 85);
      assert(moving.values.every((v, j) => Math.abs(v - 1) < Math.abs(entry.values[j] - 1)), 'No hold ' + i);
      assert.deepEqual(frames.at(-1).values, [1, 1, 1]);
    }
    console.log('Rim peak', peak, 'fade samples', blend.length);
    await home.locator('.mode-list').evaluate(list => {
      for (const i of [2, 1, 3, 4]) list.children[i].focus();
    });
    await page.waitForTimeout(590);
    const last = await sample();
    assert.deepEqual(last.visible, [4]);
    // Returning to the same visible facet within one frame must not kick again.
    assert.deepEqual(last.rows, [1, 1, 1]);
    assert.equal(last.details,2);
    assert(Math.abs(last.size / right.size - .991) < .001);
    if (!fallback) assert.deepEqual(last.optics.slice(0, 2), [0, 0]);
    if (!fallback) {
      const rowType = i => mode(i).locator('.mode-label').evaluate(el =>
        [el.getBoundingClientRect().left, getComputedStyle(el).fontSize, getComputedStyle(el.querySelector('small')).display]);
      const labels = await Promise.all(Array.from({length: 5}, (_, i) => rowType(i)));
      const stops = new Set();
      for (const [i, key] of ['mail','achievements','pass','quests'].entries()) {
        await home.locator('.sigils [data-a=' + key + ']').click();
        await page.waitForTimeout(660);
        const room = await sample();
        assert.deepEqual(room.visible, [5+i]);
        assert.equal(room.details,0);
        stops.add(room.eye.join(','));
      }
      assert.equal(stops.size, 4);
      for (const i of [1, 3]) {
        await mode(i).hover();
        await page.waitForTimeout(200);
        assert.equal(await home.locator('.mode-label:visible').count(), 1);
        assert(await mode(i).locator('.mode-label small').isVisible());
        assert.deepEqual(await rowType(i), labels[i]);
        const visibleSky = await sky.evaluate(el => {
          const scene = el.closest(".scene"), world = el.closest("#world");
          return getComputedStyle(world).isolation === "isolate" || Number(getComputedStyle(scene).zIndex) >= 0;
        });
        assert(visibleSky, "The tooltip must keep the sky in front of the opaque background");
        assert.equal(await mode(i).evaluate(el => getComputedStyle(el).borderRadius), '999px');
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await mode(2).focus();
    await page.mouse.move(300, 410);
    await page.waitForTimeout(120);
    const reduced = await sample();
    assert.deepEqual(reduced.visible, [2]);
    assert.equal(reduced.scale, 1);
    assert(Math.abs(reduced.coverage - 1) < 1e-5);
    if (!fallback) {
      assert.deepEqual(reduced.optics.slice(0, 2), [0, 0]);
      assert.deepEqual(reduced.gaze, [0, 0]);
    }
    assert.deepEqual(errors, []);
    console.log(fallback ? 'Fallback' : 'WebGL', 'focus, retarget, HUD and reduced motion OK');
    await page.close();
  }
} finally {
  await browser.close();
}
