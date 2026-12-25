import './src/cursorEntry';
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
import {warmImages} from './src/ui/imageAssets';
import {duelCardAssets} from './src/ui/duelAssets';
import {initSound} from './src/ui/sound';
import {initCardTilt} from './src/ui/tilt';
import {setLang} from './src/i18n';
import './board.css';
import './skills.css';
import {showSkills,type Tray} from './skills';

type Input=Action|{type:'skill',id:string}|{type:'enemy'}|{type:'item',uid:string};
type Relic={name:string,text:string,art:string,count:number};
type Bridge={
 connect?(source:Window,board:{start():Promise<void>;reveal(animated?:boolean):void}):void;
 snapshot():GameState; submit(action:Input):Promise<ReduceResult>;
 info():{tray?:Tray,kind:string,attack:number,stage:string,forecast:string,relics?:Relic[],items:{uid:string,name:string,text:string}[],owner:boolean};
 leave():void; finish():void;
};
const bridge:Bridge=(parent as any).expeditionDuel;
const el=(id:string)=>document.getElementById(id)!;
const root=el('duel');
document.body.classList.toggle('integrated',parent!==parent.parent);
root.dataset.staged='true';
setLang('ja');initSound();initCardTilt();
setMyAvatar('SEEKER_HOODED');
void warmImages(duelCardAssets);
const stop=startBoardLayout();
const book=el('relic-book') as HTMLDialogElement;
function listRelics(relics:Relic[]){
  el('relic-entries').replaceChildren(...relics.map(relic=>{
    const row=document.createElement('article'),image=new Image();
    image.src='/art/cards/'+relic.art+'.webp';image.alt='';
    const name=document.createElement('strong'),text=document.createElement('p');
    name.textContent=relic.name;
    if(relic.count){
      const count=document.createElement('small');
      count.textContent='この戦闘で発動 '+relic.count+'回';
      name.append(count);
    }
    text.textContent=relic.text;
    row.append(image,name,text);return row;
  }));
}
el('relics').onclick=()=>{
  listRelics(bridge.info().relics??[]);
  book.showModal();
};
class Expedition extends BaseController {
  saving=false;
  timer=0;
  protected get useTurnClock(){return false;}
  constructor(){
    super(root,0,{onHome:bridge.leave,onRematch:bridge.finish});
    this.introShown=true;
    root.classList.remove('opening-pending');
  }
  start(){
    this.state=bridge.snapshot();
    setOppAvatar(this.state.players[1].avatar||'SEEKER_HOODED');
    root.dataset.attack=String(bridge.info().attack);
    delete root.dataset.staged;
    this.applyResult({state:this.state,events:[]},false);
    this.update();
  }
  update(){
    const info=bridge.info(),g=this.state;
    root.dataset.attack=String(info.attack);
    const atk=root.querySelector<HTMLElement>('#foe-attack');
    if(atk)atk.textContent=String(info.attack);
    el('chapter').textContent=info.stage;
    const relics=info.relics??[];
    el('relics').hidden=!relics.length;
    el('relics').textContent='遺物 '+relics.length;
    if(book.open){
      if(g.over)book.close();
      else listRelics(relics);
    }
    // The parent can still be an older page if it loaded before a release.
    el('forecast').textContent=info.tray?'':info.forecast;
    if(info.tray)showSkills(info.tray,g.players[0].mana,info.forecast.replace(/^予告　/,''),id=>this.submit({type:'skill',id}));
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
  activate(){this.maybeBot();}
  protected maybeBot(){
    clearTimeout(this.timer);
    if(document.body.dataset.ready==='true'&&!this.dead&&!this.state.over&&actingSide(this.state)===1)
      this.timer=window.setTimeout(()=>this.submit({type:'enemy'}),160);
  }
  protected showWin(){
    if(this.dead)return;
    this.afterPresentation(()=>{
      if(this.state.winner===0)bridge.finish();
      else window.setTimeout(()=>bridge.finish(),300);
    });
  }
  hotkey(k:string){
    if(document.querySelector('dialog[open]')||this.state.pending||this.state.cur!==0||document.querySelector('#overlayRoot .modal'))return;
    if(k==='e')this.onEndTurn();
    const c=this.state.players[0].hand[Number(k)-1];if(c)this.onPlay(c.uid);
  }
}
const controller=new Expedition();
const paint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const board={
  async start(){
    root.dataset.encounter=bridge.info().kind;
    controller.start();
    await paint();
    if(root.dataset.boardRendered!=='true')throw Error('盤面を開けませんでした。');
    const prints=[...root.querySelectorAll('img')].map(img=>img.decode().catch(()=>{}));
    // A slow optional texture must never strand the player on the route.
    await Promise.race([Promise.all(prints),new Promise(resolve=>setTimeout(resolve,350))]);
    const until=performance.now()+1800;
    while(root.dataset.sceneReady!=='true'&&root.dataset.tableState!=='fallback'&&performance.now()<until)await paint();
    await paint();
  },
  reveal(animated=false){
    document.body.dataset.ready='true';
    controller.activate();
    if(!animated&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      el('forecast').animate([{clipPath:'inset(0 49%)'},{clipPath:'inset(0)'}],{duration:165,easing:'ease-out'});
      el('hand').animate([{translate:'0 12px'},{translate:'0 0'}],{duration:155,easing:'ease-out'});
    }
  }
};
// A journey opened before deployment creates its iframe only after saving.
if(bridge.connect)bridge.connect(window,board);
else void board.start().then(board.reveal);
el('camp').onclick=()=>{if(!controller.saving)bridge.leave();};
document.addEventListener('keydown',e=>{
  if(document.body.dataset.ready&&!e.repeat&&!e.metaKey&&!e.ctrlKey)controller.hotkey(e.key.toLowerCase());
});
window.addEventListener('pagehide',()=>{
  clearTimeout(controller.timer);controller.destroy();stop();
},{once:true});
