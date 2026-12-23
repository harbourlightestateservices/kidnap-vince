import {expect, it} from 'vitest'
import {readFileSync} from 'node:fs'
import {createHash, webcrypto} from 'node:crypto'
import {runInNewContext} from 'node:vm'

type Callback=(event:any)=>void
function simulate(){
 const events:Record<string,Callback>={}
 const origin='https://play.local'
 const doc='<!doctype html><title>Solo</title>🎮'
 const version={sha256:createHash('sha256').update(doc).digest('hex'),bytes:Buffer.byteLength(doc)}
 let copy=new Response('my previous game')
 let source=doc
 let type='text/html'
 let online=true
 const fetch=async(req:any)=>{
   if(!online)throw Error('offline')
   const url=typeof req==='string'?req:req.url
   if(url.endsWith('/solo-version.json'))return Response.json(version)
   return new Response(source,{headers:{'content-type':type}})
 }
 const self={addEventListener:(key:string,fn:Callback)=>events[key]=fn,location:{origin},crypto:webcrypto}
 const caches={open:async()=>({match:async()=>copy.clone(),put:async(path:string,r:Response)=>{
    if(path!=='/solo-offline.html')throw Error('wrong cache key')
    copy=r
 }})}
 runInNewContext(readFileSync('public/night-worker.js','utf8'),{self,fetch,caches,URL,Response,crypto:webcrypto,Uint8Array,Blob,TextEncoder,Headers,AbortController,console,setTimeout,clearTimeout})
 return {doc,version,change:(text:string,mime='text/html')=>{source=text;type=mime},copy:()=>copy.clone(),offline:()=>{online=false},
   save:async()=>{
     let promise:Promise<any>=Promise.resolve(),ok=false
     events.message({data:'keep-solo',waitUntil:(p:Promise<any>)=>promise=p,ports:[{postMessage:(b:boolean)=>ok=b}]})
     await promise
     return ok
   },
   nav:(route:string,mode='navigate')=>{
    let out:Promise<Response>|undefined
    events.fetch({request:{method:'GET',mode,url:new URL(route,origin).href},respondWith:(p:Promise<Response>)=>out=p})
    return out
   }}
}
it('never overwrites a complete offline game with a captive portal, partial or invalid payload',async()=>{
 const app=simulate()
 for(const text of ['missing','<!doctype html><title>Sign in</title>',app.doc.slice(0,-4),app.doc.replace('Solo','XXXX')]){
  app.change(text)
  expect(await app.save()).toBe(false)
  expect(await app.copy().text()).toBe('my previous game')
 }
 app.change(app.doc,'application/json')
 expect(await app.save()).toBe(false)
})
it('saves the verified game and exposes its version while letting other requests through', async()=>{
 const app=simulate()
 expect(await app.save()).toBe(true)
 expect(app.copy().headers.get('X-Solo-Revision')).toBe(app.version.sha256)
 app.offline()
 expect(await app.save()).toBe(false)
 expect(await (await app.nav('/'))!.text()).toBe(app.doc)
 expect(await (await app.nav('/solo-offline.html'))!.text()).toBe(app.doc)
 expect(app.nav('/api/session')).toBeUndefined()
 expect(app.nav('https://other.local/')).toBeUndefined()
 expect(app.nav('/index.html','cors')).toBeUndefined()
})
