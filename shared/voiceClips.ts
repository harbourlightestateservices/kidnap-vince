// The caption text is the key. Changing a script never plays an old line
// against a different subtitle. Dynamic directions use the browser's local voices.
import { drives } from './car-talk.ts'
import { locals, onEdge, unsteady, repeat } from './locals.ts'
import { stories } from './stories.ts'
import { acts } from './streetActs.ts'
import { dialogue, type Line } from './dialogue.ts'
export const streetScripts = new Map<string, string>()
for (const [i, person] of locals.slice(0, 8).entries()) {
  const arc = stories[i]
  const lines = [person.line, onEdge[i], unsteady[i], repeat[i], arc.thanks, arc.miss]
  for (let k = 0; k < 3; k++) lines.push(arc.hook + ' ' + arc.ask + ' ' + arc.clues[k])
  lines.forEach((line, j) => streetScripts.set(line, 'corner-' + i + '-' + j))
}
acts.forEach((act, i) => streetScripts.set(act.line, 'artist-' + i))
for (const { id, x, y } of drives) {
  streetScripts.set(x, 'drive-' + id + '-0')
  streetScripts.set(y, 'drive-' + id + '-1')
}
const calls = [
  'I got the plate! +3 group Sus',
  'Thanks for slowing down.',
  'Take the left at the lights!',
  'Saw Vince down by the plaza.',
  'Hey! Watch the paint!',
  'Keep it down! People live here.',
  'Hey! What’s going on over there?',
  'He got away! That guy’s quick.',
  'Vince! Behind you!',
  'Pick a kart. Three laps, no shortcuts!',
  'Get your orders in!',
  'Aim at the other players. One point per hit.',
  'Watch the timer on your order!',
  'Line it up before you throw.',
  'Who’s next in line?',
  'All aboard! Watch for a bite.',
  'Last orders!',
  'Lean against the buck!',
]
calls.forEach((v, i) => streetScripts.set(v, 'town-' + i))
export const phoneScripts = Object.keys(dialogue) as Line[]
const men = new Set<Line>([
  'fine',
  'guys',
  'quiet',
  'good',
  'lift',
  'later',
  'stumble',
  'wrong',
  'mumble',
  'warn',
])
export function phoneTrack(key: Line, i: number, seed: number) {
  const male = men.has(key)
  const slot = !male && i === 5 ? 3 : i
  const variation = (Math.max(0, slot) + Math.abs(seed)) % (male ? 3 : 2)
  return key + (variation === 1 ? '-alt' : variation === 2 ? '-low' : '')
}
