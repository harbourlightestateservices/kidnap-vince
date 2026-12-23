// Capture the first usable frame and cold transfers under mobile-like latency.
// The model-only delay is repeatable without making hundreds of Vite imports slow.
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4765/')
assert.equal(base.hostname, '127.0.0.1')
const browser = await launch()
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3,
  })
  const errors = []
  p.on('pageerror', err => { if(!err.stack?.includes('/@vite/client')) errors.push(err.message) })
  p.setDefaultTimeout(45_000)
  await p.addInitScript(() => {
    performance.setResourceTimingBufferSize(3000)
    const profile = window.boarding = { models: [], tasks: [], photos: 0 }
    const encode = HTMLCanvasElement.prototype.toDataURL
    HTMLCanvasElement.prototype.toDataURL = function(...args) {
      if (this.width===224 || this.width===1248) profile.photos++
      return encode.apply(this,args)
    }
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) profile.tasks.push([Math.round(e.startTime),Math.round(e.duration)])
    }).observe({entryTypes:['longtask']})
    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(() => profile.models.push([document.body.dataset.models,Math.round(performance.now())]))
        .observe(document.body,{attributeFilter:['data-models']})
    })
  })
  let inflight = 0, peak = 0
  await p.route('**/cast/*', async route => {
    peak = Math.max(++inflight,peak)
    const response = await route.fetch()
    await new Promise(resolve => setTimeout(resolve, 225))
    await route.fulfill({response})
    inflight--
  })
  await p.goto(base.href, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.waitForTimeout(400)
  const timings = await p.evaluate(() => {
    const resources = performance.getEntriesByType('resource').filter(r=>r.name.includes('/cast/'))
    const rows = resources.map(r=>[r.name.split('/').pop(),r.encodedBodySize,Math.round(r.startTime),Math.round(r.responseEnd)])
    return {...boarding,rows,total:rows.reduce((v,r)=>v+r[1],0),crew:Math.round(boarding.models.at(-1)[1]-rows[0][2])}
  })
  console.log(JSON.stringify({...timings,peak}))
  assert.deepEqual(errors,[])
  assert.ok(peak >= 2 && peak <= 3, 'Downloads should overlap with a bounded queue')
  assert.equal(timings.models.length,6)
  assert.equal(timings.photos,0,'Do not encode souvenir shots during startup')
  assert.ok(timings.total < 8_000_000, 'Send compact crew assets')
  await p.tap('[data-go=solo]')
  await p.fill('#nick','Finch')
  await p.tap('[data-act=enter]')
  await p.waitForSelector('#roomcode')
  assert.equal(await p.locator('.waiting').count(),0)
} finally {
  await browser.close()
}
