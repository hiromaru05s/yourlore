// Built beside the solo duel with the same definitions and silver frame.
import './src/styles/passives.css';
import { cardEl } from './src/ui/cardView';
import { DB, STARTERS } from './src/shared/cards';
import { initLang } from './src/i18n';

const title = document.title;
initLang('ja');
document.title = title;

// Return markup for the isolated packing layout. Image load callbacks
// are not serialized, so the art starts visible in the shadow tree.
export function printCard(id: string, uid: string) {
  const def = DB[id] ?? STARTERS[id];
  const node = cardEl({ ...def, uid }, { fullArt: true });
  const image = node.querySelector('.card-art-img');
  image?.classList.add('art-loaded');
  image?.parentElement?.classList.add('art-done');
  return node.outerHTML;
}
