import * as T from 'three'
import { StreetLights } from '../src/ambience-lights'
import { describe, expect, it } from 'vitest'
import { finishPrograms } from '../src/program-cache'

describe('lobby shader work',()=>{
  it('hands the countdown back after the last idle batch or on a cancelled load',()=>{
    const work:Array<()=>void>=[]
    let ready=0
    const p={getUniforms(){},getAttributes(){}}
    const onReady=()=>{ready++}
    const current=[p]
    const start=()=>finishPrograms(new Set<typeof p>(),()=>current,cb=>work.push(cb),undefined,onReady)
    start()
    expect(ready).toBe(0)
    work.shift()!()
    expect(ready).toBe(1)
    start()
    current.pop()
    work.shift()!()
    expect(ready).toBe(2)
    start()
    expect(ready).toBe(3)
  })
  it('supplies per-bulb colours before compiling the unlit scene', () => {
    const scene=new T.Scene()
    new StreetLights(scene)
    const layer=scene.children.find(a=>a instanceof T.InstancedMesh && a.geometry.hasAttribute('glow')) as T.InstancedMesh
    expect(layer).toBeDefined()
    expect(layer.instanceColor?.count).toEqual(layer.instanceMatrix.count)
    expect(layer.instanceColor?.usage).toBe(T.DynamicDrawUsage)
  })
  it('limits each idle slice, skips old programs and abandons work when the renderer is lost',()=>{
    let stamp=0,active=true
    const visits:number[]=[]
    const programs=Array.from({length:6},(_,i)=>({
      getUniforms() { stamp+=4;visits.push(i) }, getAttributes() {},
    }))
    const work:Array<()=>void>=[]
    const live=programs.slice()
    const prior=new Set(programs.slice(0,2))
    finishPrograms(prior,()=>active?live:[],cb=>work.push(cb),()=>stamp)
    expect(visits).toEqual([])
    work.shift()!()
    expect(visits).toEqual([2])
    live.splice(3,1)
    work.shift()!()
    expect(visits).toEqual([2,4])
    active=false
    work.shift()!()
    expect(work).toHaveLength(0)
    expect(visits).toEqual([2,4])
  })
})
