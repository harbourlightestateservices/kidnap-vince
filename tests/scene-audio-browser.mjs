// Measure decoded sources in the running game. No microphone access or
// changes to system output. The fixture lives only in Vite development.
import { webkit } from 'playwright'
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = process.argv.includes('--webkit') ? await webkit.launch({ headless: true }) : await launch()
const sizes = process.argv.slice(2).filter((s) => /^\d+x\d+$/.test(s))
try {
  for (const size of sizes.length ? sizes : ['390x844', '1280x760']) {
    const { p, snap, finish, errors } = await solo(browser, size, { name: 'street-mix', seed: 217 })
    try {
      await p.evaluate(async () => {
        const lib = (file) =>
          performance.getEntriesByType('resource').find((x) => x.name.includes('/src/' + file + '.ts'))
            ?.name || '/src/' + file + '.ts'
        const { HarbourMix } = await import(lib('mixer'))
        const { SceneAudio } = await import(lib('scene-audio'))
        const fx = await import(lib('audio'))
        const tick = HarbourMix.prototype.tick,
          play = SceneAudio.prototype.run
        window.launched = {}
        window.fx = fx
        HarbourMix.prototype.tick = function (...args) {
          window.roomMix = this
          return tick.apply(this, args)
        }
        SceneAudio.prototype.run = function (id, layer) {
          const before = this.active.has(id)
          const ok = play.call(this, id, layer)
          if (ok && !before) launched[id] = (launched[id] || 0) + 1
          return ok
        }
        window.sounding = (key) => roomMix.location.active.has(key)
        window.t = window.practiceRoom.game.street
      })
      const captions = process.argv.includes('--captions')
      if (captions) {
        assert.equal(
          await p.evaluate(() => typeof window.AudioContext),
          'undefined',
          'Expected a no-audio test engine',
        )
      } else await p.waitForFunction(() => window.roomMix?.ctx?.state === 'running' && sounding('cab'))
      await p.route('**/voices/drive-fish-*.mp3', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 680))
        await route.continue()
      })
      await p.evaluate(async () => {
        const { atPlaza } = await import('/tests/plaza.ts')
        atPlaza(t)
        t.party.end(true)
        const w = t.w
        w.people.forEach((q, i) => Object.assign(q, { seat: i, inside: false, stamp: 0 }))
        w.join = true
        t.convoy.start()
        t.step('road')
        w.until = 0
        w.since = t.now + 3500
        w.stop = w.trip = 10
        w.city.done = [6]
        w.city.pin = 10
      })
      if (!captions)
        await p.waitForFunction(
          () =>
            performance.getEntriesByType('resource').filter((x) => x.name.includes('/voices/drive-fish-'))
              .length >= 2,
        )
      await p.evaluate(() => {
        if (t.w.voice?.car) throw Error('The first caption beat the slow preload')
        const w = t.w
        w.since = t.now - 5200
        for (const v of w.fleet) Object.assign(v, { speed: 7 })
        t.banter.tick()
        window.speakerTrace = []
        window.readSpeaker = setInterval(() => {
          if (t.w.voice?.car) {
            const id = t.w.voice.car.speaker
            speakerTrace.push([
              id,
              fx.roadSpeech(id),
              document.querySelector('#notice')?.textContent,
              document.querySelector('#crewStrip .speaking')?.title,
            ])
          }
        }, 45)
      })
      await p.waitForFunction(() =>
        speakerTrace.some(
          ([id, v, txt, title]) =>
            id === 2 &&
            (v > 0.03 || typeof window.AudioContext === 'undefined') &&
            txt?.includes('fish in my jacket') &&
            title?.includes('Brody'),
        ),
      )
      await snap('fish')
      await p.waitForFunction(() =>
        speakerTrace.some(
          ([id, v, txt, title]) =>
            id === 0 &&
            (v > 0.03 || typeof window.AudioContext === 'undefined') &&
            txt?.includes('plus one') &&
            title?.includes('Brandon'),
        ),
      )
      await snap('plus-one')
      await p.evaluate(() => {
        clearInterval(readSpeaker)
        t.raid.begin()
      })
      if (captions) {
        await p.waitForFunction(() => !!t.w.raid && !document.querySelector('#crewStrip .speaking'))
        const silent = await p.evaluate(() => speakerTrace.every(([, v]) => v === 0))
        assert(silent)
        console.log(size, 'Captions and speaker highlights only, Web Audio unavailable in this engine')
        continue
      }
      await p.waitForFunction(() => !!t.w.raid && sounding('response'))
      const chase = await p.evaluate(() => ({
        clips: [...roomMix.location.active.keys()],
        voice: !!t.w.voice,
        peak: Math.max(...speakerTrace.map((a) => a[1])),
        actors: [...new Set(speakerTrace.map((a) => a[0]))],
        rate: roomMix.location.active.get('cab')?.audio.playbackRate.value,
      }))
      console.log(size, 'chase', chase)
      assert(!chase.voice && chase.peak > 0.03 && chase.rate > 0)
      assert.deepEqual(chase.actors, [2, 0])
      await p.evaluate(() => t.raid.finish())
      await p.waitForFunction(() => !t.w.raid && !sounding('response'))
      // Park at the quayside. The ambient layer should be muted independently.
      await p.evaluate(() => {
        const w = t.w
        for (const v of w.fleet) Object.assign(v, { x: 690, z: -33, yaw: 1.57, speed: 0 })
        t.syncSeats()
      })
      await p.waitForFunction(() => sounding('waterline'))
      await p.evaluate(() => {
        fx.prefs.ambience = 0
        fx.refreshVolume()
      })
      await p.waitForFunction(() => !sounding('waterline') && sounding('cab'))
      await p.evaluate(() => {
        fx.prefs.effects = 0
        fx.prefs.ambience = 45
        fx.refreshVolume()
      })
      await p.waitForFunction(() => !sounding('cab') && sounding('waterline'))
      await p.evaluate(() => {
        fx.prefs.effects = 65
        fx.refreshVolume()
      })
      await p.waitForFunction(() => sounding('cab'))
      await p.evaluate(() => {
        t.w.stop = t.w.trip = 6
        t.step('places', 14000)
      })
      await p.waitForFunction(() => sounding('applause') && !sounding('cab') && !sounding('waterline'))
      await p.evaluate(() => {
        fx.prefs.effects = 0
        fx.refreshVolume()
      })
      await p.waitForFunction(() => !sounding('applause'))
      await p.evaluate(() => {
        fx.prefs.effects = 65
        fx.refreshVolume()
      })
      await p.waitForTimeout(510)
      const stats = await p.evaluate(() => ({
        launched,
        ready: [...roomMix.location.ready].map(([id, buf]) => [id, buf.duration]),
        active: roomMix.location.active.size,
      }))
      console.log(size, 'faders and applause', stats)
      assert.equal(stats.launched.applause, 1)
      assert.equal(stats.active, 0)
      assert.equal(stats.ready.length, 4)
      assert.deepEqual(errors, [])
    } catch (error) {
      console.error(
        errors,
        await p.evaluate(() => ({
          text: document.body.innerText.slice(0, 270),
          step: window.t?.w.step,
          context: window.fx?.effectsContext()?.state,
          api: typeof window.AudioContext,
          muted: window.fx?.prefs.muted,
          pan: typeof window.AudioContext?.prototype?.createStereoPanner,
          recordings: Object.keys(window.launched ?? {}),
          voice: window.t?.w.voice,
          counts: window.speakerTrace?.length,
          samples: window.speakerTrace?.filter((_, i) => i % 10 === 0).slice(0, 12),
          layers: window.roomMix && [...roomMix.location.active.keys()],
        })),
      )
      await snap('failed')
      throw error
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
