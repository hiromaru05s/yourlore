import type {FrameReward} from '../shared/avatarFrames';
import type {Pool} from '../shared/products';
import {loungeText as l} from './loungeText';
import '../styles/silverAvatar.css';

export const frameSource=(pool:Pool)=>pool==='basic'?l('基本','Basic','기본'):
 pool==='permanent'?l('オレンジ恒常','Permanent','상시'):l('星の渡り','Star Crossing','별의 여정');

export function frameLayer(f:FrameReward,thumbnail=false){
 const motion=f.animated&&!thumbnail;
 return `<picture class="avatar-rim" style="--rim:${f.width/156*100}%">
  ${motion?`<source media="(prefers-reduced-motion: reduce)" srcset="${f.still}">`:''}
  <img src="${motion?f.url:f.still}" alt="" draggable="false" ${thumbnail?'loading="lazy"':''}>
 </picture>`;
}

export function framedPortrait(f:FrameReward|undefined,plate:string,thumbnail=false){
 if(!f)return `<span class="avatar silver-avatar">${plate}</span>`;
 return `<span class="avatar reward-avatar" data-shape="${f.shape}" data-frame="${f.id}">${plate}${frameLayer(f,thumbnail)}</span>`;
}
