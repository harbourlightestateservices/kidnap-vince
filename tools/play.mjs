import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
const url = 'http://localhost:4384/'
async function running() {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(1800) })
    return r.ok && (await r.text()).includes('<title>Kidnap Vince Simulator</title>')
  } catch {
    return false
  }
}
if (!(await running())) {
  if (!existsSync('dist/current/index.html') || !existsSync('node_modules/tsx'))
    throw Error('Run npm ci and npm run build first. See README.md.')
  mkdirSync('.tmp', { recursive: true })
  const log = openSync('.tmp/game-server.log', 'a')
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log, log],
    env: { ...process.env, GAME_TEST: '0', PORT: '4384' },
  })
  child.unref()
  for (let i = 0; i < 35 && !(await running()); i++) await sleep(300)
  if (!(await running()))
    throw Error('Could not start. See .tmp/game-server.log and verify that port 4384 is free.')
  writeFileSync('.tmp/game-server.pid', String(child.pid))
}
console.log('Game available at ' + url)
if (!process.argv.includes('--check'))
  spawn('explorer.exe', [url], { detached: true, windowsHide: true, stdio: 'ignore' }).unref()
