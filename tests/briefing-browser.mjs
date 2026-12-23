import {launch} from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser=await launch()
const out='.tmp/'+(process.env.OUT||'briefing')
const errors=[]
try{
 for(const hasTouch of [true,false]){
  const p=await browser.newPage({hasTouch,isMobile:hasTouch,viewport:hasTouch?{width:390,height:844}:{width:1280,height:720}})
  const tap=(s)=>hasTouch?p.tap(s):p.click(s)
  p.on('pageerror',e=>{ if(!e.stack?.includes('/@vite/client')) errors.push(e.stack) })
  await p.goto((process.env.BASE||'http://127.0.0.1:4765/')+'?seed=197',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.body.dataset.models==='6')
  await tap('[data-go=solo]')
  await p.fill('#nick','Tall Tales')
  await tap('[data-act=enter]')
  await p.waitForSelector('#roomcode')
  await p.evaluate(()=>document.fonts.ready)
  for(const [width,height] of hasTouch?[[390,844],[320,568],[812,375],[568,320],[360,760],[768,1024]]:[[1280,720],[1366,768],[1920,1080]]){
   await p.setViewportSize({width,height})
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
   const issues=await p.evaluate(()=>{
     const summary={}
     const roster=document.querySelector('.crew')
     if(roster.clientHeight+3<roster.scrollHeight)summary.clipped=roster.scrollHeight-roster.clientHeight
     for(const el of document.querySelectorAll('.lobby button,.lobby select')){
       const r=el.getBoundingClientRect()
       if(!el.disabled&&(r.height<40||r.width<40||el.scrollWidth-el.clientWidth>3)){
          summary[el.id||el.dataset.act||el.innerText]=[Math.round(r.width),Math.round(r.height),el.scrollWidth-el.clientWidth]
       }
     }
     const t=document.querySelector('.lobby')
     if(t.clientWidth<t.scrollWidth-2)summary.overflow=t.scrollWidth-t.clientWidth
     return summary
   })
   console.log(width,height,issues)
   await p.screenshot({path:out+'/'+width+'x'+height+'.jpg',quality:88})
   if(!process.env.BEFORE&&Object.keys(issues).length)errors.push({width,height,issues})
  }
  if(!process.env.BEFORE){
   await p.setViewportSize(hasTouch?{width:375,height:740}:{width:1280,height:720})
   await tap('[data-act=houseRules]')
   await tap('[data-choice=clock][value="4"]')
   await tap('[data-choice=wallet][value="25"]')
   await tap('[data-choice=checkIns][value="2"]')
   assert.equal(await p.locator('[data-choice=checkIns][aria-pressed=true]').innerText().then(v=>v.toLowerCase()),'frequent')
   await p.screenshot({path:out+'/'+(hasTouch?'phone':'desktop')+'-rules.jpg',quality:90})
   await tap('[data-act=applyRules]')
   await p.waitForSelector('.ruleSheet',{state:'detached'})
   await p.waitForFunction(()=>document.querySelector('[data-act=houseRules]').textContent.includes('$25'))
   await tap('[data-night="11"]')
   await p.waitForSelector('[data-night="11"][aria-pressed=true]')
   await tap('[data-act=quick]')
   await p.waitForSelector('#quickride')
   await p.selectOption('#quickride','3')
   await p.waitForFunction(()=>document.querySelector('#quickride').value==='3')
   await p.screenshot({path:out+'/'+(hasTouch?'phone':'desktop')+'-ride.jpg',quality:90})
   await tap('[data-act=ready]')
   await tap('[data-act=start]')
   await p.waitForSelector('#fp')
   await p.waitForFunction(()=>document.querySelector('#fp').textContent.includes('+1/4s'))
  }
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('Checked nine lobby sizes and two rule-to-game paths.')
}finally{await browser.close()}
