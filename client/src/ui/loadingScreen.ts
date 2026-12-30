import {loungeText} from './loungeText';
import {loadingRitual} from './loadingChart';
import '../styles/loadingScreen.css';

/** Duel loaders report completed work. The opening gauge uses screenMotion. */
export function loadingScreen(className:string, label:string, home=false) {
  const element=document.createElement('div');element.className=className+' game-loading';
  element.setAttribute('role','status');element.setAttribute('aria-live','polite');
  element.innerHTML=`${home?'<div data-attune></div>':loadingRitual(element.classList.contains('screen-loader'),false)}<div class="loading-info"><span class="loading-title"></span><div class="loading-progress"><progress max="100" value="0"></progress><b>0%</b></div><small class="loading-phase"></small></div>`;
  element.querySelector('.loading-title')!.textContent=label;
  const bar=element.querySelector('progress')!,number=element.querySelector('b')!,phase=element.querySelector('.loading-phase')!;
  bar.setAttribute('aria-label',loungeText('読み込みの進捗','Loading progress','로딩 진행률'));
  let value=0;
  const update=(next:number,detail:string)=>{
    value=Math.max(value,Math.min(100,Math.floor(next)));
    if(bar.value!==value)bar.value=value;if(number.textContent!==`${value}%`)number.textContent=`${value}%`;if(phase.textContent!==detail)phase.textContent=detail;
    if(element.style.getPropertyValue('--load-progress')!==String(value/100))element.style.setProperty('--load-progress',String(value/100));
  };
  update(0,loungeText('準備を始めています','Getting ready','준비 중'));
  return {element,update};
}
