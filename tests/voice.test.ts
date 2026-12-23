import {it,describe,expect} from 'vitest'
import {voiceLevel, voiceAvailable, incomingSignal} from '../src/voice'
import {Game} from '../server/game'

function seats() {
  const game = new Game(82)
  game.join('h','Skip')
  game.join('p','Mac')
  return game
}
describe('private crew voice',()=>{
  it('does not allow solo, public, spectating or unoccupied seats',()=>{
    const game=seats(),s=game.s
    expect(voiceAvailable(s,'Brandon')).toBe(true)
    expect(voiceAvailable(s,'Vince')).toBe(false)
    expect(voiceAvailable(s,'')).toBe(false)
    s.solo=true
    expect(voiceAvailable(s,'Brandon')).toBe(false)
    s.solo=false
    s.listed=true
    expect(voiceAvailable(s,'Brandon')).toBe(false)
  })
  it('uses a clear near field, a smooth falloff, and silence in separate rooms',()=>{
    expect(voiceLevel(0)).toBe(1)
    expect(voiceLevel(6)).toBe(1)
    expect(voiceLevel(15)).toBeGreaterThan(voiceLevel(30))
    expect(voiceLevel(30)).toBeGreaterThan(0)
    expect(voiceLevel(42)).toBe(0)
    expect(voiceLevel(1,true)).toBe(0)
    expect(voiceLevel(NaN)).toBe(0)
  })
  it('rejects stale negotiations and unrecognized signal payloads',()=>{
    expect(incomingSignal({op:'hello',id:'a33'},'b1')).toBe(true)
    expect(incomingSignal({op:'offer',id:'a33',for:'prev',sdp:'v=0'},'b1')).toBe(false)
    expect(incomingSignal({op:'offer',id:'a33',for:'b1',sdp:'v=0'},'b1')).toBe(true)
    expect(incomingSignal({op:'offer',id:'a33',for:'b1',sdp:1},'b1')).toBe(false)
    expect(incomingSignal({op:'offer',id:'a33',for:'b1',sdp:'s'.repeat(13000)},'b1')).toBe(false)
    expect(incomingSignal({op:'file',id:'a33',for:'b1',data:1},'b1')).toBe(false)
    expect(incomingSignal(null,'b1')).toBe(false)
  })
})
