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
interface RunPrint {
  cost: number; attack: number; health: number; damage: number; field: boolean;
}

export function printCard(id: string, uid: string, run?: RunPrint) {
  const def = DB[id] ?? STARTERS[id];
  const card = run ? {...def,uid,cost:run.cost,atk:run.attack,def:run.health} : {...def,uid};
  const node = cardEl(card, {
    fullArt:true, compactField:run?.field,
    hpNow:run?.health, hpMax:run && run.health + run.damage,
  });
  const image = node.querySelector('.card-art-img');
  image?.classList.add('art-loaded');
  image?.parentElement?.classList.add('art-done');
  return node.outerHTML;
}
