// Check the visible controls on a real run. Optional audit for deeper testing:
// npm install --prefix .tmp/audit --no-save --ignore-scripts axe-core@4.10.3
// node tests/hud-access-browser.mjs --axe
import { webkit } from 'playwright'
import { launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const audit = process.argv.includes('--axe')
const out = '.tmp/hud-access'
await mkdir(out, { recursive: true })
const sizes = process.argv.filter((x) => /^\d+x\d+$/.test(x))
const browser = process.argv.includes('--webkit') ? await webkit.launch({ headless: true }) : await launch()
const faults = []
try {
  for (const size of sizes.length ? sizes : ['1280x760', '390x844', '568x320', '320x568']) {
    const [width, height] = size.split('x').map(Number),
      touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    const press = (key) => p.keyboard.press(key)
    const hit = (sel) => (touch ? p.tap(sel) : p.click(sel))
    const opening = p.waitForEvent('domcontentloaded')
    p.setDefaultTimeout(45000)
    p.on('pageerror', (e) => {
      if (!e.stack?.includes('/@vite/client')) faults.push([size, e.stack?.slice(0, 240)])
    })
    try {
      await p.addInitScript(() => {
        localStorage.setItem('kvs.settings', JSON.stringify({ motion: true, low: true, muted: true }))
        performance.setResourceTimingBufferSize(3000)
      })
      await p.goto((process.env.BASE ?? 'http://127.0.0.1:4765/') + '?seed=217', {
        waitUntil: 'domcontentloaded',
      })
      await opening
      await p.waitForFunction(() => document.body.dataset.models === '6')
      await p.evaluate(() => document.fonts.ready)
      if (audit) await p.addScriptTag({ path: '.tmp/audit/node_modules/axe-core/axe.min.js' })
      const inspect = async (label, root = 'body') => {
        await p.waitForSelector(root)
        const check = await p.evaluate(
          async ({ root, audit }) => {
            const scope = document.querySelector(root)
            const targets = [],
              small = [],
              obscured = [],
              unnamed = []
            for (const el of scope.querySelectorAll(
              'button:enabled, a[href], [role=button], summary, input:enabled,select:enabled',
            )) {
              const box = el.getBoundingClientRect()
              if (
                !box.width ||
                !box.height ||
                el.closest('[hidden],[inert], [aria-hidden=true]') ||
                getComputedStyle(el).visibility === 'hidden'
              )
                continue
              const name =
                el.getAttribute('aria-label') ||
                el.innerText?.trim() ||
                el.getAttribute('title') ||
                el.labels?.[0]?.innerText?.trim() ||
                el.getAttribute('aria-labelledby')
              const id = el.id || el.dataset.act || name?.slice(0, 27) || el.tagName
              if (!name) unnamed.push(el.outerHTML.slice(0, 150))
              const t = el.closest('label')?.getBoundingClientRect() ?? box
              const coords = [id, Math.round(t.width), Math.round(t.height)]
              if ((t.width < 36 || t.height < 36) && innerWidth < 1000) small.push(coords)
              const x = box.x + box.width / 2,
                y = box.y + box.height / 2
              if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) continue
              // Off-page rows in scrollable panels are intentionally clipped.
              // Count a control only if its centre is inside its scrollport.
              const pane = el.closest('.preferences, .lobbyScroll, .fieldScroll')
              if (pane) {
                const clip = pane.getBoundingClientRect()
                if (y < clip.top || y >= clip.bottom) continue
              }
              const over = document.elementFromPoint(x, y)
              if (!el.contains(over) && getComputedStyle(el).pointerEvents !== 'none')
                obscured.push([id, over?.id || over?.className?.toString().slice(0, 48)])
              targets.push(coords)
            }
            const issues = audit
              ? (
                  await window.axe.run(scope, {
                    runOnly: {
                      type: 'tag',
                      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
                    },
                    resultTypes: ['violations'],
                  })
                ).violations.map((v) => [
                  v.id,
                  v.impact,
                  v.nodes.map((n) => [n.target.join(' / '), n.failureSummary]),
                ])
              : []
            return { small, obscured, unnamed, targets, issues }
          },
          { root, audit },
        )
        await writeFile(out + '/' + size + '-' + label + '.json', JSON.stringify(check, null, 2))
        if (check.unnamed.length) faults.push([size, label, 'Missing name', check.unnamed])
        console.log(
          size,
          label,
          'visible',
          check.targets.length,
          'small',
          check.small.length,
          'check overlap',
          check.obscured.length,
          'issues',
          check.issues.map(([id, , nodes]) => id + '/' + nodes.length).join(', '),
        )
        if (check.issues.length) faults.push([size, label, 'Accessibility', check.issues.map(a=>a[0])])
        if (check.small.length) faults.push([size, label, 'Short hit regions', check.small])
        if (check.obscured.length) faults.push([size, label, 'Covered targets', check.obscured])
        if (check.small.length || check.obscured.length || check.issues.length)
          await p.screenshot({ path: out + '/' + size + '-' + label + '.jpg', quality: 88 })
      }
      await inspect('title')
      if (!touch) {
        await p.focus('button[data-act=settings]')
        await press('Enter')
      } else await hit('button[data-act=settings]')
      await inspect('settings', '.settings')
      if (!touch) {
        const first = await p.evaluate(() => document.activeElement.dataset.act)
        await press('Shift+Tab')
        assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'close')
        await press('Tab')
        assert.equal(await p.evaluate(() => document.activeElement.dataset.act), first)
        await p.focus('[data-setting=motion]')
        await press('Escape')
        if (await p.isVisible('.settings')) {
          faults.push([size, 'Escape on an input left Settings open'])
          await hit('.settings [data-act=close]')
        }
        await p.waitForSelector('.settings', { state: 'hidden' })
        assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'settings')
      } else await hit('.settings [data-act=close]')
      await hit('[data-go=solo]')
      await inspect('entry')
      await p.fill('#nick', 'Test')
      await hit('[data-act=enter]')
      await p.waitForSelector('#roomcode')
      await inspect('lobby')
      const setupJump = '.startNight [data-act=jumpOptions]'
      if (await p.evaluate(() => {
        const sc = document.querySelector('.lobbyScroll')
        return sc.scrollHeight > sc.clientHeight + 2
      })) {
        assert.ok(await p.isVisible(setupJump), 'Small screen needs a way to discover night settings')
        await hit(setupJump)
        await p.waitForFunction(() => {
          const pane = document.querySelector('.lobbyScroll').getBoundingClientRect()
          const choice = document.querySelector('.nightModes').getBoundingClientRect()
          return choice.y >= pane.y - 1 && choice.bottom <= pane.bottom + 1
        })
        await p.screenshot({ path: out + '/' + size + '-night.jpg', quality: 88 })
        await hit(setupJump)
        await p.waitForFunction(() => document.querySelector('.lobbyScroll').scrollTop < 2)
        await p.screenshot({ path: out + '/' + size + '-crew.jpg', quality: 88 })
      } else assert.ok(!(await p.isVisible(setupJump)))
      await hit('[data-act=quick]')
      await hit('[data-act=ready]')
      await inspect('ready')
      await hit('[data-act=start]')
      await p.waitForSelector('#fp')
      await p.waitForSelector('#pack')
      if (process.env.TRACE_BUTTONS) {
        await p.evaluate(()=>{
          window.events=[]
          for(const type of ['click','pointerdown','pointerup','game-panel','keydown','keyup'])
            document.addEventListener(type,(e)=>{
              const panel=()=>['cell','checkin','contents','pack'].map(id=>{
                const t=document.getElementById(id)
                return t?.hidden ? '-' : (t?.getAttribute('aria-expanded')||'on')
              }).join(',')
              window.events.push([type,e.key||e.detail||'',e.target?.closest?.('button')?.id,document.activeElement?.id,panel()])
            },true)
        })
      }
      await inspect('street', '#fp')
      if (!touch) {
        for (const [key, id] of [
          ['i', 'contents'],
          ['p', 'cell'],
        ]) {
          await press(key)
          await p.waitForSelector('#' + id)
          await press('Escape')
          await p.waitForSelector('#' + id, { state: 'hidden' })
          await press('Space')
          if (await p.isVisible('#' + id)) {
            faults.push([size, 'Space after Escape reopened ' + id])
            await press(key)
          }
        }
      }
      await hit('#pack')
      await inspect('pack', '#contents')
      await hit('#closePack')
      await hit('#checkin')
      if (process.env.TRACE_BUTTONS) {
        await p.waitForTimeout(340)
        console.log('Keys',JSON.stringify(await p.evaluate(()=>window.events)))
      }
      await inspect('phone', '#cell')
      await press('Escape')
      await p.waitForSelector('#cell', { state: 'hidden' })
      await hit('#objectiveHelp')
      await inspect('help', '#overlay [role=dialog]')
      await press('Escape')
      await p.waitForSelector('#overlay:empty', { state: 'attached' })
    } catch (e) {
      await p.screenshot({ path: out + '/' + size + '-failed.jpg' }).catch(() => {})
      faults.push([size, e.stack?.slice(0, 510)])
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
assert.deepEqual(faults, [])
