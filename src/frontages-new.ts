import type { Block } from './districts'
import {
  airport,
  hospital,
  bank,
  market,
  court,
  gym,
  climbing,
  boardGames,
  skate,
  taxi,
  restrooms,
  surf,
  wake,
  ski,
  snowboard,
  toboggan,
  paraglide,
  wingsuit,
  forest,
  peak,
  type Place,
} from '../shared/city'
import { Lot } from './frontages-parts'
import { terminal, medical, trust, hall, cab, conveniences } from './frontages-civic'
import { hoops, ironGull, crag, lounge, dock } from './frontages-sport'
import { breakers, towline } from './frontages-coast'
import { powder, halfpipe, sledShed, eagle, falcon, lift } from './frontages-alpine'

const builders: Record<number, (lot: Lot) => void> = {
  [airport]: terminal,
  [hospital]: medical,
  [bank]: trust,
  [market]: hall,
  [taxi]: cab,
  [court]: hoops,
  [gym]: ironGull,
  [climbing]: crag,
  [boardGames]: lounge,
  [skate]: dock,
  [surf]: breakers,
  [wake]: towline,
  [ski]: powder,
  [snowboard]: halfpipe,
  [toboggan]: sledShed,
  [paraglide]: eagle,
  [wingsuit]: falcon,
  [forest]: lift,
  [peak]: lift,
}
export function frontage(b: Block, q: Place): boolean {
  const draw = restrooms.includes(q.id) ? conveniences : builders[q.id]
  if (!draw) return false
  draw(new Lot(b, q, q.id === surf || q.id === wake))
  return true
}
