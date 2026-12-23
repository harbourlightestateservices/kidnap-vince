// Real WebGL renderer counters + post-GC heap over repeated venue changes.
// Run against Vite dev only. No game state is edited, no test API is shipped.
import { startLedger } from './webgl-ledger.mjs'
import { launch } from './solo-lab.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const target = new URL(process.env.BASE || 'http://127.0.0.1:4760/')
assert.equal(target.hostname, '127.0.0.1')
const laps = Number(process.env.LAPS || 3)
const name = process.env.LABEL || 'endurance'
const dir = '.tmp/' + name
await mkdir(dir, { recursive: true })
const browser = await launch()
const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } })
const errors = [],
  record = []
p.on('pageerror', (e) => {
  if (!e.stack?.includes('/@vite/client')) {
    errors.push(e.message)
    console.log('pageerror', e.stack?.slice(0, 220))
  }
})
p.on('crash', () => errors.push('tab crashed'))
const cdp = await p.context().newCDPSession(p)
p.setDefaultTimeout(45000)
const tap = (sel) =>
  p
    .locator(sel + ':visible')
    .first()
    .tap()
const act = (key) => tap('[data-act="' + key + '"]')
async function measure(lap, id) {
  await cdp.send('HeapProfiler.collectGarbage')
  const { usedSize } = await cdp.send('Runtime.getHeapUsage')
  const { documents, nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
  const info = await p.evaluate(() => {
    const stage = window.stageTest
    const g = stage.gl,
      canvas = stage.s.world?.stop === 12 ? document.querySelector('#festival canvas') : g.domElement
    const c = document.createElement('canvas')
    c.width = 16
    c.height = 12
    const ctx = c.getContext('2d')
    ctx.drawImage(canvas, 0, 0, 16, 12)
    const a = new Uint32Array(ctx.getImageData(0, 0, 16, 12).data.buffer)
    return {
      n: g.info.render.frame,
      draws: g.info.render.calls,
      ...g.info.memory,
      programs: g.info.programs.length,
      alive: !g.getContext().isContextLost(),
      colours: new Set(a).size,
      step: stage.s.world?.step,
    }
  })
  const m = { lap, id, heap: Math.round(usedSize / 1048576), documents, nodes, jsEventListeners, ...info }
  record.push(m)
  console.log(
    lap,
    id,
    m.step,
    info.n,
    'heap',
    m.heap,
    'MB',
    'geometry',
    info.geometries,
    'textures',
    info.textures,
    'programs',
    info.programs,
    'listeners',
    jsEventListeners,
    'colours',
    info.colours,
  )
  assert(m.alive && m.colours >= 4, 'Blank picture ' + JSON.stringify(m))
}
async function restore() {
  const capable = await p.evaluate(() => {
    const gl = window.stageTest.gl.getContext()
    const lose = gl.getExtension('WEBGL_lose_context')
    if (!lose) return false
    window.restored = false
    gl.canvas.addEventListener('webglcontextrestored', () => (window.restored = true), { once: true })
    gl.canvas.addEventListener('webglcontextlost', () => setTimeout(() => lose.restoreContext(), 420), {
      once: true,
    })
    lose.loseContext()
    return true
  })
  assert(capable, 'WebGL context loss extension not available')
  await p.waitForFunction(() => window.restored)
  await p.waitForFunction(() => window.stageTest.gl.info.render.frame > 3)
  await p.waitForTimeout(800)
  console.log('WebGL restored')
}
try {
  await p.goto(target.href + '?seed=112', { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => document.body.dataset.models === '6')
  await p.evaluate(async () => {
    const uri = performance.getEntriesByType('resource').find((x) => x.name.includes('/src/stage.ts'))?.name
    const { Stage } = await import(uri || '/src/stage.ts')
    const resize = Stage.prototype.resize
    Stage.prototype.resize = function () {
      window.stageTest = this
      return resize.call(this)
    }
    window.dispatchEvent(new Event('resize'))
    Stage.prototype.resize = resize
  })
  await p.waitForFunction(() => !!window.stageTest)
  if (process.env.LEDGER === '1') await startLedger(p)
  await tap('[data-go=solo]')
  await p.fill('#nick', 'Marathon')
  await act('enter')
  await act('activities')
  const ids = (process.env.ROUTE || '10,63,13,0,11,14,2,53,4,8,12,15,6,10').split(',').map(Number)
  for (let lap = 1; lap <= laps; lap++) {
    for (const [slot, id] of ids.entries()) {
      if (process.env.LEDGER === '1') await p.evaluate(([n, id]) => window.ledger.start(n, id), [lap, id])
      if (id >= 51) await tap('[data-activities="1"]')
      await tap('[data-try="' + id + '"]')
      await p.locator('#fp').waitFor()
      await p.waitForFunction((n) => window.stageTest.s?.world?.stop === n, id)
      await p.waitForTimeout(Number(process.env.HOLD || 1600))
      const n = await p.evaluate(() => window.stageTest.gl.info.render.frame)
      if (id === 12) {
        const elapsed = await p.evaluate(() => window.stageTest.s.world?.festival?.elapsed)
        await p.waitForFunction((x) => window.stageTest.s.world?.festival?.elapsed > x + 110, elapsed)
        await p.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        )
      } else await p.waitForFunction((previous) => window.stageTest.gl.info.render.frame > previous + 3, n)
      if (lap === 1 && (slot === 1 || slot === 3) && process.env.LOSE !== '0') await restore()
      if (slot === 2) await p.setViewportSize({ width: 844, height: 390 })
      if (slot === 3) await p.setViewportSize({ width: 390, height: 844 })
      if (slot === 2 || slot === 3) await p.waitForTimeout(800)
      await measure(lap, id)
      if (!(await p.locator('[data-act="moreActivities"]:visible').count())) await act('settings')
      await act('moreActivities')
      await p.locator('[data-activities="0"]').waitFor()
      if (process.env.LEDGER === '1' && slot === ids.length - 1)
        await writeFile(
          dir + '/ledger-' + lap + '.json',
          JSON.stringify(await p.evaluate(() => window.ledger.report()), null, 2),
        )
    }
  }
  const rows = record.filter((_, i) => i % ids.length === ids.length - 1)
  console.log('Repeat samples', JSON.stringify(rows))
  assert.deepEqual(errors, [])
  if (laps > 1) {
    assert(rows.at(-1).heap < rows[0].heap + 25, 'Live JS exceeds heap growth budget')
    assert(rows.at(-1).textures < rows[0].textures + 20, 'Unbounded texture growth')
    assert(rows.at(-1).geometries < rows[0].geometries + 120, 'Unbounded geometry growth')
    assert(rows.at(-1).jsEventListeners < rows[0].jsEventListeners + 16, 'Retained listeners')
    assert(rows.at(-1).nodes < rows[0].nodes + 300, 'Detached activity screens')
    if (laps >= 3) {
      assert(rows.at(-1).geometries <= rows[1].geometries + 16, 'Geometry kept growing after warmup')
      assert(rows.at(-1).textures <= rows[1].textures + 5, 'Texture retention after warmup')
    }
  }
} catch (e) {
  await p.screenshot({ path: dir + '/failed.jpg', quality: 88 }).catch(() => {})
  console.log(
    'Diagnostics',
    await p
      .evaluate(() => [window.stageTest?.s?.world?.stop, document.body.innerText.slice(0, 280)])
      .catch(() => undefined),
  )
  throw e
} finally {
  await writeFile(dir + '/report.json', JSON.stringify({ record, errors }, null, 2))
  await browser.close()
}
