import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5319'
const out=process.env.LORE_TEST_OUT
if(out)await fs.mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const [width,height,dpr] of [[1440,820,1],[1280,720,2],[844,390,3]]){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,reducedMotion:'no-preference'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin+'/draw03.html?clean')
  await p.waitForFunction(()=>window.review)
  await p.waitForTimeout(500)
  const report=await p.evaluate(async()=>{
   const {cardUnit}=await import('/src/ui/boardProjection.ts')
   const box=n=>{const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height]}
   const delta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])))
   const check=(yes,label)=>{if(!yes)throw new Error(label)}
   const prints=Array.from(document.querySelectorAll('.card[data-card-id=ASSASSIN1]'))
   check(prints.length>=3,'same print in all zones')
   const density=devicePixelRatio<2?4:2
   function verify(n){
    const style=getComputedStyle(n),img=n.querySelector('.card-art img')
    check(img.naturalWidth>384,'master illustration')
    for(const sel of ['.card-frame','.card-art']){
     const layer=n.querySelector(sel)
     check(delta(box(n),box(layer))<.4,sel+' alignment')
     check(Number(getComputedStyle(layer).scale)===1/density,sel+' sampling')
    }
    check(+style.getPropertyValue('--card-print-density')===density,'text sampling')
   }
   for(const n of prints)verify(n)
   const field=document.querySelector('.zone-mon .card')
   check(Math.abs(cardUnit(field)-field.offsetWidth)<.55,'physical field width')
   for(const stock of document.querySelectorAll('.market-cards .mkt-stock')){
    check(stock.getBoundingClientRect().top>stock.closest('.card').getBoundingClientRect().bottom,'frame occlusion')
   }
   const results=[]
   for(const v of [1,2,3])for(const [me,expanded] of [[true,false],[true,true],[false,false]])for(const count of [1,3]){
    const duration=review.begin(v,me,count,expanded)
    check(!!document.querySelector('.game.hand-open')===expanded,'live fan state')
    const hand=document.querySelector(me?'#hand':'#oppHand')
    const nodes=[...hand.querySelectorAll(me?'.card':'.card--back')].slice(-count)
    const deck=document.querySelector(me?'#pile-myDeck':'#pile-oppDeck')
    check(delta(box(deck),box(nodes[0]))<.3,'draw source')
    if(expanded){
     const z=n=>Number(getComputedStyle(n).zIndex)
     check(z(document.querySelector('.draw-light'))>z(hand),'glint above fan')
     const floor=document.querySelector('.market-counter').getBoundingClientRect().bottom
     for(let i=0;i<=32;i++){
      review.seek(duration*i/32)
      for(const n of nodes){
       if(n.style.visibility==='hidden')continue
       const {top,bottom}=n.getBoundingClientRect()
       check(top>=floor&&bottom<=innerHeight,'keep the draw inside the field')
      }
     }
    }
    await Promise.all(nodes.flatMap(n=>[...n.querySelectorAll('img')].map(i=>i.decode())))
    for(const t of [.24,.46,.68,.91,1]){
     review.seek(duration*t)
     if(me)nodes.forEach(verify)
     else check(!hand.querySelector('.card-art,.card-name,.seal-print'),'hidden opponent print')
    }
    const all=[...hand.querySelectorAll(me?'.card':'.card--back')]
    const before=all.map(box)
    review.stop()
    const drift=Math.max(...all.map((n,i)=>delta(before[i],box(n))))
    check(drift<.35,'land '+drift)
    check(!document.querySelector('.draw-light,[data-mana-draw]'),'cleanup')
    results.push(drift)
   }
   return Math.max(...results)
  })
  await p.evaluate(()=>{review.begin(2,true,1,true);review.stop()})
  for(const v of [1,2,3]){
   await p.evaluate(v=>review.play(v),v)
   await p.waitForSelector('.draw-light',{state:'detached',timeout:5000})
  }
  await p.evaluate(()=>{review.begin(3,true,3,true);review.seek(500)})
  if(out)await p.screenshot({path:out+'/multi-'+width+'.png'})
  await p.setViewportSize({width:width-8,height})
  await p.waitForSelector('.draw-light',{state:'detached'})
  await p.emulateMedia({reducedMotion:'reduce'})
  assert.equal(await p.evaluate(()=>review.begin(2)),0)
  assert.equal(await p.locator('[data-mana-draw],.draw-light').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS',width,height,'DPR',dpr,'maximum landing error',report)
  await p.close()
 }
}finally{await browser.close()}
