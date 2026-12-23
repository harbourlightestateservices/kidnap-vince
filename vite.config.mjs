import { castPacking } from './tools/cast-packing.mjs'
import { defineConfig } from 'vite'
import { makePortable, writePortable, describePortable } from './tools/portable.mjs'

export default defineConfig({
  plugins: [
    castPacking(),
    {
      name: 'kidnap-vince-solo',
      apply: 'build',
      async writeBundle(output) {
        if (output.dir) await writePortable(output.dir)
      },
    },
    {
      name: 'preview-solo',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/solo-version.json',async(req,res,next)=>{
          if(req.method!=='GET')return next()
          try {
            res.setHeader('Content-Type','application/json')
            res.setHeader('Cache-Control','no-store')
            res.end(JSON.stringify(describePortable(await makePortable())))
          }catch(err){next(err)}
        })
        server.middlewares.use('/solo-offline.html', async (req, res, next) => {
          if (req.method !== 'GET') return next()
          try {
            const doc = await makePortable()
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.setHeader('Cache-Control', 'no-store')
            res.end(doc)
          } catch (err) {
            next(err)
          }
        })
      },
    },
  ],
})
