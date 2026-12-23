import assert from 'node:assert/strict'
import {launch, solo} from './solo-lab.mjs'
const browser=await launch()
try{
 for(const size of process.argv.length>2?process.argv.slice(2):['390x844','568x320','1240x760']){
   const {p,finish,snap,tap,touch}=await solo(browser,size,{name:'route-search'})
   await p.evaluate(()=>{
     const g=window.practiceRoom.game,t=g.street,w=t.w
     w.until=0
     delete w.hunt
     delete w.chase
     w.join=true
     w.people.forEach((p,i)=>Object.assign(p,{seat:i,stamp:0,inside:false}))
     Object.assign(w.van,{x:259,z:-34,yaw:Math.PI/2,speed:0})
     t.convoy.start()
     t.step('road')
     t.syncSeats()
     g.s.sus=0
   })
   await p.waitForSelector('#fp.atlas-available')
   if(!touch){
     await p.keyboard.press('m')
     await p.waitForSelector('#atlas')
     await p.keyboard.press('m')
     await p.waitForSelector('#atlas',{state:'hidden'})
     await p.keyboard.press('Space')
     assert.equal(await p.isVisible('#atlas'), false, 'Braking immediately after M must not reopen the map')
     await p.focus('#map')
     await p.keyboard.press('Enter')
     await p.waitForSelector('#atlas')
     await p.keyboard.press('Escape')
     await p.waitForSelector('#atlas',{state:'hidden'})
     assert.equal(await p.evaluate(()=>document.activeElement.id),'map','Keyboard navigation returns to the launcher')
   }
   if(touch)await tap('#map')
   else await p.keyboard.press('m')
   await p.waitForSelector('#atlas')
   await snap('map')
   if(touch)await tap('#atlas-search')
   else await p.keyboard.press('Slash')
   await p.waitForSelector('#atlas-find')
   await tap('[data-find=Gift]')
   assert.equal(await p.locator('#atlas-list button').count(),6)
   await p.fill('#atlas-find','No such stop')
   await p.waitForSelector('.emptyPlaces')
   assert.equal(await p.locator('#atlas-set').count(),0)
   await p.fill('#atlas-find','silent')
   assert.match(await p.innerText('#atlas-detail'),/Silent mode/)
   await p.fill('#atlas-find','water')
   await p.waitForSelector('#atlas-list button')
   assert.ok(await p.locator('#atlas-list button').evaluateAll(items=>items.every(el=>el.innerText.includes('$3'))))
   await p.locator('#atlas-list button').first().click()
   await p.waitForSelector('#atlas-detail')
   await snap('water')
   assert.match(await p.innerText('#atlas-detail'),/Cold water.*\$3/)
   assert.equal(await p.evaluate(()=>document.getElementById('atlas').scrollWidth>innerWidth+2),false)
   await p.keyboard.press('Escape')
   await p.waitForSelector('#atlas-find',{state:'hidden'})
   await tap('#atlas-search')
   await p.fill('#atlas-find','Chopper')
   assert.equal(await p.locator('#atlas-list button').count(),1)
   await p.waitForSelector('#atlas-list button[aria-pressed=true]')
   const id=Number(await p.locator('#atlas-list button').first().getAttribute('data-venue'))
   if(touch)await tap('#atlas-set')
   else{
     await p.keyboard.press('Enter')
     assert.equal(await p.evaluate(()=>document.activeElement.id),'atlas-set')
     await p.keyboard.press('Enter')
   }
   await p.waitForSelector('#atlas',{state:'hidden'})
   await p.waitForFunction(id=>window.practiceRoom.game.s.world.city.pin===id,id)
   if(!touch) {
     await p.keyboard.press('Space')
     assert.equal(await p.isVisible('#atlas'),false,'Route set should release the next brake press to driving')
   }
   await finish()
   console.log('Picked an airport route, checked stock and empty search',size)
 }
}finally{await browser.close()}