import {expect,it} from 'vitest'
import {Bindings} from '../src/bindings'

it('swaps occupied keys, then round trips through local preferences',()=>{
  const k = new Bindings()
  expect(k.rebind('KeyE','KeyQ')).toBe(true)
  expect(k.action('KeyQ')).toBe('KeyE')
  expect(k.action('KeyE')).toBe('KeyQ')
  expect(k.prompt('Hold Q to track · get close and hold E')).toEqual('Hold E to track · get close and hold Q')
  expect(k.rebind('KeyQ','KeyL')).toBe(true)
  const other=new Bindings(k.save())
  expect(other.action('KeyE')).toBe('')
  expect(other.action('KeyL')).toBe('KeyQ')
  expect(other.prompt('E   Open closet')).toBe('Q   Open closet')
  expect(other.prompt('Q · Aim')).toBe('L · Aim')
  other.reset()
  expect(other.action('KeyL')).toBe('KeyL')
  expect(other.action('KeyE')).toBe('KeyE')
  expect(other.prompt('Q · Aim')).toBe('Q · Aim')
})

it('supports one-hand movement and leaves native navigation available',()=>{
  const k = new Bindings()
  k.rebind('KeyW','KeyI')
  k.rebind('KeyA','KeyJ')
  k.rebind('KeyS','KeyK')
  k.rebind('KeyD','KeyL')
  k.rebind('Space','KeyB')
  expect(k.prompt('WASD or hold E')).toBe('IJKL or hold E')
  expect(k.prompt('Press Space to jump')).toBe('Press B to jump')
  expect(k.prompt('A missed call')).toBe('A missed call')
  for (const code of ['Tab','Escape','Enter','Digit1','F12','MetaLeft','AltRight','ControlLeft','Backspace']) {
    expect(k.rebind('KeyQ',code)).toBe(false)
    expect(k.action(code)).toBe(code)
  }
  expect(k.action('ArrowUp')).toBe('ArrowUp')
})
it('handles both shifts and leaves text intact when a letter is part of a word',()=>{
  const k=new Bindings()
  k.rebind('ShiftLeft','KeyP')
  k.rebind('Space','KeyX')
  expect(k.action('ShiftRight')).toBe('KeyP')
  expect(k.prompt('Press shift to sprint · hit space')).toBe('Press P to sprint · hit X')
  expect(k.prompt('Spaceships · third shift · parking space')).toBe('Spaceships · third shift · parking space')
})
it('recovers from duplicate keys and unreadable storage',()=>{
  for(const text of ['{','null','[]','{"KeyW":"KeyD"}','{"xyz":"Bad"}']){
    const k=new Bindings(text)
    expect(k.action('KeyW')).toBe('KeyW')
    expect(k.action('KeyD')).toBe('KeyD')
  }
})

it('keeps every flick available when an ordinary action uses a trick key',()=>{
 const k=new Bindings()
 k.rebind('KeyE','KeyL')
 k.rebind('KeyJ','KeyU')
 // L and U have no ordinary action, but the activity bindings remain one-to-one.
 expect(k.action('KeyE')).toBe('')
 expect(k.action('KeyL',true)).toBe('KeyE')
 expect(k.action('KeyU',true)).toBe('KeyJ')
 const events=Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ',c=>'Key'+c)
 const used=events.map(code=>k.action(code,true))
 expect(new Set(used).size).toBe(26)
 expect(used).toContain('KeyU')
 expect(used).toContain('KeyL')
 for(const code of ['KeyL','KeyU']){
   const physical=k.label(code)
   expect(k.action('Key'+physical,true)).toBe(code)
 }
 const saved=new Bindings(k.save())
 expect(events.map(code=>saved.action(code,true))).toEqual(used)
})
