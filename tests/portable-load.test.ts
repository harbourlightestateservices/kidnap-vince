import {afterEach,expect,it,vi} from 'vitest'
import {gzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import type {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {prepareCastFile} from '../shared/cast-packing.mjs'

afterEach(()=>{vi.unstubAllGlobals();vi.resetModules()})
it.each(['no-stream','no-decoder','no-body','native'])('restores the standalone cast with %s',async mode=>{
  const file=readFileSync('public/cast/Brandon.glb')
  const packed=Uint8Array.from(gzipSync(prepareCastFile(file)))
  const fetch=vi.fn(async(_url:string)=>mode==='no-body'?{ok:true,body:null,arrayBuffer:async()=>packed.buffer}:new Response(packed))
  const parseAsync=vi.fn((bytes:ArrayBuffer)=>Promise.resolve({same:file.equals(new Uint8Array(bytes))}))
  vi.stubGlobal('window',{__nightPack:{'/cast/Brandon.crew':'data:application/octet-stream,local'},setTimeout})
  vi.stubGlobal('fetch',fetch)
  if(mode==='no-stream')vi.stubGlobal('TransformStream',undefined)
  if(mode==='no-decoder')vi.stubGlobal('DecompressionStream',undefined)
  const {loadCrewModel}=await import('../src/crew-load')
  expect(await loadCrewModel({parseAsync} as unknown as GLTFLoader,'Brandon')).toEqual({same:true})
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0]?.[0]).toBe('data:application/octet-stream,local')
})
