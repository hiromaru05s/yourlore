import '../main';
import { App } from '../router';
import { initLang } from '../i18n';
import { initSound } from '../ui/sound';
import { initCardTilt } from '../ui/tilt';

// Vite-only entry. All three views share the guest's actual deck store on this origin.
if (import.meta.env.DEV) {
  initLang('ja');
  initSound();
  initCardTilt();
  const app = new App(document.querySelector('#app')!);
  app.enterLocalGuest(slot => {
    switch (new URLSearchParams(location.search).get('view')) {
      case 'game': app.botGame('normal'); break;
      case 'deck': app.deck({slot}); break;
      case 'cards': app.cards(); break;
      default: app.home();
    }
  });
}
