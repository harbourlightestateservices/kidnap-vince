// Each prop has its own numbers. The HUD, store labels, effects and
// authoritative simulation share them. Durations are gameplay seconds.
type Common = { name: string; sus: number }
type Rule =
  | (Common & { kind: 'boost'; speed: number; clear?: boolean; tip?: number })
  | (Common & { kind: 'decoy'; hide: number; reach: number; duration: number })
  | (Common & { kind: 'hide'; hide: number; conceal: number; calm?: number; focus?: number })
  | (Common & {
      kind: 'party'
      speed: number
      range?: number
      clear?: boolean
      dance?: boolean
      tip?: number
      calm?: number
    })
  | (Common & { kind: 'scout'; scan: number; hide?: number; speed?: number })
  | (Common & { kind: 'fog'; range: number; hide: number; relief: number })
  | (Common & { kind: 'push'; power: number; range: number; speed: number })
  | (Common & { kind: 'beer' | 'shroom' | 'water' | 'pill' })
export const propsById: readonly Rule[] = [
  { kind: 'boost', name: 'Sprint', sus: -1, speed: 16 },
  { kind: 'decoy', name: 'Squeak decoy', sus: -5, hide: 6, reach: 16, duration: 7 },
  { kind: 'hide', name: 'Disguise', sus: -4, hide: 13, conceal: 1 },
  { kind: 'party', name: 'Crew float', sus: 0, speed: 11, range: 10, clear: true },
  { kind: 'fog', name: 'Confetti cover', sus: 1, range: 10, hide: 5, relief: 38 },
  { kind: 'party', name: 'Rally horn', sus: 3, speed: 15 },
  { kind: 'party', name: 'Rally tune', sus: 0, speed: 8, calm: 10, range: 9 },
  { kind: 'fog', name: 'Bubble cover', sus: -2, range: 5, hide: 8, relief: 15 },
  { kind: 'party', name: 'Disco dash', sus: 4, speed: 17, dance: true, range: 12 },
  { kind: 'party', name: 'Singalong', sus: 2, speed: 10, dance: true, tip: 2, range: 8 },
  { kind: 'push', name: 'Noodle reach', sus: 1, range: 4.2, power: 1.9, speed: 8 },
  { kind: 'scout', name: 'Point the way', sus: -4, scan: 12, speed: 10 },
  { kind: 'boost', name: 'Victory lap', sus: 2, speed: 12, tip: 6 },
  { kind: 'decoy', name: 'Noise decoy', sus: -8, hide: 5, reach: 13, duration: 5 },
  { kind: 'decoy', name: 'Duck decoy', sus: -6, hide: 8, reach: 12, duration: 6 },
  { kind: 'party', name: 'Team rally', sus: 5, speed: 19, clear: true },
  { kind: 'scout', name: 'Scout', sus: -8, scan: 20 },
  { kind: 'scout', name: 'Recon', sus: -3, scan: 27, hide: 6 },
  { kind: 'hide', name: 'Bag of tricks', sus: -8, hide: 7, conceal: 1 },
  { kind: 'hide', name: 'Gift disguise', sus: -2, hide: 7, conceal: 1, calm: 25 },
  { kind: 'hide', name: 'New identity', sus: 0, hide: 17, conceal: 1 },
  { kind: 'party', name: 'Crew photo', sus: -1, speed: 5, range: 6, calm: 22 },
  { kind: 'fog', name: 'Banner cover', sus: 0, range: 14, hide: 4, relief: 24 },
  { kind: 'decoy', name: 'Toy decoy', sus: -3, hide: 10, reach: 18, duration: 9 },
  { kind: 'push', name: 'Bounce back', sus: 2, range: 3.3, power: 3.2, speed: 6 },
  { kind: 'party', name: 'Share a slice', sus: -3, speed: 7, range: 7, clear: true },
  { kind: 'party', name: 'Air solo', sus: 3, speed: 11, range: 9, dance: true, tip: 3 },
  { kind: 'decoy', name: 'Double Vince', sus: -4, hide: 12, reach: 10, duration: 8 },
  { kind: 'fog', name: 'Smoke screen', sus: 0, range: 8, hide: 7, relief: 30 },
  { kind: 'hide', name: 'Blend in', sus: -2, hide: 5, conceal: 2 },
  { kind: 'beer', name: 'Beer', sus: 0 },
  { kind: 'shroom', name: 'Mushroom gamble', sus: 0 },
  { kind: 'water', name: 'Clear head', sus: 0 },
  { kind: 'hide', name: 'Fresh breath', sus: -2, hide: 5, conceal: 1, focus: 45 },
  { kind: 'boost', name: 'Second wind', sus: 0, speed: 19, clear: true },
  { kind: 'pill', name: 'Fully sober', sus: 0 },
]

export const effectMs = (id: number) => {
  const q = propsById[id]
  return q?.kind === 'decoy'
    ? q.duration * 1000
    : q?.kind === 'fog'
      ? q.hide * 1000
      : q?.kind === 'push'
        ? 920
        : 1800
}
export const lureRange = (id: number) => {
  const q = propsById[id]
  return q?.kind === 'decoy' ? q.reach : 0
}

export function describe(prop: Rule) {
  const cost = prop.sus ? (prop.sus > 0 ? ' +' : ' −') + Math.abs(prop.sus) + ' Sus' : ''
  const text = (words: (string | undefined | false)[]) => [...words, cost.trim()].filter(Boolean).join(' · ')
  switch (prop.kind) {
    case 'fog':
      return text([prop.range + ' m cover ' + prop.hide + 's', '−' + prop.relief + ' detection'])
    case 'hide':
      return text([
        prop.hide + 's cover',
        '−' + prop.conceal + ' visibility',
        prop.calm ? 'Check-in +' + prop.calm + 's' : undefined,
        prop.focus ? prop.focus + 's easier texts' : undefined,
      ])
    case 'decoy':
      return prop.hide + 's cover · Clear detection or −' + Math.abs(prop.sus) + ' Sus'
    case 'party':
      return text([
        prop.range ? 'Within ' + prop.range + ' m' : 'Crew',
        prop.speed + 's pace',
        prop.clear ? 'Thaw' : undefined,
        prop.tip ? '+$' + prop.tip : undefined,
        prop.calm ? 'Check-in +' + prop.calm + 's' : undefined,
      ])
    case 'push':
      return text(['Shove at ' + prop.range + ' m', prop.speed + 's pace'])
    case 'scout':
      return text([
        'Spot calls and patrol paths ' + prop.scan + 's',
        prop.speed ? prop.speed + 's pace' : prop.hide ? prop.hide + 's cover' : undefined,
      ])
    case 'boost':
      return text([
        prop.speed + 's pace',
        prop.clear ? 'Thaw' : undefined,
        prop.tip ? '+$' + prop.tip : undefined,
      ])
  }
  return ''
}
