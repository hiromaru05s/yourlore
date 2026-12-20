// This demo has no signed-in profile. Use the default Seeker and the existing
// same-origin pinned asset server instead of the online client's asset queue.
export const playableCharacters=[{
  id:'SEEKER_HOODED', name:()=>'シーカー',
  home:'/art/seekers/faceless-v2/home-closeup.webp',
  daylightPoster:'/art/seekers/faceless-v2/home-closeup-daylight.webp'
}];
export const characterAppearance=()=>playableCharacters[0];
export const startupAssetUrl=url=>url;
export const homeIsCovered=()=>!!document.querySelector('#overlay .modal');
export async function loadAssetImage(url){
  const image=new Image();
  image.src=url;
  await image.decode();
  return image;
}
