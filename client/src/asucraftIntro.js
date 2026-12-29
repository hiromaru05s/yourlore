// Inlined by Vite before the loading screen. CSS owns the two fades, including the first black frame.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || location.hostname.startsWith('admin.') || location.pathname === '/admin') return;

  const cover = document.createElement('div');
  cover.dataset.asucraft = 'wink';
  cover.innerHTML = '__ASUCRAFT_SVG__';
  document.body.append(cover);

  window.asucraftIntro = new Promise(resolve => {
    // The logo finishes first. Only removing the full-screen cover releases startup.
    // Retain a bounded recovery path if animations are disabled or suspended.
    const timer = setTimeout(finish, 3900);
    cover.addEventListener('animationend', event => {
      if (event.target === cover && event.animationName === 'asucraft-reveal') finish();
    });
    function finish() {
      clearTimeout(timer);
      cover.remove();
      removeEventListener('keydown', key);
      removeEventListener('pagehide', finish);
      removeEventListener('lore:startup-error', finish);
      reduced.removeEventListener('change', finish);
      resolve();
    }
    function key(event) {
      if (['Escape', ' ', 'Enter', 'Tab'].includes(event.key)) finish();
    }
    cover.addEventListener('click', finish, {once:true});
    addEventListener('keydown', key);
    addEventListener('pagehide', finish);
    addEventListener('lore:startup-error', finish);
    reduced.addEventListener('change', finish);
  });
})();
