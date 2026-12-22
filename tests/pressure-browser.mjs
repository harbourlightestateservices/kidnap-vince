// Run with node --import tsx tests/pressure-server.ts on loopback, after npm run build.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.BASE || 'http://127.0.0.1:4464/'
await mkdir('.tmp/QA', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: [
    '--enable-gpu',
    '--no-first-run',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const errors = []
async function scenario(mode, touch) {
  const p = await browser.newPage(
    touch
      ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
      : { viewport: { width: 1280, height: 740 } },
  )
  p.setDefaultTimeout(18000)
  await p.addInitScript(() => {
    // Isolate decoded dialogue from procedural road noise, which also
    // plays on AudioBufferSourceNodes when the driver answers a call.
    window.heard = []
    const dialogue = new WeakSet()
    const decode = BaseAudioContext.prototype.decodeAudioData
    BaseAudioContext.prototype.decodeAudioData = function (...args) {
      const promise = decode.apply(this, args)
      promise.then(buffer => dialogue.add(buffer), () => {})
      return promise
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && dialogue.has(this.buffer)) window.heard.push([this.buffer.duration, this.playbackRate.value, this.context.state])
      return start.apply(this, args)
    }
  })
  p.on('pageerror', (e) => errors.push(String(e)))
  const tap = (s) => (touch ? p.tap(s) : p.click(s))
  const shot = (name) => p.screenshot({ path: '.tmp/QA/check-' + name + '.jpg', quality: 86 })
  async function winRing() {
    await p.waitForSelector('#checkFace')
    const r = await p.locator('#checkFace').boundingBox()
    const image = shot(mode + '-dial')
    // Aim within the painted zone and wait for the acknowledged turn,
    // including the one recovery sweep allowed after a miss.
    for (let j = 0; j < (mode === 'Cuffs' ? 4 : 3); j++) {
      const turn = await p.waitForFunction(
        () => {
          const check = document.querySelector('#check')
          if (check.hidden) return 'complete'
          if (!document.querySelector('#checkFace.timely')) return false
          const angle = (id) => parseFloat(document.getElementById(id).getAttribute('transform').slice(7))
          const arc = parseFloat(document.querySelector('#safeArc').getAttribute('stroke-dasharray'))
          return Math.abs(angle('checkHand') - angle('aimTick')) < arc * 0.32 && check.dataset.id
        },
        null,
        { polling: 'raf', timeout: 3000 },
      )
      if ((await turn.jsonValue()) === 'complete') break
      if (touch) {
        await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2)
      } else await p.keyboard.press('e')
      await p.waitForFunction(
        (id) => {
          const check = document.querySelector('#check')
          return check.hidden || check.dataset.id !== id
        },
        turn,
        { polling: 'raf', timeout: 1500 },
      )
    }
    await p.waitForSelector('#check', { state: 'hidden' })
    await image
  }
  try {
    await p.goto(base, { waitUntil: 'domcontentloaded' })
    await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 45000 })
    // Solo runs entirely in the browser. Use the fixture's private loopback room.
    await tap('[data-go=host]')
    await p.fill('#nick', mode)
    await tap('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    if (mode === 'Ring') await tap('[data-claim=Vince]')
    await tap('[data-act=quick]')
    await tap('[data-act=ready]')
    await tap('[data-act=start]')
    await p.waitForSelector('#fp')
    if (mode === 'Ring' || mode === 'Cuffs') {
      const startVis = Number(await p.getAttribute('#personal', 'aria-valuenow'))
      await winRing()
      if (mode === 'Ring') await p.waitForSelector('[data-role=burst]')
      else
        await p.waitForFunction(
          (prev) =>
            Number(document.querySelector('#personal').getAttribute('aria-valuenow')) === prev + 2 &&
            Number(document.querySelector('#suspicion').getAttribute('aria-valuenow')) >= 12,
          startVis,
          { timeout: 2200 },
        )
    } else if (mode === 'Custody') {
      await p.waitForSelector('#standins summary')
      await tap('#standins summary')
      await shot(mode)
      await tap('[data-standin=Dominic]')
      await p.waitForSelector('#ui[data-me=Dominic] #fp:not(.watch)')
      await p.reload({ waitUntil: 'domcontentloaded' })
      await p.waitForSelector('#ui[data-me=Dominic] #fp')
    } else if (mode === 'Empty' || mode === 'Full') {
      await tap('#searchSpot:enabled')
      if (mode === 'Empty') {
        await p.waitForSelector('#searchSpot:disabled:has-text("Dumpster empty")')
        assert.equal(await p.locator('#pocket [data-role=item]').count(), 0)
      } else {
        await p.waitForSelector('#searchSpot:disabled:has-text("free your pocket")')
        await tap('#pocket [data-role=drop]')
        await tap('#searchSpot:has-text("Take sober pill")')
        await p.waitForSelector('#pocket [data-role=item]:has-text("Sober pill")')
      }
      await shot(mode)
    } else if (['Closet', 'Dumpster', 'HideSearch'].includes(mode)) {
      const button = '#searchSpot'
      await p.waitForSelector(
        button + ':has-text("Search ' + (mode === 'Closet' ? 'closet' : 'dumpster') + '")',
      )
      if (mode === 'HideSearch') await p.waitForSelector('#use:has-text("Hide in Dumpster")')
      if (!touch) await p.waitForSelector('#searchSpot kbd:has-text("R")')
      assert.ok(Number(await p.getAttribute('#buzz', 'aria-valuenow')) > 0)
      await shot(mode)
      if (touch) await tap(button)
      else await p.keyboard.press('r')
      await p.waitForSelector('#pocket [data-role=item]:has-text("Sober pill")')
      await p.waitForSelector('#searchSpot:disabled:has-text("Pill collected")')
      await p.waitForTimeout(350)
      await shot(mode + 'Found')
      if (touch) await tap('#pocket [data-role=item]')
      else await p.keyboard.press('g')
      await p.waitForSelector('#buzz[aria-valuenow="0"]')
      if (mode === 'HideSearch') {
        await tap('#use:has-text("Hide in Dumpster")')
        await p.waitForSelector('#use:has-text("Exit Dumpster")')
      }
    } else if (['CallPC', 'CallTap', 'Slip'].includes(mode)) {
      await p.waitForSelector('#checkin[data-state=call]')
      if (touch) await tap('#incoming')
      else {
        assert.match(await p.innerText('#incoming'), /P to answer/)
        await p.keyboard.press('p')
      }
      await p.waitForSelector('#checkFace')
      await shot(mode + '-voice')
      if (mode === 'Slip') {
        await p.waitForSelector('#callCaption.worried')
        await p.waitForSelector('#tone:has-text("Worried")')
        await p.waitForSelector('#visit[data-state=seeking]')
        await shot(mode + '-timer')
      } else {
        await p.waitForSelector('#checkFace.timely')
        if (touch) await tap('#checkFace')
        else await p.keyboard.press('e')
        await p.waitForSelector('#tone:has-text("Reassured")')
        await p.waitForSelector('#checkin[data-state=quiet]')
      }
      const clips = await p.evaluate(() => window.heard)
      console.log('Playback', clips)
      assert.ok(clips.filter((a) => a[2] === 'running').length >= 3)
      assert.notEqual(clips[0][1], clips[1][1])
    } else if (mode === 'CarGift') {
      await p.waitForSelector('#use:has-text("Give")')
      await shot(mode + '-wife')
      await tap('#use')
      await p.waitForSelector('#visit[data-state=thanks]')
    } else if (['Gift', 'Choc', 'Home', 'PhonePose'].includes(mode)) {
      if (mode === 'PhonePose') {
        await p.waitForTimeout(3500)
        await shot(mode)
      } else {
        await p.waitForSelector('#visit[data-state=seeking]')
        await shot(mode + '-shop')
        if (mode !== 'Home') {
          if (touch) await tap('#use:has-text("Buy")')
          else await p.keyboard.press('e')
          await p.waitForSelector('#visit span:has-text("ready")')
        }
        await p.waitForSelector('#visit[data-state=visit]')
        await p.waitForTimeout(2900)
        await shot(mode + '-wife')
        if (mode !== 'Home') {
          if (touch) await tap('#use:has-text("Give")')
          else await p.keyboard.press('e')
          await p.waitForSelector('#visit[data-state=thanks]')
          await shot(mode + '-thanks')
        } else {
          await p.waitForSelector('#standins summary')
        }
      }
    } else if (mode === 'RoadRaid') {
      await p.waitForSelector('#fp.chaseFilm #rideToggle')
      await p.keyboard.press('x')
      await p.waitForSelector('#fp.onfoot.raiding:not(.carChase) #rideToggle[data-role=board0]')
      await shot(mode)
      await p.waitForSelector('#raid small:has-text("Detection")')
      await p.keyboard.press('x')
      await p.waitForSelector('#fp.driving.carChase #rideToggle[data-role=exit]')
      await shot(mode + 'Drive')
    } else if (mode === 'Doors' || mode === 'Mobile') {
      await p.waitForSelector('#fp.driving #rideToggle[data-role=exit]')
      await p.waitForSelector('#checkin')
      await shot(mode)
      if (!touch) {
        await p.waitForSelector('#checkin kbd:has-text("P")')
        await p.mouse.click(590, 320)
        await p.waitForFunction(() => !!document.pointerLockElement)
        await p.keyboard.press('p')
        await p.waitForSelector('#cell .contact')
        assert.ok(await p.evaluate(() => !document.pointerLockElement))
        await p.keyboard.press('Escape')
        await p.waitForSelector('#cell', { state: 'hidden' })
      }
      await tap('#checkin')
      await p.waitForSelector('#cell .contact')
      await tap('[data-phone=text0]')
      await p.waitForSelector('#pocket:has-text("Update sent")')
      if (touch) await tap('#rideToggle')
      else await p.keyboard.press('x')
      await p.waitForSelector('#fp.onfoot #rideToggle[data-role=board0]')
      await p.waitForTimeout(840)
      await shot(mode + 'Foot')
      await tap('#checkin')
      await p.waitForSelector('#cell .contact')
      await tap('[data-phone=close]')
      await tap('#rideToggle')
      await p.waitForSelector('#fp.driving #rideToggle[data-role=exit]')
    } else if (mode === 'JailPC' || mode === 'JailTap') {
      const actions = ['Break into jail', 'Page guards', 'Take cell key', 'Unlock cell', 'Get everyone out']
      for (const [n, title] of actions.entries()) {
        const selector = '#use:has-text("' + title + '")'
        await p.waitForSelector(selector)
        if (!n && touch) {
          await p.waitForSelector('#fp.onfoot #joystick.canRun')
          assert.equal(await p.innerText('#task'), 'Jail entrance')
          assert.ok(await p.isHidden('#navpoint'))
          await shot('JailFoot')
        }
        if (n) {
          assert.match(
            await p.innerText('#jailHint'),
            new RegExp(n + '/4.*' + (touch ? 'Tap' : 'Press E') + '.*' + title),
          )
          await shot(mode + n)
        }
        if (!touch && n % 2 === 0) await p.keyboard.press('e')
        else await tap(selector)
      }
      await p.waitForSelector('#fp:not(.jail) #pocket:has-text("Rescued")')
    } else if (mode === 'Rescue') {
      await p.waitForSelector('#use:has-text("Break into jail")')
      await tap('#use')
      await p.waitForSelector('#fp.jail')
      await shot(mode)
    } else if (mode === 'Scout') {
      await tap('#pocket [data-role=item]')
      await p.waitForSelector('#pocket:has-text("Red = reporting")')
      await p.waitForTimeout(520)
      await shot(mode)
    } else if (mode === 'Hazy' || mode === 'Seventh') {
      await p.waitForSelector('#pocket [data-role=item]')
      if (mode === 'Hazy') {
        await p.waitForSelector('#suspicionRate:has-text("+1/4.5s")')
        await tap('#pocket [data-role=item]')
      }
      await p.waitForSelector('#buzz:has-text("Hazy")')
      assert.match(await p.innerText('#buzz'), /≈/)
      assert.doesNotMatch(await p.innerText('#buzz'), /💧/)
      assert.match(await p.getAttribute('#buzz', 'aria-valuetext'), /unreliable/)
      const first = await p.getAttribute('#buzz', 'aria-valuenow')
      await p.waitForFunction(
        (prev) => document.querySelector('#buzz').getAttribute('aria-valuenow') !== prev,
        first,
        { timeout: 3000 },
      )
      await tap('#pack')
      await p.waitForSelector('#drinkHelp:has-text("Lost count")')
      assert.doesNotMatch(await p.innerText('#clockHelp'), /\d/)
      assert.match(await p.innerText('#drinkHelp'), /Blackout at 7/i)
      assert.doesNotMatch(await p.textContent('#suspicionRate'), /\d/)
      await shot(mode)
      if (mode === 'Seventh') {
        await tap('#pack')
        await p.keyboard.press('g')
        await p.waitForSelector('#fp.blackout #buzz:has-text("Blackout")')
        assert.equal(await p.getAttribute('#suspicion', 'aria-valuenow'), '100')
        await p.waitForSelector('#notice:has-text("blacked out")')
        await shot('Blackout')
      }
    } else if (mode === 'Heat' || mode === 'Hero') {
      const hero = mode === 'Hero'
      await p.waitForSelector('#pocket [data-role=item]')
      await p.waitForSelector(hero ? '#buzz:has-text("2/3")' : '#suspicionRate:has-text("+1/3s")')
      await shot(mode + '-before')
      if (touch) await tap('#pocket [data-role=item]')
      else await p.keyboard.press('g')
      await p.waitForSelector(
        hero ? '#fp.heroTrip #buzz:has-text("Hero Trip")' : '#suspicionRate:has-text("+1/3.6s")',
      )
      const sus = Number(await p.getAttribute('#suspicion', 'aria-valuenow'))
      if (hero) {
        assert(sus < 3)
        assert.equal(await p.getAttribute('#personal', 'aria-valuenow'), '12')
        assert.equal(await p.textContent('#personalRate'), '×1.76')
      } else {
        assert(sus < 45)
        await tap('#pack')
        await p.waitForSelector('#clockHelp:has-text("3.6s")')
      }
      await shot(mode)
    } else if (mode === 'Trip') {
      await p.waitForSelector('#buzz[aria-valuenow="50"]')
      await shot(mode)
    } else {
      await p.waitForSelector('#use:has-text("Get out")')
      await tap('#use')
      await p.waitForSelector('#fp.onfoot')
      await p.waitForSelector(mode === 'CPR' ? '#use:has-text("Resuscitate")' : '#use:has-text("Wrestle")')
      await shot(mode)
      await tap('#use')
      await winRing()
      if (mode === 'Crash') {
        await p.waitForSelector('#fp.phoneShot')
        await p.waitForTimeout(1180)
        await shot('Snap')
      }
      await p.waitForSelector('#fp.seated')
      if (mode === 'CPR') await p.waitForSelector('#notice:has-text("Resuscitated")')
    }
    console.log('PASS', mode, touch ? 'touch' : 'desktop')
  } catch (e) {
    await shot(mode + '-error')
    console.log('FAILED', mode, e.message.slice(0, 520), (await p.innerText('body')).slice(-330))
    errors.push(mode + ' ' + e.message.slice(0, 100))
  } finally {
    await p.close()
  }
}
try {
  for (const name of process.argv.length > 2
    ? process.argv.slice(2)
    : [
        'Ring',
        'Cuffs',
        'Custody',
        'Rescue',
        'Trip',
        'Hero',
        'Scout',
        'Heat',
        'Hazy',
        'Seventh',
        'CPR',
        'Crash',
        'Doors',
        'Mobile',
        'JailPC',
        'JailTap',
        'Closet',
        'Dumpster',
        'HideSearch',
        'Empty',
        'Full',
        'CallPC',
        'CallTap',
        'Slip',
        'Gift',
        'Choc',
        'Home',
        'PhonePose',
        'CarGift',
        'RoadRaid',
      ])
    await scenario(
      name,
      ![
        'Seventh',
        'Heat',
        'Cuffs',
        'Closet',
        'Doors',
        'JailPC',
        'CallPC',
        'Choc',
        'PhonePose',
        'RoadRaid',
      ].includes(name),
    )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
