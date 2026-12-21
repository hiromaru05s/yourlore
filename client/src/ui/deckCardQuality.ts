import {deckMasterArt as masterArt} from './deckMasterArt';

export function prepareDeckCard(face:HTMLElement,id:string){
 const image=face.querySelector<HTMLImageElement>('.card-art img');
 if(image&&masterArt[id]){
  const loaded=()=>{const art=image.parentElement;if(art){art.style.backgroundImage='none';art.dataset.artWidth=String(image.naturalWidth);}};
  image.addEventListener('load',loaded,{once:true});if(image.complete&&image.naturalWidth)loaded();
 }
}
