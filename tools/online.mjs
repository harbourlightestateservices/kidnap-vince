import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const home = '.tmp/online/'
const port = '4385'
const local = 'http://127.0.0.1:' + port
const bin = resolve(home + 'cloudflared.exe')
const read = (name) => {
  try {
    return readFileSync(home + name, 'utf8').trim()
  } catch {
    return ''
  }
}
const write = (name, value) => writeFileSync(home + name, String(value))
const clear = (name) => rmSync(home + name, { force: true })
const current = () => {
  const id = Number(read('owner.pid'))
  if (!Number.isInteger(id) || id < 1) return false
  try {
    process.kill(id, 0)
    return true
  } catch {
    return false
  }
}
async function healthy(base) {
  try {
    const r = await fetch(base + '/health', { signal: AbortSignal.timeout(3500), cache: 'no-store' })
    if (!r.ok) return false
    const h = await r.json()
    return h.game === 'stag-day' && h.online === true && h.version === 3
  } catch {
    return false
  }
}
mkdirSync(home, { recursive: true })
async function serve() {
  let app, proxy
  if (current()) return
  clear('owner.pid')
  writeFileSync(home + 'owner.pid', String(process.pid), { flag: 'wx' })
  try {
    clear('stop')
    clear('url.txt')
    app = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
      stdio: 'inherit',
      windowsHide: true,
      env: { ...process.env, GAME_ONLINE: '1', GAME_TEST: '0', HOST: '127.0.0.1', PORT: port },
    })
    for (let i = 0; i < 60 && app.exitCode === null && !(await healthy(local)); i++) await sleep(250)
    if (app.exitCode !== null || !(await healthy(local))) throw Error('Cannot start game on port ' + port)
    proxy = spawn(bin, ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', local], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let found = false
    function log(data) {
      process.stdout.write(data)
      const url = data.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0]
      if (url && !found) {
        write('url.txt', url)
        found = true
      }
    }
    proxy.stderr.on('data', log)
    proxy.stdout.on('data', log)
    while (app.exitCode === null && proxy.exitCode === null && !existsSync(home + 'stop')) await sleep(350)
  } finally {
    if (proxy?.exitCode === null) proxy.kill()
    if (app?.exitCode === null) app.kill()
    clear('url.txt')
    clear('stop')
    clear('owner.pid')
  }
}
async function launch() {
  if (!existsSync(bin) || !existsSync('dist/online/index.html') || !existsSync('node_modules/tsx'))
    throw Error('See README.md for online setup.')
  if (!current()) {
    clear('url.txt')
    const fd = openSync(home + 'host.log', 'a')
    const proc = spawn(process.execPath, ['tools/online.mjs', '--serve'], {
      detached: true,
      windowsHide: true,
      stdio: ['ignore', fd, fd],
    })
    proc.unref()
    await sleep(600)
  }
  console.log('Connecting to the online game...')
  const timeout = Date.now() + 65000
  do {
    const url = read('url.txt')
    if (current() && /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url) && (await healthy(url))) {
      console.log('Share this game link  ' + url + '/')
      if (!process.argv.includes('--check'))
        spawn('explorer.exe', [url + '/'], { detached: true, windowsHide: true, stdio: 'ignore' }).unref()
      return
    }
    await sleep(1000)
  } while (current() && Date.now() < timeout)
  throw Error(
    'No verified public link yet. See .tmp/online/host.log. Use Stop Online.cmd to turn hosting off.',
  )
}
if (process.argv.includes('--serve')) await serve()
else if (process.argv.includes('--stop')) {
  if (current()) {
    write('stop', 'stop')
    for (let i = 0; i < 25 && current(); i++) await sleep(200)
    if (current()) throw Error('Still shutting down. See .tmp/online/host.log.')
  }
  console.log('Online hosting is off.')
} else await launch()
