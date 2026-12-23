// Render identical poses through the actual driver camera twice. Every visible
// pixel must match, even when the head is outside the lens and the torso isn't.
import { writeFile } from 'node:fs/promises'
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['390x844', '1280x750', '844x390']) {
    const { p, finish } = await solo(browser, size, { name: 'occupants' })
    await p.evaluate(async () => {
      const asset = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/stage.ts'))
      const { Stage } = await import(asset.name)
      const draw = Stage.prototype.draw
      Stage.prototype.draw = function (t) {
        const result = draw.call(this, t)
        if (this.first?.active) window.currentStage = this
        return result
      }
    })
    await p.waitForFunction(
      () => window.currentStage?.first?.people.filter((a) => a.visible).length >= 3,
      null,
      { timeout: 9000 },
    )
    const result = await p.evaluate(() => {
      const stage = window.currentStage,
        gl = stage.gl,
        ctx = gl.getContext()
      const { scene, cam } = stage.first
      const start = cam.quaternion.clone()
      const meshes = stage.actors.map((a) => a.surface)
      const callbacks = meshes.map((m) => [m.onBeforeRender, m.onAfterRender])
      const setup = (enabled) =>
        meshes.forEach((m, i) => {
          const [before, after] = callbacks[i]
          m.onBeforeRender = enabled ? before : () => {}
          m.onAfterRender = enabled ? after : () => {}
        })
      const width = ctx.drawingBufferWidth,
        height = ctx.drawingBufferHeight
      const current = new Uint8Array(width * height * 4),
        raw = new Uint8Array(current.length)
      const render = (enabled, buffer) => {
        setup(enabled)
        gl.render(scene, cam)
        ctx.readPixels(0, 0, width, height, ctx.RGBA, ctx.UNSIGNED_BYTE, buffer)
        return gl.info.render.triangles
      }
      const angles = [0, 0.26, 0.68, 1.15, 1.55, 1.95, 2.3, Math.PI, -1.54, -0.79]
      const rows = [],
        evidence = []
      try {
        for (const angle of angles) {
          cam.quaternion.copy(start)
          cam.rotateY(angle)
          cam.updateMatrixWorld(true)
          // Let materials newly visible at this angle finish their first draw.
          render(false, current)
          const all = render(false, raw)
          const kept = render(true, current)
          let differences = 0
          for (let j = 0; j < raw.length; j++) if (raw[j] !== current[j]) differences++
          if (differences) {
            evidence.push(gl.domElement.toDataURL())
            render(false, raw)
            evidence.push(gl.domElement.toDataURL())
          }
          rows.push({ angle, all, kept, differences })
        }
      } finally {
        cam.quaternion.copy(start)
        setup(true)
        gl.render(scene, cam)
      }
      return { rows, evidence, error: ctx.getError(), ride: stage.s.world.ride }
    })
    const rows = result.rows,
      forward = rows[0]
    const total = (k) => rows.reduce((acc, r) => acc + r[k], 0)
    console.log(
      size,
      'ride',
      result.ride,
      'forward',
      forward.all,
      '→',
      forward.kept,
      'all angles',
      total('all'),
      '→',
      total('kept'),
      'differences',
      total('differences'),
    )
    for (const [k, data] of result.evidence.entries())
      await writeFile('.tmp/occupants/' + size + '-' + k + '.png', Buffer.from(data.split(',')[1], 'base64'))
    if (total('differences')) console.log(rows)
    assert.equal(result.error, 0)
    assert.ok(total('kept') < total('all'))
    assert.equal(total('differences'), 0)
    await finish()
  }
} finally {
  await browser.close()
}
