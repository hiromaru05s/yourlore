import './src/styles/fonts.css';
import './src/styles/reading-board.css';
import './src/styles/tokens.css';
import './src/styles/base.css';
import './src/styles/card.css';
import './src/styles/game-overlays.css';
import './src/styles/game.css';
import './src/styles/dice.css';
import './src/styles/screens.css';
import './src/styles/mobile.css';
import './src/styles/duel-opening.css';
import './src/styles/presentation.css';
import './src/styles/defaultUI.css';
import './src/styles/defaultButtons.css';
import {BaseController} from './src/game/controller';
import {actingSide} from './src/shared/engine';
import type {Action,GameState,ReduceResult} from './src/shared/types';
import {setMyAvatar,setOppAvatar} from './src/ui/boardView';
import {startBoardLayout} from './src/ui/layout';
import {waitForDuel} from './src/ui/duelReadiness';
import {initSound} from './src/ui/sound';
import {initCardTilt} from './src/ui/tilt';
import {setLang} from './src/i18n';
import './board.css';

type Input=Action|{type:'enemy'}|{type:'item',uid:string};
type Bridge={
 snapshot():GameState; submit(action:Input):Promise<ReduceResult>;
 info():{kind:string,attack:number,stage:string,forecast:string,items:{uid:string,name:string,text:string}[],owner:boolean};
 leave():void; finish():void;
};
const bridge:Bridge=(parent as any).expeditionDuel;
const el=(id:string)=>document.getElementById(id)!;
const root=el('duel');
document.body.classList.toggle('integrated',parent!==parent.parent);
root.dataset.encounter=bridge.info().kind;
root.dataset.attack=String(bridge.info().attack);
setLang('ja');initSound();initCardTilt();
setMyAvatar('SEEKER_HOODED');setOppAvatar(bridge.snapshot().players[1].avatar||'SEEKER_HOODED');
const stop=startBoardLayout();
class Expedition extends BaseController {
  saving=false;
  timer=0;
  protected get useTurnClock(){return false;}
  constructor(){
    super(root,0,{onHome:bridge.leave,onRematch:bridge.finish});
    this.introShown=true;
    root.classList.remove('opening-pending');
    this.state=bridge.snapshot();
    this.applyResult({state:this.state,events:[]},false);
    this.update();
  }
  update(){
    const info=bridge.info(),g=this.state;
    root.dataset.attack=String(info.attack);
    const atk=root.querySelector<HTMLElement>('#foe-attack');
    if(atk)atk.textContent=String(info.attack);
    el('chapter').textContent=info.stage;
    el('forecast').textContent=info.forecast;
    el('pack').replaceChildren(...info.items.map(item=>{
      const b=document.createElement('button');b.textContent=item.name;b.title=item.text;
      b.disabled=!!g.pending||!!g.cur||g.over||!info.owner;
      b.onclick=()=>this.submit({type:'item',uid:item.uid});return b;
    }));
  }
  protected async submit(action:Input){
    if(this.dead||this.saving||!bridge.info().owner||this.state.over)return;
    if((action.type==='enemy')!==(actingSide(this.state)===1))return;
    this.saving=true;
    try{
      const result=await bridge.submit(action);
      if(this.dead)return;
      this.applyResult(result,!matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.update();
    }catch(error){
      el('forecast').textContent=(error as Error).message;
    }finally{this.saving=false;}
  }
  protected maybeBot(){
    clearTimeout(this.timer);
    if(!this.dead&&!this.state.over&&actingSide(this.state)===1)
      this.timer=window.setTimeout(()=>this.submit({type:'enemy'}),160);
  }
  protected showWin(){
    if(this.dead)return;
    this.afterPresentation(()=>window.setTimeout(()=>bridge.finish(),300));
  }
  hotkey(k:string){
    if(this.state.pending||this.state.cur!==0||document.querySelector('#overlayRoot .modal'))return;
    if(k==='e')this.onEndTurn();
    const c=this.state.players[0].hand[Number(k)-1];if(c)this.onPlay(c.uid);
  }
}
const controller=new Expedition();
el('camp').onclick=()=>{if(!controller.saving)bridge.leave();};
document.addEventListener('keydown',e=>{if(!e.repeat&&!e.metaKey&&!e.ctrlKey)controller.hotkey(e.key.toLowerCase())});
void waitForDuel(root).then(()=>document.body.dataset.ready='true');
window.addEventListener('pagehide',()=>{clearTimeout(controller.timer);controller.destroy();stop();},{once:true});
