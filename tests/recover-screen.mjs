// Force a WebGL interruption through the renderer, with a held direction,
// then repeat behind Settings. The game clock and hands must recover independently.
import {solo, launch} from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const {p, tap, click, finish, snap} = await solo(browser,'375x740',{name:'recover-screen'})
  const time = () => p.evaluate(() => window.practiceRoom.game.now)
  const lose = async () => {
    await p.evaluate(() => {
      const gl = document.querySelector('#world').getContext('webgl2')
      window.loss = gl.getExtension('WEBGL_lose_context')
      window.loss.loseContext()
    })
    await p.waitForSelector('#screenRecovery:not([hidden])',{timeout:5000})
    const before = await time()
    await p.waitForTimeout(600)
    assert.equal(await time(),before,'solo clock must stop during context loss')
  }
  const restore = async () => {
    await p.evaluate(() => window.loss.restoreContext())
    await p.waitForSelector('#screenRecovery',{state:'hidden'})
  }
  await p.keyboard.down('KeyW')
  await lose()
  await snap('lost')
  await restore()
  const now = await time()
  await p.waitForFunction(start => window.practiceRoom.game.now>start+320,now)
  await p.keyboard.up('KeyW')
  await click('settings')
  await lose()
  await restore()
  const paused = await time()
  await p.waitForTimeout(500)
  assert.equal(await time(),paused,'graphics restoration must not close Settings or spend solo time')
  await tap('[data-act=close]')
  await p.waitForFunction(start => window.practiceRoom.game.now>start+500,paused)
  await snap('recovered')
  await finish()
  console.log('WebGL loss during driving and Settings, solo time held and resumed.')
} finally {
  await browser.close()
}
