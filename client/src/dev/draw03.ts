import "../styles/fonts.css";
import "../styles/reading-board.css";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/card.css";
import "../styles/game-overlays.css";
import "../styles/game.css";
import "../styles/dice.css";
import "../styles/screens.css";
import "../styles/mobile.css";
import "../styles/duel-opening.css";
import "../styles/lounge.css";
import "../styles/loungeGame.css";
import "../styles/loungeStage.css";
import "../styles/presentation.css";
import "../styles/deckWorkspace.css";
import "../styles/cardsWorkspace.css";
import "../styles/menuApproved.css";
import "../styles/menuWorkspace.css";
import "../styles/popupSilver.css";
import "../styles/defaultUI.css";
import "../styles/defaultButtons.css";
import "../styles/deckLayout.css";
import "../styles/deckActions.css";
import "../styles/deckLibrary.css";
import "../styles/porcelain.css";
import '../ui/glassBoard/board.css'
import {setLang} from '../i18n'
import {BaseController,setCoinProfiles} from '../game/controller'
import {setMyAvatar,setOppAvatar} from '../ui/boardView'
import {startBoardLayout} from '../ui/layout'
import {useTopDownLens} from '../ui/boardLens'
import {createGame} from '../shared/engine'
import {DB,STARTERS} from '../shared/cards'
import type {CardInst,FieldMon,GameState} from '../shared/types'
import {captureHandLayout} from '../ui/handGeometry'
const params=new URLSearchParams(location.search)
const root=document.querySelector<HTMLElement>('#board')!
class Review extends BaseController {
 submit(){}
 expand(open:boolean){this.view.setHandOpen(open)}
 show(g:GameState){this.state=g;this.view.render(g,new Set(),false)}
}
setLang('ja',false)
useTopDownLens()
setMyAvatar('SEEKER_HOODED')
setOppAvatar('SEEKER_BLUE')
setCoinProfiles({avatar:'SEEKER_HOODED',name:'シーカー',medal:'wins:100'},{avatar:'SEEKER_BLUE',name:'アステル'})
const ctl=new Review(root,0,{onHome(){},onRematch(){}})
startBoardLayout()
const g=createGame({mode:'bot',seed:41,starting:0,p0:{id:'review1',name:'シーカー'},p1:{id:'review2',name:'アステル'}}).state
g.turn=5;g.pending=null;g.opening=undefined
let uid=0
const card=(id:string):CardInst=>({...DB[id]??STARTERS[id],uid:'review-'+ ++uid})
g.market[0]=card('ASSASSIN1')
for(const [i,p] of g.players.entries()){
 p.openingDrawReady=false;p.hp=i?34:40;p.maxMana=8;p.mana=i?4:6
 p.hand=['ELF','CASTLE','HALF_ELF','ASSASSIN1'].map(card)
 p.deck=['ELF','CASTLE','M1','M2','ASSASSIN1','HALF_ELF','M7'].map(card)
 p.discard=[card('HALF_ELF'),card('ELF')]
 p.field=(i?['CASTLE','HALF_ELF']:['RUST_SHROOM','ASSASSIN1']).map(id=>({...card(id),dmg:0,exhausted:false,tempAtk:0,atkMod:0,defMod:0,summonedTurn:0}) as FieldMon)
}
ctl.show(g)
root.classList.remove('opening-pending')
import {paintDuelClock} from '../ui/duelClock'
import {createDraw,type Style} from './draw03Motion'
import {waitForDuel} from '../ui/duelReadiness'
import './draw03.css'
const controls=document.createElement('nav')
controls.className='draw-controls'
controls.innerHTML=`<div><button data-variant="1">01　銀の返し</button><button data-variant="2">02　光の開封</button><button data-variant="3">03　双弧</button></div>
<div><button id="repeat">↻ 再生</button><button id="slow">1×</button><button id="side">自分</button><button id="count">1 枚</button><button id="fan">手札 拡大</button></div>`
document.body.append(controls)
if(params.has('clean'))controls.hidden=true
const button=(id:string)=>controls.querySelector('button#'+id)!
let style:Style=params.get('v')==='3'?3:params.get('v')==='2'?2:1
let me=true,count=1,speed=1,raf=0,replayTimer=0
let expanded=params.get('hand')==='open'
let active:ReturnType<typeof createDraw>|undefined
function stop(){
 clearTimeout(replayTimer);cancelAnimationFrame(raf)
 active?.dispose();active=undefined
}
function clock(){
 root.querySelectorAll('.mp-clock').forEach(n=>n.classList.remove('show'))
 paintDuelClock(root.querySelector(me?'#clock-me':'#clock-opp')!,67,90,me)
}
function finishLayout(hand:HTMLElement){
 for(const a of hand.getAnimations({subtree:true}))if(a instanceof CSSTransition)a.finish()
}
function begin(variant:Style=style,self=me,take=count,open=expanded){
 stop();style=variant;me=self;count=take;expanded=open
 button('fan').toggleAttribute('disabled',!me)
 button('fan').textContent=me?(expanded?'手札 拡大':'手札 縮小'):'裏面のみ'
 button('fan').setAttribute('aria-pressed',String(me&&expanded))
 for(const b of controls.querySelectorAll<HTMLButtonElement>('[data-variant]'))b.setAttribute('aria-pressed',String(Number(b.dataset.variant)===style))
 button('side').textContent=me?'自分':'相手'
 button('count').textContent=count+' 枚'
 const state=structuredClone(g)
 state.cur=me?0:1
 const player=state.players[state.cur]
 player.hand=player.hand.slice(0,3)
 ctl.show(state)
 ctl.expand(me&&expanded)
 const hand=root.querySelector<HTMLElement>(me?'#hand':'#oppHand')!
 finishLayout(hand)
 const previous=captureHandLayout(hand)
 for(let i=0;i<count;i++)player.hand.push(player.deck.pop()!)
 ctl.show(state);clock()
 const deck=root.querySelector<HTMLElement>(me?'#pile-myDeck':'#pile-oppDeck')!
 finishLayout(hand)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return 0
 active=createDraw(hand,deck,previous,count,variant,me)
 active.render(0)
 return active.duration
}
function play(variant:Style=style){
 const duration=begin(variant)
 if(!duration)return
 let start:number|undefined
 function frame(time:number){
  start??=time
  const elapsed=(time-start)*speed
  if(elapsed>=duration){
   stop()
   if(!params.has('clean')&&!document.hidden)replayTimer=window.setTimeout(()=>play(),1650)
   return
  }
  active?.render(elapsed);raf=requestAnimationFrame(frame)
 }
 raf=requestAnimationFrame(frame)
}
controls.querySelectorAll<HTMLButtonElement>('[data-variant]').forEach(b=>b.onclick=()=>play(Number(b.dataset.variant) as Style))
// A press on the review toolbar is outside the game hand. Keep it from
// collapsing the fan between pointer-down and the replay click.
window.addEventListener('pointerdown',event=>{
 if(controls.contains(event.target as Node))event.stopPropagation()
 else if(active)stop()
},true)
button('fan').addEventListener('click',()=>{expanded=!expanded;play()})
button('repeat').addEventListener('click',()=>play())
button('slow').addEventListener('click',()=>{speed=speed===1?.4:1;button('slow').textContent=speed+'×';play()})
button('count').addEventListener('click',()=>{count=count===1?3:1;play()})
button('side').addEventListener('click',()=>{me=!me;play()})
window.addEventListener('resize',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(!params.has('clean'))play()})
window.addEventListener('keydown',e=>{
 if(e.key===' '&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();play()}
 if(['1','2','3'].includes(e.key))play(+e.key as Style)
 if(e.key==='Escape')stop()
})
void waitForDuel(root).then(()=>{
 clock()
 Object.assign(window,{review:{ctl,g,begin,seek:(t:number)=>active?.render(t),stop,play}})
 if(!params.has('clean'))play()
})
