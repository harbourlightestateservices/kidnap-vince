import { propsById,describe } from './propRules.ts'
import { props } from './data.ts'
import { beerRelief, impaired, intox } from './buzz.ts'
import type { Driver } from './sim.ts'
export const itemEffects = propsById.map(prop=>prop.name)
export const family = (id:number)=>propsById[id]?.kind
export function effectText(id:number,doses=0) {
  const prop=propsById[id]
  if(!prop)return props[id]??'Unknown item'
  switch(prop.kind){
    case 'beer': return '−'+beerRelief+' Sus · slows clock · 7 = blackout'
    case 'shroom':return doses===2?'Hero Trip · reset Sus · max visibility 30s':'Gamble · 3 for Hero Trip · 6 waters'
    case 'water':return '½ beer or ⅙ mushroom · thaw'
    case 'pill':return 'Clear all intoxication'
    default:return describe(prop)
  }
}
export function speedFactor(p: Driver, now: number, sprint = false) {
  if (impaired(p, now) && !p.buzz?.blackout) return 0
  return (
    (sprint && !p.stance && !p.ring && !p.buzz?.blackout ? 1.5 : 1) *
    (1 - intox(p) * 0.32) *
    (p.stance === 'prone' ? 0.28 : p.stance === 'crouch' ? 0.57 : 1) *
    ((p.boostUntil || 0) > now ? 1.38 : 1) *
    (1 + 0.047 * Math.min(6, p.escapes || 0))
  )
}

export function activityGear(w: import('./sim.ts').World, p: Driver) {
  if (p.seat >= 0 || p.kart >= 0 || p.arrestedAt || p.carry !== w.stop) return -1
  if (w.step === 'return' && w.stop % 2) return p.carry
  if (w.step !== 'activity' || !p.inside || (w.stop === 8 && p.finish)) return -1
  return p.carry
}
