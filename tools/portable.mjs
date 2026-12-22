import { build } from 'esbuild'
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

// The offline edition is one document. It runs the same LocalRoom as
// Play Solo on the web. Include only approved public runtime assets.
export async function makePortable() {
  const bundle = await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    minify: true,
    write: false,
    outfile: 'solo.js',
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    define: { 'import.meta.env.DEV': 'false', 'import.meta.env.VITE_ROOM_SERVICE': 'undefined' },
    loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
    legalComments: 'inline',
  })
  const js = bundle.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script')
  const css = bundle.outputFiles.find((f) => f.path.endsWith('.css')).text
  const pack = {}
  for (const dir of ['cast', 'world', 'voices']) {
    const entries = await readdir('public/' + dir)
    for (const name of entries.sort()) {
      if (!/\.(glb|mp3)$/.test(name)) continue
      const src = '/' + dir + '/' + name
      const mime = name.endsWith('.glb') ? 'model/gltf-binary' : 'audio/mpeg'
      pack[src] = 'data:' + mime + ';base64,' + (await readFile('public' + src)).toString('base64')
    }
  }
  if (!pack['/cast/Brandon.glb'] || !pack['/world/panel-van.glb']) throw Error('Public models are missing')
  const credits = (
    await Promise.all(['Barlow', 'Nunito'].map((n) => readFile('public/' + n + '-OFL.txt', 'utf8')))
  ).join('\n')
  const shell = await readFile('index.html', 'utf8')
  const result = shell
    .replace(/<link [^>]+(manifest|icon)[^>]*>/g, '')
    .replace('</head>', () => '<style>' + css + '</style></head>')
    .replace(
      '<script type="module" src="/src/main.ts"></script>',
      () =>
        '<script>window.__nightPack=' +
        JSON.stringify(pack) +
        '</script>\n<script>' +
        js +
        '</script>\n<!-- Font licences\n' +
        credits.replaceAll('--', '- -') +
        '-->',
    )
  if (result.includes('/src/main.ts') || result.includes('KVS_REST_KEY')) throw Error('Bad offline build')
  return result
}
export async function writePortable(dir) {
  await mkdir(dir, { recursive: true })
  const doc = await makePortable()
  await writeFile(path.join(dir, 'solo-offline.html'), doc)
  console.log('Solo download ' + (Buffer.byteLength(doc) / 1048576).toFixed(2) + ' MiB')
}
