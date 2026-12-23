import { names, type RoomState } from './data.ts'
import { pets } from './homes.ts'
import { lineFor } from './journal.ts'
import { wifeOf } from './phone.ts'

export const poses = ['Classic', 'Wave', 'Cheer'] as const
// Reserve a beat to see the finished photograph. Crossing the vote-to-skip
// boundary saves the same poses in the recap even if the shutter was skipped.
export const photoAt = (s: RoomState) => s.end - 1600

export function photoLineup(s: RoomState) {
  const friends = s.players.filter((p) => p.passed && p.id !== 'Vince').map((p) => p.id)
  if (s.players.some((p) => p.passed && p.id === 'Vince'))
    friends.splice(Math.floor(friends.length / 2), 0, 'Sarah', 'Vince')
  return friends
}
export const photoX = (guests: string[], i: number) => (i - (guests.length - 1) / 2) * 0.726

export function morningLine(s: RoomState, me: string) {
  const i = names.indexOf(me),
    p = s.players[i]
  if (!p) return '7 AM. Time to account for everybody.'
  if (!p.passed)
    return me + ' · ' + (p.caught === 'Bedroom' && p.last ? p.last : p.caught || 'Missed the last ride')
  if (!s.group)
    return me === 'Vince'
      ? 'Vince made it home alone. The wedding needs a witness.'
      : 'You got home, but the groom is missing.'
  const r = s.world?.bedrooms?.[i],
    row = lineFor(s, i)
  if (row.freed) return '7 AM. Slept in your own bed after all. Thanks for the jailbreak.'
  if (r?.home?.pet?.called) return '7 AM. ' + pets[i].name + ' heard you come in. Your secret is safe.'
  if (row.call && wifeOf(i)) return wifeOf(i) + ' left a note. “Thanks for calling. Coffee’s on.”'
  if (r?.tasks[1]?.kind === 'shoes') return '7 AM. Both shoes by the door. New personal best.'
  if (row.wins > 0)
    return (
      '7 AM. ' +
      row.wins +
      (row.wins === 1 ? ' trophy' : ' trophies') +
      ' on the dresser. No idea where the tie is.'
    )
  return '7 AM. Somehow still dressed.'
}

export function ceremonyLine(s: RoomState) {
  const friends = names.map((name, i) => ({ name, ...lineFor(s, i) }))
  const rescue = friends.find((p) => p.rescue)
  if (rescue) return 'To ' + rescue.name + ', who found the jail keys in time for the vows.'
  const revived = friends.find((p) => p.revive)
  if (revived) return 'To ' + revived.name + ', the reason we trust this crew with first aid.'
  const lucky = friends.find((p) => p.breakout)
  if (lucky) return 'To ' + lucky.name + '. A ring is the only thing that’ll stay on those hands.'
  const rich = friends.filter((p) => p.home).sort((a, b) => b.cash - a.cash)[0]
  if (rich && rich.cash > 99) return rich.name + ' has $' + rich.cash + ' left. First round’s on him.'
  if (s.interrupts > 0)
    return (
      'Sarah & Vince · ' +
      s.interrupts +
      ' SWAT ' +
      (s.interrupts === 1 ? 'raid' : 'raids') +
      ' and still on time for the vows.'
    )
  if (friends.every((p) => p.home))
    return 'Sarah & Vince · All six made it. The photographer owes us twenty bucks.'
  return 'Sarah & Vince · The dress code barely survived.'
}
