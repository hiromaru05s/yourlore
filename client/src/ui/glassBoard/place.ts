// Author on the approved 1670 × 942 plate. All hit areas use real CSS pixels,
// so getBoundingClientRect, the drag layer and the card-flight camera agree.

function gauge(node:HTMLElement,value:number,max:number,kind:string){
  const bar=document.createElement('i')
  bar.className='meter03 '+kind
  const count=Math.max(1,Math.ceil(max/5))
  for(let i=0;i<count;i++){
    const cell=document.createElement('i')
    const units=Math.min(max-5*i,5)
    cell.style.flex=String(units)
    cell.style.setProperty('--fill',Math.max(0,Math.min(1,(value-i*5)/units))*100+'%')
    bar.append(cell)
  }
  node.append(bar)
}
export function placeGlassBoard(root:HTMLElement){
  const s=Math.min(innerWidth/1670,innerHeight/942)
  root.style.setProperty('--u',s+'px')
  // Animation and capture code reads these with parseFloat. Publish resolved
  // lengths on the board so the scene root and every lane use the same unit.
  for(const [name,size] of Object.entries({'card-w':108,'card-h':168.75,'field-card-size':108,
    'card-w-mkt':98,'card-h-mkt':98/.64,'pile-w':109,'pile-h':109/.64})){
    root.style.setProperty('--'+name,size*s+'px')
  }
  root.style.setProperty('--board-meter',s*976+'px')
  root.style.setProperty('--portrait-size',s*156+'px')
  const pos=(selector:string,x:number,y:number,w:number,h:number,local=false)=>{
    for(const el of root.querySelectorAll<HTMLElement>(selector)){
      el.style.left=((local?0:innerWidth/2-835*s)+x*s)+'px'
      el.style.top=((local?0:innerHeight/2-471*s)+y*s)+'px'
      el.style.width=w*s+'px';el.style.height=h*s+'px'
    }
  }
  pos('.market-counter',0,371,1670,197)
  pos('.market-sub--supply',234,0,341,197,true)
  pos('.market-sub--fixed',607,0,802,197,true)
  pos('.sub-head',-131,44,84,84,true)
  pos('.mid-aside',1441,391,160,160)
  for(const stock of root.querySelectorAll<HTMLElement>('.mkt-stock'))stock.style.setProperty('--stock',String(Number(stock.textContent?.slice(1))||0))
  for(const me of [false,true]){
    const id=me?'me':'opp',pile=me?'my':'opp',p=me?'#portraitMe':'#portraitOpp',top=me?800:29
    pos('#'+id+'Row .zone-row:has(.zone-mon)',335,me?593:170,1000,174)
    pos('#'+id+'Row .zone-row:has(.zone-st)',289,me?594:171,68,172)
    pos('#pile-'+pile+'Deck',1398,me?599:163,109,109/.64)
    pos('#pile-'+pile+'Disc',163,me?599:163,109,109/.64)
    pos('#rift-'+id,1548,me?606:70,94,254)
    pos(p+' .duel-hud',256,top,713,111)
    pos(p+' .pt-ring',754,top-22,156,156)
    pos(p+' .pt-vitals',275,top+39,104,29)
    pos(p+' .pt-resources',913,top+3,51,105)
    const hud=root.querySelector<HTMLElement>(p+' .duel-hud')
    if(!hud || hud.querySelector('.meter03'))continue
    const hp=Number(root.querySelector('#hp-'+id)?.textContent)
    const portrait=hud.closest<HTMLElement>('.portrait')!
    portrait.dataset.healthBase??=String(hp)
    const mana=hud.querySelector<HTMLElement>('.pt-mana')!
    gauge(hud,hp,Math.max(hp,Number(portrait.dataset.healthBase)), 'life03')
    gauge(hud,Number(mana.dataset.mana),Number(mana.dataset.maximum),'mana03')
  }
  // Keep the full physical summoning path, including the perspective lift.
  for(const lane of root.querySelectorAll<HTMLElement>('.zone-row,.market-counter,.pile,.rift-button'))lane.dataset.boardPlane='0'
  for(const pile of root.querySelectorAll<HTMLElement>('.pile[data-material]')){
    const material=pile.dataset.material
    if(material)pile.style.setProperty('--pile-skin','url("'+material+'")')
  }
  root.classList.add('board-projected')
  root.dispatchEvent(new Event('lore:board-projected',{bubbles:true}))
  const hand=root.querySelector<HTMLElement>('#hand')
  if(hand)hand.style.setProperty('--hand03',String(Math.min(108*s/parseFloat(getComputedStyle(hand).getPropertyValue('--card-h-hand')),490*s/(parseFloat(hand.style.getPropertyValue('--fan-width'))||1))))
  const opp=root.querySelector<HTMLElement>('#oppHand')
  if(opp)opp.style.transform='scale('+Math.min(102*s/(opp.offsetHeight||1),490*s/(opp.offsetWidth||1))+')'
}
