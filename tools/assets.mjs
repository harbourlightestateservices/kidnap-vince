import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
const input = resolve(process.argv[2] || 'private/Water Street.blend')
if (!existsSync(input)) throw Error('Supply Water Street.blend in private/ or pass its path after --')
const r = spawnSync(
  process.env.BLENDER || 'D:/Software/Blender/blender-5.3.0-windows-x64/blender.exe',
  [
    '--factory-startup',
    '--disable-autoexec',
    '--background',
    input,
    '--python-exit-code',
    '13',
    '--python',
    resolve('tools/export.py'),
  ],
  { stdio: 'inherit' },
)
process.exitCode = r.status ?? 1
