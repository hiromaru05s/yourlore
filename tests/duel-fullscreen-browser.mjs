import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const origin=process.env.LORE_TEST_ORIGIN || 'http://127.0.0.1:5389'
const output=process.env.LORE_TEST_OUT
if(output)await mkdir(output,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1920,height:960},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const fullscreen=async on=>page.waitForFunction(value=>!!document.fullscreenElement===value,on)
  await page.goto(origin+'/duel-check.html')
  await page.locator('.single-battle').waitFor()
  await page.evaluate(()=>{window.savedRandom=Math.random;Math.random=()=>.31})
  await page.locator('.single-battle').click()
  await fullscreen(true)
  await page.waitForSelector('#fullscreenBtn')
  await page.evaluate(()=>{Math.random=window.savedRandom})
  await page.locator('.hand-study .study-action').click({timeout:60000})
  await page.waitForFunction(()=>!document.querySelector('.hand-study'))
  await page.mouse.move(0,0)
  await page.waitForTimeout(2200)
  const button=page.locator('#fullscreenBtn')
  await button.click()
  await fullscreen(false)
  await page.waitForSelector('#fullscreenBtn[aria-label="全画面でプレイ"]')
  for(const [width,height] of [[1920,960],[1920,1080],[1280,720],[2560,1440],[1920,1200],[3440,1440],[3840,2160],[844,390]]){
    if(height===1080){await button.click();await fullscreen(true)}
    await page.setViewportSize({width,height})
    await page.mouse.move(0,0)
    await page.waitForFunction(()=>Math.abs(parseFloat(document.querySelector('[data-board03]').style.getPropertyValue('--u'))-Math.min(innerWidth/1670,innerHeight/942))<.0001)
    await page.waitForTimeout(450)
    const report=await page.evaluate(()=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect()
      const control=rect('#fullscreenBtn'),guide=rect('.duel-spirit-help'),board=rect('.glass-table')
      const bounds=['#fullscreenBtn','#endBtn','#logTab','#portraitMe .pt-ring','#portraitOpp .pt-ring','#rift-opp','#rift-me','.market-counter','#pile-myDeck','#pile-oppDeck','.duel-spirit-help']
      return {
        clipped:bounds.filter(sel=>{const r=rect(sel);return r.width<=0||r.height<=0||r.top<-.1||r.left<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1}),
        gap:control.left-guide.right,
        clickable:!!document.elementFromPoint(control.x+control.width/2,control.y+control.height/2)?.closest('#fullscreenBtn'),
        art:[...document.querySelectorAll('.glass-field')].filter(i=>i.naturalWidth>0).map(i=>i.getAttribute('src')),
        webgl:!!document.querySelector('.arc-drawn'),
        board:[board.width,board.height],card:rect('#fixedMarket .card').width,
      }
    })
    console.log(width,height,JSON.stringify(report))
    if(output)await page.screenshot({path:output+'/'+width+'x'+height+'.jpg',quality:95})
    assert.deepEqual(report.clipped,[])
    assert(report.gap>0 && report.clickable)
    assert.equal(report.art.length,2)
    assert(Math.abs(report.board[0]/report.board[1]-1670/942)<.001)
  }
  await page.setViewportSize({width:1920,height:1080})
  await page.evaluate(()=>document.exitFullscreen())
  await page.waitForSelector('#fullscreenBtn[aria-label="全画面でプレイ"]')
  await button.click()
  await fullscreen(true)
  await page.evaluate(()=>window.duelPreview.single({tab:'battle'}))
  await fullscreen(false)
  await page.locator('.single-battle').waitFor()
  assert.equal(await button.count(),0)
  // A refused request must leave the loader and the menu usable.
  await page.evaluate(()=>{
    document.documentElement.requestFullscreen=async()=>{throw new TypeError('blocked')}
  })
  await page.locator('.single-battle').click()
  await page.waitForSelector('#fullscreenBtn[aria-label="全画面でプレイ"]',{state:'attached'})
  await fullscreen(false)
  await page.evaluate(()=>window.duelPreview.single({tab:'battle'}))
  await page.locator('.single-battle').waitFor()
  assert.deepEqual(errors,[])
  console.log('Duel fullscreen OK')
} finally { await browser.close() }
