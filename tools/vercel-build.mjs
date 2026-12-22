import { randomBytes } from 'node:crypto'
import { build as compile } from 'esbuild'
import { build } from 'vite'
import { copyFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const dest = '.tmp/vercel-release'
const fromGit = process.argv.includes('--git')
if (!fromGit) {
  for (const d of ['api', 'server', 'public']) await mkdir(dest + '/' + d, { recursive: true })
  for (const file of ['package.json', 'package-lock.json', 'vercel.json', 'api/session.js']) {
    await copyFile('cloud/' + file, dest + '/' + file)
  }
}
await compile({
  entryPoints: ['server/index.ts'],
  bundle: true,
  // Only the private room executable sees the server-issued save key.
  define: {
    'process.env.KVS_REST_KEY': JSON.stringify(
      process.env.KVS_REST_KEY || randomBytes(32).toString('base64url'),
    ),
  },
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  outfile: fromGit ? 'server/rooms.cjs' : dest + '/server/rooms.cjs',
  minify: true,
  external: ['vite', 'bufferutil', 'utf-8-validate', '@colyseus/uwebsockets-transport'],
})
await build({
  define: { 'import.meta.env.VITE_ROOM_SERVICE': JSON.stringify('vercel') },
  build: { outDir: fromGit ? 'dist/vercel' : dest + '/public', emptyOutDir: true },
})
