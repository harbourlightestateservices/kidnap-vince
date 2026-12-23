import {it,expect} from 'vitest'
import {Game} from '../server/game'
import {names,rides} from '../shared/data'
import {rideOption} from '../shared/fleet'
import {setup} from './city-helper'

function street(ride:number, opening:boolean){
  const g=opening?new Game(111):setup(11,2).game
  if(opening){
    for(const k of names.slice(0,2))g.join(k,k)
    g.s.ride=ride
    g.now=1000
    g.open()
  }
  const t=g.street!,p=t.w.people[0]
  const hit=(use:string)=>g.input(names[0],{type:'control',epoch:g.s.epoch,value:{seq:t.pads[0].seq+1,yaw:p.yaw,go:0,steer:0,pitch:0,use}})
  return {g,t,p,hit}
}
for(const [r,name] of rides.entries())it('accepts the first valid reboard on '+name+' after one frame',()=>{
 const {g,t,p,hit}=street(r,true)
 hit('exit')
 expect(p.seat).toBe(-1)
 g.advance(g.now+40)
 expect(rideOption(t.w,0)?.id).toBe('board0')
 hit('board0')
 expect(p.seat).toBe(0)
 hit('exit')
 expect(p.seat).toBe(0)
})
it('continues to reject a stale seat, an unrelated action lock and a stumble',()=>{
 const {g,t,p,hit}=street(0,false)
 hit('exit')
 g.advance(g.now+40)
 expect(rideOption(t.w,0)?.id).toBe('board0')
 hit('board1')
 expect(p.seat).toBe(-1)
 p.stumble=g.now+1000
 hit('board0')
 expect(p.seat).toBe(-1)
 p.stumble=0
 p.stamp=g.now+3000
 hit('board0')
 expect(p.seat).toBe(-1)
})