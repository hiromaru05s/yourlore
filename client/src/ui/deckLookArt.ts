import {furnitureUrl} from '../shared/cosmetics';
export const portraits:Record<string,string>={
 SEEKER_HOODED:'/art/seekers/daylight-v1/portrait.webp',
 NPC_LUMI:'/art/duel-portraits/wind-v5/lumi-right.png',
 NPC_NOEL:'/art/duel-portraits/wind-npcs-v1/noel-right.png',
 NPC_VERA:'/art/duel-portraits/wind-npcs-v1/vera-right.png',
};
export const borders=['','/art/biblion/refined/portrait-self.webp','/art/biblion/refined/portrait-opp.webp'];
export const masks=['','/art/seekers/v2/mask-self.png','/art/seekers/v2/mask-opp.png'];
export function pieceArt(kind:'stand'|'graveyard',id:string){
 const url=furnitureUrl(id);
 if(url && id.startsWith('furniture:quiet-'))return url;
 const file=url?id.slice('furniture:'.length):'default';
 return `/cosmetics/deck-parts/${kind==='stand'?'stand':'grave'}-${file}.webp`;
}
