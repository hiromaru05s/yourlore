export const glyphs: Record<string, [number, string]> = {
  M: [129, 'M0 110V0H47L65 51 83 0H129V110H95V48L74 110H53L34 48V110Z'],
  A: [
    127,
    'M0 110 40 0H87L127 110H89L83 92H43L37 110ZM63 21Q60 54 42 59Q60 60 63 84Q66 60 84 59Q66 54 63 21',
  ],
  I: [36, 'M0 0H36V110H0Z'],
  L: [83, 'M0 0H36V80H83L73 110H0Z'],
  P: [106, 'M0 0H84L106 22V61L84 82H35V110H0ZM35 28V55H63L70 48V35L63 28Z'],
  S: [102, 'M100 29H37L33 33V37L39 41H83L102 60V91L83 110H0V81H64L69 77V73L63 69H18L0 51V20L20 0H100Z'],
  Q: [114, 'M0 22 22 0H87L109 22V85L114 110H22L0 88ZM55 12Q51 49 28 55Q51 61 55 96Q59 61 82 55Q59 49 55 12Z'],
  U: [108, 'M0 0H36V74L44 82H64L72 74V0H108V86L84 110H24L0 86Z'],
  E: [96, 'M0 0H96V27H35V42H88V67H35V83H96V110H0Z'],
  T: [106, 'M0 0H106V30H71V110H35V30H0Z'],
  C: [100, 'M100 0V31H44L36 39V71L44 79H100V110H23L0 87V23L23 0Z'],
  H: [108, 'M0 0H36V40H72V0H108V110H72V69H36V110H0Z'],
  V: [120, 'M0 0H39L60 70L81 0H120L83 110H37Z'],
  N: [110, 'M0 0H37L75 53V0H110V110H74L35 56V110H0Z'],

  R: [109, 'M0 110V0H85L105 20V57L89 73L110 110H71L54 79H35V110ZM35 27V53H64L71 46V34L64 27Z'],
  K: [115, 'M0 0H35V42L73 0H114L70 48L115 110H71L46 72L35 84V110H0Z'],
  D: [108, 'M0 0H84L108 24V86L84 110H0ZM36 28V82H64L73 73V37L64 28Z'],
  O: [110, 'M0 23L23 0H87L110 23V87L87 110H23L0 87ZM35 35V75L43 83H67L75 75V35L67 27H43Z'],
  Y: [117, 'M0 0H39L59 36L79 0H117L76 67V110H41V67Z'],
  G: [106, 'M106 0V28H44L35 37V75L43 83H73V68H54V44H106V110H22L0 88V22L22 0Z'],
  B: [
    107,
    'M0 0H87L104 17V42L93 53L107 67V93L90 110H0ZM34 24V43H64L70 37V30L64 24ZM34 65V86H65L72 79V72L65 65Z',
  ],
};

// Rasterize the same paths as the split titles once, with a separate channel
// for the hollow return run. Every row holds exactly one seamless repeat.
export const names = ['RANKED DUEL', 'CASUAL DUEL', 'STORY', 'LEAGUE', 'BAG'];
export function lettering() {
  const tile = document.createElement('canvas');
  tile.width = 2048;
  tile.height = 256 * names.length;
  const ctx = tile.getContext('2d')!;
  const pitches = names.map((name, i) => {
    const run = new Path2D();
    let x = 16;
    for (const char of name) {
      if (char === ' ') {
        x += 40;
        continue;
      }
      const [width, path] = glyphs[char];
      run.addPath(new Path2D(path), new DOMMatrix([1, 0, -0.14, 1, x + 15, 0]));
      x += width + 8;
    }
    run.addPath(
      new Path2D('M0 -42Q4 -5 31 0Q4 5 0 42Q-4 5 -31 0Q-4 -5 0 -42Z'),
      new DOMMatrix([1, 0, -0.14, 1, x + 57, 55]),
    );
    const pitch = x + 102;
    ctx.setTransform(tile.width / pitch, 0, 0, 2, 0, i * 256 + 18);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#f00';
    ctx.fill(run, 'evenodd');
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#0f0';
    ctx.stroke(run);
    return pitch / 110;
  });
  return { tile, pitches };
}

// Without WebGL, reuse the title outlines behind the clipped fallback art.
export function flatLettering(host: HTMLElement, index: number) {
  const name = names[index] ?? '';
  if (host.dataset.run === name) return;
  host.dataset.run = name;
  host.hidden = !name;
  if (!name) return;
  let x = 0;
  const paths = Array.from(name, char => {
    if (char === ' ') {
      x += 40;
      return '';
    }
    const [width, path] = glyphs[char];
    const shape = '<path transform="translate(' + (x + 16) + ' 5) skewX(-8)" d="' + path + '"/>';
    x += width + 8;
    return shape;
  }).join('');
  const run = '<svg viewBox="0 0 ' + (x + 102) + ' 120" fill-rule="evenodd">' + paths + '</svg>';
  const row = '<div><div>' + run.repeat(Math.ceil(3000 / x) * 2) + '</div></div>';
  host.innerHTML = row.repeat(3);
}
