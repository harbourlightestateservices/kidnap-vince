import { readdir, readFile, writeFile, stat, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { prepareCastFile } from '../shared/cast-packing.mjs'

const compress = promisify(gzip)
const files = new Map()
export async function compactCast(name) {
  const file = path.join('public/cast', name + '.glb')
  const {mtimeMs} = await stat(file)
  const cached = files.get(file)
  if (cached?.mtimeMs === mtimeMs) return cached.bytes
  const bytes = readFile(file).then(async source => {
    const data = await compress(prepareCastFile(source))
    // RFC 1952 OS = unknown. The binary model is platform independent.
    // A change in build host alone should never invalidate offline copies.
    data[9] = 255
    return data
  })
  files.set(file,{mtimeMs,bytes})
  return bytes
}

// The normal GLBs stay available for 3D tools and as a runtime fallback.
export function castPacking() {
  return {
    name: 'compact-crew',
    async writeBundle(output) {
      if (!output.dir) return
      const dir = path.join(output.dir, 'cast')
      await mkdir(dir, { recursive: true })
      for (const name of await readdir('public/cast')) {
        if (!name.endsWith('.glb')) continue
        const model = name.slice(0, -4)
        await writeFile(path.join(dir,model+'.crew'),await compactCast(model))
      }
    },
    configureServer(server) {
      server.middlewares.use('/cast', async (req, res, next) => {
        const match = /^\/([A-Za-z]+)\.crew$/.exec(req.url || '')
        if (req.method !== 'GET' || !match) return next()
        try {
          const data = await compactCast(match[1])
          res.setHeader('Content-Type', 'application/octet-stream')
          res.setHeader('Content-Length', data.length)
          res.end(data)
        } catch (error) {
          next(error)
        }
      })
    }
  }
}
