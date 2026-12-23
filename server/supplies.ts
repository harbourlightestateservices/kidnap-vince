import { active, names } from '../shared/data.ts'
import { dist } from '../shared/sim.ts'
import { kits, outfitStats, conceal, supplyRelief, reliefWindow } from '../shared/loadout.ts'
import type { Street } from './street.ts'

export function unpack(t: Street, i: number, slot: string) {
  const { w, s, now, party } = t,
    me = s.players[i],
    p = w.people[i]
  if (!active(me) || w.zone === 3 || ['places', 'prizes', 'morning'].includes(w.step)) return
  const kit = slot === 'kit'
  if (kit ? me.kitUsed : me.outfitUsed) return
  const code = kit ? (s.kit ?? 0) : s.outfit
  const label = kit ? kits[code].name : outfitStats[code].ability
  const nearby = w.people.filter((q, j) => active(s.players[j]) && dist(q, p) <= 5)
  const cannot = (msg: string) => party.feed(i, msg)
  if ((kit && code === 0) || (!kit && code === 1)) {
    if (!s.sus) return cannot('Group Sus already clear')
    const source = kit ? 'kit' : 'outfit'
    const { amount, seconds } = supplyRelief(s, source, now)
    if (!seconds) (w.reliefReady ??= {})[source] = now + reliefWindow
    t.game.log(names[i] + ' · ' + label, -amount)
  } else if ((kit && code === 3) || (!kit && code === 8)) {
    if (p.buzz?.heroUntil || w.incident?.carrying || w.raid?.body)
      return cannot('Wait for maximum visibility to clear')
    if (!conceal(s, i, 2)) return cannot('Already at minimum visibility')
  } else if ((kit && code === 1) || (!kit && [2, 5, 7].includes(code))) {
    if (kit) {
      party.effect(i, 28, 4000)
      nearby.forEach((q) => party.mask(q, 4))
    } else if (!w.raid) return cannot('Save this for a SWAT search')
    else if (code === 2) {
      if ((p.hiddenUntil ?? 0) >= now + 6000) return cannot('Already in cover · power saved')
      party.mask(p, 6)
    } else if (code === 7) {
      nearby.forEach((q) => party.mask(q, 3))
      if (p.seat < 0 && w.raid.pursuit?.kind !== 'sea') party.effect(i, 27, 8000)
    } else {
      const exposure = w.raid.exposure
      const atRisk = w.people
        .map((q, j) => (nearby.includes(q) && exposure[j] > 0 ? j : -1))
        .filter((j) => j >= 0)
      if (!atRisk.length) return cannot('No detection nearby to clear')
      for (const j of atRisk) exposure[j] = Math.max(0, exposure[j] - 28)
    }
  } else if (kit || code === 0 || code === 3) {
    const seconds = !kit && code === 3 ? 10 : 6
    const boosted = !kit && code === 0 ? nearby : [p]
    if (boosted.every((q) => (q.boostUntil ?? 0) >= now + seconds * 1000))
      return cannot('Already faster · power saved')
    boosted.forEach((q) => party.bonus(q, seconds))
  } else if (code === 4) {
    p.stumble = p.wobbleUntil = 0
    party.bonus(p, 4)
  } else if (code === 6) {
    party.bonus(p, 5)
    party.mask(p, 2)
  } else if (code === 9) {
    w.people.forEach((q, j) => {
      if (!nearby.includes(q)) return
      if (s.players[j].status === 'Brain Freeze') s.players[j].status = ''
      if (q.buzz) delete q.buzz.frozen
    })
    p.focusUntil = Math.max(p.focusUntil ?? 0, now + 45000)
    party.bonus(p, 5)
  }
  if (kit) me.kitUsed = true
  else me.outfitUsed = true
  party.feed(i, label + ' used')
}
