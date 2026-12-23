// Capture the game's own default poses once for the public starter portraits.
// Runtime wardrobe and wedding photos still reflect the choices in that room.
import {launch} from '../tests/solo-lab.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4765/')
assert.equal(base.hostname,'127.0.0.1')
const browser = await launch()
try {
  const p=await browser.newPage({viewport:{width:1200,height:720}})
  p.setDefaultTimeout(55000)
  await p.addInitScript(()=>performance.setResourceTimingBufferSize(4000))
  await p.goto(base.href + '?studio=cast',{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.body.dataset.models==='6')
  const pack=await p.evaluate(async()=>{
    const entry=performance.getEntriesByType('resource').find(e=>e.name.includes('/src/stage.ts'))
    const {photos,portraits,missing} = await import(entry.name)
    for(let i=0;!photos.before&&i<60;i++)await new Promise(requestAnimationFrame)
    if(missing.length)throw Error('Missing cast')
    return {...portraits,before:photos.before}
  })
  assert.equal(Object.keys(pack).length,7)
  for(const [name,data] of Object.entries(pack)){
    assert.ok(typeof data==='string' && data.startsWith('data:image/webp;base64,'),name)
    assert.ok(/^[a-z]+$/i.test(name))
    assert.ok(data.length>2000)
  }
  await mkdir('public/crew',{recursive:true})
  for (const [name,data] of Object.entries(pack)){
    const bytes=Buffer.from(data.split(',')[1],'base64')
    await writeFile('public/crew/'+name+'.webp',bytes)
    console.log(name,bytes.length)
  }
} finally { await browser.close() }
