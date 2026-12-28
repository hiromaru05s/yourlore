/** Standard sleeves available to every account, independent of purchased inventory. */
// Keep both persisted IDs so every existing deck retains its slot after the Twin Moons redesign.
export const INDIGO_EYE_SLEEVE='sleeve:indigo-eye';
export const FREE_SLEEVES={
 default:{id:'default',url:'/frames/sleeve_default.webp',ko:'쌍월 · 백',ja:'双月・白',en:'Twin Moons · White',price:0},
 [INDIGO_EYE_SLEEVE]:{id:INDIGO_EYE_SLEEVE,url:'/frames/sleeve_indigo_eye.webp',ko:'쌍월 · 흑',ja:'双月・黒',en:'Twin Moons · Black',price:0},
};
export const FREE_SLEEVE_IDS=Object.values(FREE_SLEEVES).map(sleeve=>sleeve.id);
export const isFreeSleeve=(id:unknown):id is string=>typeof id==='string'&&FREE_SLEEVE_IDS.includes(id);
