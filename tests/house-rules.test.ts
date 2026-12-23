import {it,expect} from 'vitest'
import {Game} from '../server/game'
import {bookmark,readable,prepareResume} from '../server/bookmark'
import {susRate} from '../shared/buzz'
import {setup} from './city-helper'

const custom={clock:4, wallet:25, checkIns:2} as const
function ready(){
  const game=new Game(99)
  game.join('host','One')
  game.join('pal','Two')
  game.input('pal',{type:'ready'})
  return game
}
function change(game:Game,rules:unknown=custom,key='host'){
  game.input(key,{type:'option',value:{rules}})
}
function start(game:Game){
  if(!game.s.quick) game.input('host',{type:'option',value:'quick'})
  for (const key of ['host','pal']) if(!game.seat(key)?.ready)game.input(key,{type:'ready'})
  game.input('host',{type:'start'})
  expect(game.s.phase).toBe('WORLD')
}
it('accepts a complete set of permitted values only from the host in an unsaved lobby',()=>{
  const game=ready()
  change(game,custom,'pal')
  for(const value of [false,'cash',null,[],{}, {wallet:25},{...custom,clock:0},{...custom,clock:'4'},{...custom,wallet:70000},{...custom,checkIns:5},{...custom,night:3}]) change(game,value)
  expect(game.s.rules).toBeUndefined()
  expect(game.s.players[1].ready).toBe(true)
  expect(game.s.players[1].cash).toBe(45)
  change(game)
  expect(game.s.rules).toEqual(custom)
  expect(game.s.players[1].ready).toBe(false)
  game.input('pal',{type:'ready'})
  change(game)
  expect(game.s.players[1].ready).toBe(true)
  start(game)
  change(game,{...custom,clock:2})
  expect(game.s.rules).toEqual(custom)
  expect(game.s.players.every(p=>p.cash===25)).toBe(true)
  expect(susRate(game.s)).toBeCloseTo(.25)
  game.reset()
  expect(game.s.rules).toEqual(custom)
  start(game)
  expect(game.s.players.every(p=>p.cash===25)).toBe(true)
})
it('keeps the familiar default pressure and wallets, and varies quiet time without shortening a ringing call',()=>{
  const go=(rules?:typeof custom|{clock:2,wallet:70,checkIns:0})=>{
    const g=ready()
    if(rules)change(g,rules)
    start(g)
    g.advance(40)
    return {cycle:g.s.world!.people[0].phone!.cycle, cash:g.s.players[0].cash, rate:susRate(g.s)}
  }
  const basic=go(), rush=go(custom), relax=go({clock:2,wallet:70,checkIns:0})
  expect(basic.cash).toBe(45)
  expect(basic.rate).toBeCloseTo(1/3)
  expect(relax.cash).toBe(70)
  expect(relax.rate).toBeCloseTo(.5)
  expect(relax.cycle).toBeGreaterThan(basic.cycle)
  expect(rush.cycle).toBeLessThan(basic.cycle)
})
it('persists custom games without changing money on resume, rejects damaged rules and accepts old saves',()=>{
  const {game,s}=setup(3,1)
  const legacy=bookmark(game)!
  expect(readable(legacy)).toBe(true)
  s.rules=custom
  s.players[0].cash=7
  const save=bookmark(game)!
  const next=new Game(100)
  expect(prepareResume(next,save)).toBe(true)
  next.join('host','One')
  change(next,{...custom,wallet:70})
  expect(next.s.rules).toEqual(custom)
  next.input('host',{type:'ready'})
  next.input('host',{type:'start'})
  expect(next.s.players[0].cash).toBe(7)
  expect(next.s.rules).toEqual(custom)
  Object.assign(save.state.rules!,{clock:NaN})
  expect(readable(save)).toBe(false)
})
