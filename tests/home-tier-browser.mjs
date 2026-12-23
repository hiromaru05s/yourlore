import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {apiFixture} from './helpers/api-fixture.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=process.env.LORE_TEST_ORIGIN||'http://127.0.0.1:5508';
const out=process.env.LORE_TEST_OUT||'/tmp/lore-home-tier-qa';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage();
const errors=[],cases=[];page.on('pageerror',e=>errors.push(e.message));
let rankRequests=0,claimed=false;
await page.addInitScript(()=>{if(!localStorage.getItem('lore_lang'))localStorage.setItem('lore_lang','ja');});
await apiFixture(page,r=>{
 const p=new URL(r.url).pathname;
 if(p==='/api/expedition/save')return null;
 if(p==='/api/auth/me')return {user:{id:'tier-qa',display:'シーカー',credits:1200,exp:470,avatar:'SEEKER_BLUE'}};
 if(p==='/api/social/friends')return {friends:[{id:'test-1234',display:'シーカー',online:true}],incoming:[],outgoing:[],challenges:[]};
 if(p==='/api/rank/me'){rankRequests++;return {rating:{season:'2026-10',mmr:1580,rank:5,tier:'gm',wins:1,losses:0}};}
 if(p==='/api/rank/leaderboard')return {season:'2026-10',total:5,entries:[{userId:'tier-qa',display:'シーカー',rank:5,mmr:1580,tier:'gm',wins:1,losses:0}]};
 if(p==='/api/rewards/tutorial')return {offered:true,keys:[]};
 if(p==='/api/collection/season')return {xp:claimed?300:160,taken:[0]};
 if(p==='/api/rewards/daily/claim')claimed=true;
 if(p==='/api/rewards/progression'||p==='/api/rewards/daily/claim')return {amount:300,credits:claimed?1500:1200,ranked:135,online:90,bot:{},resetsAt:Date.now()+86400000,dailies:['rift','buyMonster','heal'].map((kind,i)=>({day:'2026-10-30',slot:i,revision:0,rerollsLeft:3,progress:i===0?30:0,claimed:i===0&&claimed,quest:{kind,target:[30,20,40][i],reward:300}}))};
 return {ok:true,country:'JP',items:[],entries:[],friends:[],incoming:[],outgoing:[],challenges:[],keys:[],bot:{}};
});
page.setDefaultTimeout(90000);
const ready=async()=>{await page.waitForSelector('#homeNews');assert.equal(await page.locator('#myTier,.home-rank').count(),0);await page.waitForSelector('.screen-loader',{state:'detached'});await page.waitForSelector('.dq-task',{state:'attached'});};
try{
 const enter=async()=>{
   await page.frameLocator('#mode-client').locator('[data-route=lore]').click();
   await page.waitForSelector('body.integrated #ranked');
   await picker.locator('body[data-page=lore]:not([data-split])').waitFor();
 };
 await page.goto(origin);
 const picker=page.frameLocator('#mode-client');
 await picker.locator('.xp-value').getByText('70 / 100 EXP').waitFor();
 await page.waitForSelector('.screen-loader',{state:'detached'});
 const assertFriendsAtTop=async width=>{
   assert(await picker.locator('#friends').evaluate(panel=>{
     const header=document.querySelector('header'),actions=panel.querySelector('.friend-actions');
     const control=document.querySelector(matchMedia('(max-width:850px)').matches?'#friends-toggle':'#find');
     const box=control.getBoundingClientRect();
     return panel.getBoundingClientRect().top===0&&actions.getBoundingClientRect().top===0&&
       !header.querySelector('.menu-wordmark')?.getClientRects().length&&
       getComputedStyle(header,'::after').content==='none'&&
       getComputedStyle(header.querySelector('.shard-bar'),'::before').backgroundImage!=='none'&&
       box.height>0&&control.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
   }),'friends controls start at the top and receive clicks without a logo banner at '+width);
 };
 const headerMetrics=()=>picker.locator('header').evaluate(header=>
   ['.profile','.xp-track','.balance.blue','.balance.orange','[data-action=shop]','[data-multi=mail]','[data-action=settings]'].map(selector=>{
     const el=header.querySelector(selector),r=el.getBoundingClientRect();
     return [r.width,r.height,r.y,selector==='.profile'||selector==='.xp-track'?null:r.x];
   }));
 await picker.locator('#friend-list .friend').first().waitFor();
 for(const [width,height] of [[480,480],[320,568],[390,844],[844,390],[851,650],[1280,720]]){
   await page.setViewportSize({width,height});
   const iconMetrics=selector=>picker.locator(selector+' svg').evaluate(svg=>
     [svg.getBoundingClientRect().width,getComputedStyle(svg.querySelector('path')).strokeWidth]);
   assert.deepEqual(await iconMetrics('[data-multi=mail]'),await iconMetrics('[data-action=settings]'),
     'mail and settings use the same icon size and stroke at '+width);
   const [shop,mail,settings]=await picker.locator('header').evaluate(header=>
     ['[data-action=shop]','[data-multi=mail]','[data-action=settings]'].map(selector=>{
       const path=header.querySelector(selector+' svg path');
       return path.getBBox().width*path.getScreenCTM().a;
     }));
   assert(mail<=shop&&shop<=settings,'shop artwork fits between mail and settings widths at '+width);
   await assertFriendsAtTop(width);
   assert(await picker.locator('.shard-bar').evaluate(bar=>{
     const [blue,orange]=bar.querySelectorAll('.balance b'),plus=bar.querySelector('.top-up');
     const box=el=>el.getBoundingClientRect();
     const before=[blue.textContent,orange.textContent],initial=box(plus).x;
     try {
       blue.textContent='362,180';
       return ['0','999','999,999'].every(value=>{
         orange.textContent=value;
         return Math.abs(box(blue).width-box(orange).width)<1 &&
           Math.abs(box(blue).y-box(orange).y)<1 && Math.abs(box(plus).x-initial)<1 &&
           [blue,orange].every(el=>el.scrollWidth<=el.clientWidth) &&
           box(orange).right<box(plus).left && box(plus).right<=box(document.querySelector('#friends')).left;
       });
     } finally { [blue.textContent,orange.textContent]=before; }
   }),'reserve equal space for both balances at '+width);
   await picker.locator('.top-up').click();
   await picker.locator('#shard-info[open] [data-close]').click();
   const rail=await picker.locator('#friends').boundingBox();
   const scene=await picker.locator('#selection').boundingBox();
   assert(rail&&scene&&rail.width>=60&&Math.abs(rail.x+rail.width-width)<1&&
     Math.abs(scene.x+scene.width-rail.x)<1,'picker reserves the right column for friends at '+width);
   assert(await picker.locator('#friend-list .friend').first().isVisible());
   const title=picker.locator('#selection .rebirth .nameline img');
   await title.evaluate(img=>img.decode());
   assert(await title.isVisible() && await title.evaluate(img=>img.currentSrc.endsWith('/return-of-lore-stars.png')));
   assert(await picker.locator('#selection .lore .nameline img').isVisible(),'keep the LORE mode title');
   assert(await picker.locator('#selection .stamp img').evaluate(img=>img.complete&&img.naturalWidth>0&&img.currentSrc.endsWith('/lore-icon-twin-moons.png')),'load the twin moons for the split transition');
   assert(await picker.locator('#selection').evaluate(el=>{
     const header=document.querySelector('header'),style=getComputedStyle(header);
     const labels=[...el.querySelectorAll('.ticket .nameline')];
     return style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.boxShadow==='none'&&
       el.getBoundingClientRect().top===0&&!el.querySelector('.scene-number,.tagline,.playtype')&&labels.length===2&&
       !/REBIRTH|DUEL|人間の旅|シングル・マルチ/.test(el.innerText)&&
       el.querySelector('.ticket.rebirth').getAttribute('aria-label')==='回帰遊戯'&&
       el.querySelector('.ticket.lore').getAttribute('aria-label')==='対戦'&&
       el.querySelector('.mode-feature').getBoundingClientRect().top >= el.querySelector('.ticket.lore').getBoundingClientRect().bottom &&
       el.querySelector('.mode-feature img').currentSrc.endsWith('/lounge/v1/library.webp')&&
       labels.every(label=>{
         const r=label.getBoundingClientRect();
         return r.top>=header.getBoundingClientRect().bottom&&
           label.closest('.ticket').contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&
           getComputedStyle(label.closest('.ribbon')).backgroundColor==='rgba(0, 0, 0, 0)';
       });
   }),'art extends under the transparent header and both mode titles and the season feature stay below it at '+width);
   const feature=picker.locator('.mode-feature');
   await picker.locator('.ticket.lore').press('ArrowRight');
   assert(await feature.evaluate(el=>el===document.activeElement));
   await picker.locator('[data-slide="0"]').click();
   await feature.click();
   await picker.locator('#season-info[open] [data-close]').click();
   assert(await feature.evaluate(el=>el===document.activeElement));
   await picker.locator('.ticket.rebirth').click();
   await picker.locator('body[data-page=rebirth]:not([data-split])').waitFor();
   const journey=picker.frameLocator('#slot iframe');
   await journey.locator('.chronicle [data-act=prepare]').waitFor();
   const journeyTitle=journey.getByRole('heading',{name:'回帰遊戯',exact:true}).locator('img');
   await journeyTitle.evaluate(img=>img.decode());
   assert(await journeyTitle.isVisible() && await journeyTitle.evaluate(img=>{
     const light=matchMedia('(aspect-ratio > 1/1)').matches;
     return img.currentSrc.endsWith(light?'/return-of-lore-stars-light.png':'/return-of-lore-stars.png') &&
       img.getBoundingClientRect().bottom<document.querySelector('.home-actions').getBoundingClientRect().top;
   }),'use the star route wordmark above the journey controls at '+width);
   const links=journey.locator('.cel-links button');
   const titles=['図鑑','保存庫'];
   assert.deepEqual(await links.locator('span:last-child').allTextContents(),titles);
   assert(await links.evaluateAll(buttons=>{
     const rects=buttons.map(b=>b.getBoundingClientRect());
     const icons=buttons.map(b=>b.querySelector('svg path')?.getAttribute('d'));
     return icons.every(d=>d&&d!=='undefined')&&new Set(icons).size===2&&
       rects.every((r,i)=>r.height>=40&&r.width>=40&&(!i||r.left-rects[i-1].right>=6));
   }),'two separate illustrated expedition buttons at '+width);
   if(width===320||width===1280){
     for(const [i,title] of titles.entries()){
       await links.nth(i).click();
       const dialog=journey.getByRole('dialog',{name:'回帰遊戯の図鑑と保存庫',exact:true});
       assert.equal(await dialog.locator('header nav [aria-pressed=true]').innerText(),title);
       await dialog.locator('[data-do=exit]').click();
       assert(await links.nth(i).evaluate(b=>document.activeElement===b));
     }
   }
   assert(await journey.locator('[data-act=resume]').isDisabled(),'a new player starts on the journey HOME');
   assert(await picker.locator('header').isHidden());
   assert(await picker.locator('.focus-pane').isHidden());
   assert.equal((await picker.locator('#content').boundingBox()).height,height);
   assert.equal(await picker.locator('#selection, #mode-options, #content').evaluateAll(nodes=>
     nodes.some(el=>/Co-op|協力プレイ|Solo/i.test(el.textContent))),false);
   await picker.locator('#leave').click();
   await picker.locator('.ticket.rebirth').waitFor();
   assert(await picker.locator('.ticket.rebirth').evaluate(el=>el===document.activeElement));
   await assertFriendsAtTop(width);
   if(width===390){
     await picker.locator('#friends-toggle').click();
     assert.equal((await picker.locator('#friends').boundingBox()).y,0,'expanded panel fills the right edge');
     await picker.locator('#find').click();
     await picker.locator('#query').fill('存在しないユーザー');
     await picker.locator('#friend-list p').waitFor();
     await picker.locator('#hide-friends').click();
     await picker.locator('#friend-list .friend').first().waitFor();
     assert.deepEqual(await picker.locator('#friends').boundingBox(),rail,'closing search restores the compact rail');
   }
 }
 const initial=await headerMetrics();
 assert(initial.every(([width,height])=>width>0&&height>0));
 assert(await picker.locator('.multi-back').isHidden());
 assert(await page.locator('.home-shortcuts').isHidden());
 await picker.locator('[data-multi=mail]').click();
 await page.locator('.gift-inbox [data-close]').click();
 assert(await picker.locator('[data-route=lore]').isVisible(),'closing gifts keeps the picker open');
 await enter();await ready();
 assert.deepEqual(await headerMetrics(),initial,'both HOME screens share the account and wallet layout');
 await picker.locator('.multi-back').click();
 await picker.locator('[data-route=lore]').waitFor();
 await page.locator('.home-shortcuts').waitFor({state:'hidden'});
 assert.deepEqual(await headerMetrics(),initial);
 await enter();await ready();
 assert.deepEqual(await page.locator('.lounge-rail [data-nav]').allInnerTexts(),['ホーム','シングル','カード','ランキング']);
 assert.equal(await page.locator('#singlePlay, .lounge-mode-tabs').count(),0);
 assert.equal(await page.locator('[data-nav=single]').count(),1);
 await page.mouse.move(0,0);
 for(const [width,height] of [[1440,900],[1280,720],[1024,600],[390,844],[375,667],[320,568],[844,390],[667,375],[851,650]]){
  await page.setViewportSize({width,height});await page.locator('.lounge-content').evaluate(e=>e.scrollTop=0);await page.waitForTimeout(250);
  const tabs=await page.locator('.lounge-rail [data-nav]').evaluateAll(buttons=>buttons.map(button=>{
   const box=button.getBoundingClientRect(),label=button.lastElementChild.getBoundingClientRect();
   const field=getComputedStyle(button,'::before'),style=getComputedStyle(button);
   return {selected:field.backgroundImage.includes('gradient')&&field.transform!=='none',
     direction:style.flexDirection,usable:box.height>=44&&label.left>=box.left&&label.right<=box.right&&
       box.bottom<=innerHeight&&parseFloat(style.fontSize)>=10&&getComputedStyle(button.lastElementChild).fontSize===style.fontSize&&button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
  }));
  assert.deepEqual(tabs.map(tab=>tab.selected),[true,false,false,false],'only HOME has the selected field');
  assert(tabs.every(tab=>tab.usable&&tab.direction===(width<=650?'column':'row')),'usable index tabs at '+width);
  const g=await page.evaluate(()=>{
   const box=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
   return {duel:box('#ranked'),deck:box('#homeNews'),content:box('.lounge-content'),normal:box('#online'),quest:box('.home-quests'),pass:box('#homeSeasonPass'),panel:box('.lounge-home-main'),overflow:document.documentElement.scrollWidth>innerWidth,questParent:document.querySelector('#dailyReward').parentElement.className};
  });
  const frame=page.frameLocator('#mode-client');
  await frame.locator('#friend-list .friend').first().waitFor();
  await assertFriendsAtTop(width);
  const rail=await frame.locator('#friends').boundingBox();
  assert(rail&&rail.x>=g.content.right-1&&Math.abs(rail.x+rail.width-width)<1,'friends remain on the right at '+width);
  assert(!g.overflow,'no horizontal overflow');assert(Math.abs(g.duel.h-g.normal.h)<1,'match buttons have equal height');
  assert(Math.abs(g.duel.y-g.panel.y)<1,'ranked starts at the top');
  assert(g.duel.bottom<=g.normal.y&&g.normal.bottom<=g.deck.y);
  assert(Math.abs(g.deck.w-g.duel.w)<1&&Math.abs(g.normal.w-g.duel.w)<1,'three full rows');
  assert(await page.locator('.match-start, #homeNews').evaluateAll(buttons=>
   buttons.length===3 && buttons.every(button=>{
    const star=button.querySelector('.card-hub-star'),frame=button.querySelector('.card-hub-frame');
    if(!star||!frame||!getComputedStyle(button).clipPath.startsWith('polygon('))return false;
    const box=star.getBoundingClientRect(), x=box.left+box.width/2;
    return [star,frame].every(node=>node.getAttribute('aria-hidden')==='true'&&getComputedStyle(node).pointerEvents==='none') &&
     box.width>0 && [box.top+1,box.bottom-1].every(y=>button.contains(document.elementFromPoint(x,y)));
   })), 'all three stars stay inside their clickable contours at '+width);
  assert.equal(await page.locator('#openQuests').count(),1);
  assert.equal(await page.locator('.lounge-home-main .home-quests').count(),0);
  assert(g.pass.x===0&&g.quest.x===0&&g.pass.w===g.quest.w&&g.pass.bottom<=g.quest.y,'stacked at left edge');
  assert.equal(g.pass.w,width<=1100 ? 56 : 64);
  assert.equal(g.pass.bottom,g.quest.y);
  assert(g.pass.h>=40&&g.quest.h>=40&&(g.quest.bottom<=g.duel.y+1||g.quest.right<=g.duel.x),'clear of match controls');
  assert(g.deck.bottom<=g.content.bottom+1);
  assert(g.duel.w>=(height<=500?90:100),'duel remains usable');
  assert(g.quest.bottom<=g.content.bottom+1);
  for(const selector of ['#ranked','#online','#homeNews','#homeSeasonPass','.home-quests']){
   assert(await page.locator(selector).evaluate(el=>{
     const r=el.getBoundingClientRect();
     return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),selector+' is clickable at '+width);
  }
  await page.screenshot({path:`${out}/home-${width}x${height}.png`});
  if(width===1280){
   const buttons=page.locator('.match-start');
   const measure=()=>page.locator('.match-start, #homeNews').evaluateAll(nodes=>nodes.map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return {x,y,width,height};
   }));
   const rest=await measure();
   for(const i of [0,1]){
    await buttons.nth(i).hover();
    await page.waitForFunction(index=>{
     const el=document.querySelectorAll('.match-start')[index];
     return el.matches(':hover')&&!el.getAnimations({subtree:true}).length;
    },i,{timeout:3000});
    const active=await measure(),scale=active[i].width/rest[i].width;
    assert(scale>1&&scale<1.05,'hover slightly enlarges only the pointed match');
    assert.deepEqual(active[1-i],rest[1-i]);
    assert.deepEqual(active[2],rest[2]);
    assert(active[0].y+active[0].height<active[1].y&&active[1].y+active[1].height<active[2].y);
   }
   await page.emulateMedia({reducedMotion:'reduce'});
   await buttons.first().hover();
   assert.deepEqual(await measure(),rest,'reduced motion keeps both banners still');
   await page.mouse.move(0,0);
   await page.emulateMedia({reducedMotion:'no-preference'});
  }
  if(width===1440){
   assert.equal(await page.locator('#openQuests[data-claimable]').count(),1);
   assert.equal(await page.locator('#homeSeasonPass[data-claimable]').count(),0);
  }
  await page.locator('.home-quests').click();
  await page.locator('.dq-task').last().waitFor();
  assert.equal(await page.locator('.dq-task').count(),3);
  assert.deepEqual(await page.locator('#dailyReward #modeReward progress:visible').evaluateAll(els=>els.map(e=>e.max)),[600,200]);
  assert(await page.locator('#dailyReward').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  if([1280,320].includes(width))await page.screenshot({path:out+'/quests-'+width+'.png'});
  if(width===1440){
   await page.locator('.dq-claim').click();
   await page.locator('.dq-entry.is-complete').waitFor();
   assert(claimed);
   assert.equal(await page.locator('#openQuests[data-claimable]').count(),0);
   // The daily claim grants 40 XP, unlocking level 2 without leaving HOME.
   await page.locator('#homeSeasonPass[data-claimable]').waitFor({state:'attached',timeout:5000});
   assert.deepEqual(await page.locator('#modeReward progress').evaluateAll(els=>els.map(e=>e.value)),[135,90]);
  }
  if(width===320){
   await page.locator('[data-quest="1"]').click();
   await page.locator('dialog.lds-dialog:not(#dailyReward) .lds-row button').first().click();
   assert(await page.locator('#dailyReward[open]').isVisible(),'cancel keeps the quest list open');
  }
  if(width===1440){
   // The larger popup covers the ranked artwork. Dismiss on the exposed HOME margin.
   const popup=await page.locator('#dailyReward').boundingBox();
   assert(popup.x>0 && popup.y>0 && popup.width<width);
   await page.mouse.click(popup.x/2,g.duel.y+65);
  }else if(width===320)await page.locator('#closeQuests').click();
  else await page.keyboard.press('Escape');
  await page.locator('#dailyReward').waitFor({state:'hidden'});
  assert(await page.locator('#ranked').isVisible());
  await page.mouse.move(0,0);
  cases.push({width,height,...g});
 }
 // A profile refresh and orientation change must retain the live quest node.
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);
 await page.evaluate(()=>{window.__questNode=document.querySelector('#dailyReward');document.dispatchEvent(new Event('lore:user'));});
 assert(await page.evaluate(()=>window.__questNode===document.querySelector('#dailyReward')));assert.equal(await page.locator('#dailyReward').count(),1);
 await page.locator('[data-nav=single]').click();await page.waitForSelector('.lounge-single');
 await page.locator('[data-nav=home]').click();await ready();
 assert.equal(rankRequests,0,'HOME does not load ratings');
 await page.locator('[data-nav=leaderboard]').focus();await page.keyboard.press('Enter');await page.waitForSelector('.ladder');
 await page.locator('.ladder-you .rank-emblem-gm').first().waitFor();assert(rankRequests>0);
 await page.locator('[data-nav=home]').click();await ready();
 await page.locator('.home-news [data-slide]').first().click();await page.locator('#homeNews').click();await page.locator('#closePass').click();await ready();
 for(const lang of ['en','ko']){await page.evaluate(l=>localStorage.setItem('lore_lang',l),lang);await page.reload();await enter();await ready();assert.equal(await page.locator('#homeNews .feature-slide:first-child small').textContent(),lang==='en'?'Season pass':'시즌 패스');await page.screenshot({path:`${out}/home-${lang}.png`});}
 assert.deepEqual(errors,[]);await fs.writeFile(out+'/report.json',JSON.stringify({origin,api:'fixtures; real adopted assets',cases,errors},null,2));console.log('PASS: nine viewports, three languages, full quests, refresh/orientation, keyboard ranking, Single navigation and announcement dialog and compact HOME actions');
}finally{await browser.close();}
