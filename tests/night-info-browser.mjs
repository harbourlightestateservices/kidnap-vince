import {solo,launch} from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try{
 for(const size of process.argv.length>2?process.argv.slice(2):['375x760','568x320','1270x765']){
  const {p,finish,snap,tap,touch}=await solo(browser,size,{name:'night-info'})
  const key=k=>p.keyboard.press(k)
  const pack=p.locator('#contents')
  const click=async selector=>{
    const b=p.locator(selector)
    await b.scrollIntoViewIfNeeded()
    assert.ok(await b.evaluate(el=>{
      const r=el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    }),'Control unreachable '+size+' '+selector)
    return tap(selector)
  }
  await p.waitForSelector('#inspectMeters',{timeout:3500})
  await p.evaluate(()=>{
    const g=window.practiceRoom.game
    g.log('Cut a corner',9)
    g.log('Good deed',-2)
    g.s.players[0].bag=[30,31,32,35]
    g.s.players[0].cash=66
  })
  await p.waitForFunction(()=>document.querySelector('#satchel').textContent.includes('$66'))
  await snap('dash')
  await click('#inspectMeters')
  await p.waitForSelector('#contents #nightTrail li')
  const log=p.locator('#nightTrail')
  if (!touch) {
   await p.locator('#backToBag').focus()
   await key('Shift+Tab')
   assert.ok(await p.evaluate(()=>document.querySelector('#contents').contains(document.activeElement)))
   await key('Tab')
   assert.equal(await p.evaluate(()=>document.activeElement.id),'backToBag')
  }
  assert.match(await log.innerText(),/Good deed/i)
  assert.match(await log.innerText(),/\+9/)
  assert.match(await pack.innerText(),/SWAT/i)
  assert.equal(await p.isVisible('#satchel'),false)
  await snap('risk')
  await click('#backToBag')
  await p.waitForFunction(()=>document.querySelector('#contents').scrollTop===0)
  await snap('bag')
  await click('#closePack')
  assert.ok(await pack.isHidden())
  if(touch)await click('#checkin')
  else await key('p')
  await p.waitForSelector('#cell:not([hidden])')
  await snap('phone')
  if(touch) await click('#pack')
  else await key('i')
  await pack.waitFor({state:'visible'})
  assert.ok(await p.isHidden('#cell'))
  if(touch){
   await click('#closePack')
   await click('#checkin')
  }else await key('p')
  await p.waitForSelector('#cell:not([hidden])')
  assert.ok(await pack.isHidden())
  if(!touch){
   await key('Escape')
   await key('i')
   assert.ok(await pack.isVisible())
   await key('Escape')
   assert.ok(await pack.isHidden())
  }
  await finish()
  console.log('Risk panel, cause log, wallet, navigation and phone handoff',size)
 }
}finally{await browser.close()}