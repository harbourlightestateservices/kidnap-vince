import { names, type RoomState } from '../shared/data'
import {
  bayDoor,
  escapeDoor,
  hatch,
  intercom,
  jailAction,
  jailAssist,
  jailRoute,
  keyRacks,
} from '../shared/jail'
import { angle, dist, toward } from '../shared/sim'
import { keys as gameKeys } from './bindings'

/** Build the instructions from the same route and action that control Aim and
 * Use. Spectators can read a runner's route but get their own single action. */
export function jailHints(
  s: RoomState,
  i: number,
  now: number,
  yaw: number,
  me: number,
  watch: boolean,
  touch: boolean,
) {
  const w = s.world!,
    j = w.jail!,
    p = w.people[i]
  const action = jailAction(w, i, s)
  const route = jailRoute(w, i),
    target = route.at(-1)!
  const carrier = i === j.carrier
  const courier = i === j.cap
  const assist = watch ? jailAssist(j, me) : undefined
  const call = assist === 'pipes' ? 'Rattle pipes' : assist === 'duck' ? 'Duck together' : ''
  const door = escapeDoor(j, w.people[j.carrier] ?? p)
  const waiting = j.opened && carrier && dist(p, door) < 1.85
  const count = j.prisoners.filter((n) => dist(w.people[n], door) < 3.2).length
  const signal = action?.id === 'jailCall'
  const rack = 'ABC'[keyRacks.findIndex((q) => q.x === j.key.x)]
  const step = j.opened ? 4 : j.carrier >= 0 ? 3 : j.radioUntil || j.dropped || signal || courier ? 2 : 1
  const left = (end: number) => Math.max(0, Math.ceil((end - now) / 1000)) + 's'
  let task: string, goal: string
  if (j.dropped) {
    task = 'Recover the key'
    goal = j.opened ? 'Take over the escort' : 'The carrier went offline'
  } else if (j.carrier < 0) {
    if (target === hatch) {
      if (j.cap === undefined) {
        task = 'Doughnut cap'
        goal = 'Walk in disguise to take the key'
      } else {
        task = 'Cover ' + names[j.cap]
        goal = 'Ring just before the key pickup'
      }
    } else if (target === intercom) {
      task = 'Page the guards'
      goal =
        p.z > -137.8 && p.x > 10
          ? (touch ? 'Crouch' : gameKeys.label('KeyC') + ' · Crouch') + ' for the doughnut cap'
          : 'Intercom · turn both guards for 7s'
    } else if (signal) {
      task = 'Signal the lookout'
      goal = names[j.radioBot] + ' is at the radio'
    } else {
      task = 'Key rack ' + rack
      goal = courier ? 'Walk to keep your disguise' : 'Take the key before time runs out'
    }
  } else if (!carrier) {
    task = 'Cover ' + names[j.carrier]
    goal = target === hatch ? 'Ring for free samples' : 'Distract the guards again'
  } else if (!j.opened) {
    task = 'Unlock cell C'
    goal = !j.darkUntil && p.x < 17.4 ? 'Optional · dim lights at ϟ' : 'Use the lockers for cover'
  } else if (door === bayDoor && j.pickup !== undefined) {
    task = 'Pickup · ' + names[j.pickup]
    goal = 'East exit saves 2 Sus'
  } else {
    task = waiting ? 'Get everyone out' : 'Lead them to the exit'
    goal = p.stance ? 'Crew following low' : 'Crouch to lead them low'
  }

  const diversion = j.call === 'bell' ? 'Bell ' : j.call === 'pipes' ? 'Pipes ' : 'Page '
  const timer = [
    j.radioUntil > now ? diversion + left(j.radioUntil) : '',
    now < j.darkUntil ? 'Dim ' + left(j.darkUntil) : '',
    j.duckUntil && now < j.duckUntil ? 'Low ' + left(j.duckUntil) : '',
  ]
    .filter(Boolean)
    .join('  ·  ')
  if (timer) goal = timer
  if (action?.id === 'jailCut') goal = 'Shorten both beams for 8s'
  if (action?.id === 'jailBell' && j.carrier < 0) goal = 'Time the pickup for +3s'
  if (action?.id === 'jailCap') goal = 'Take the key without a page'
  if (courier && p.speed > 5.2) goal = 'Slow down to fool the guards'
  if (action?.id === 'jailExit' || action?.id === 'jailBay') goal = count + '/' + j.prisoners.length + ' at exit · ready'
  if (assist === 'pipes') {
    task = 'Time the distraction'
    goal = j.carrier < 0 ? 'Rattle when the runner nears K' : 'Draw both guards for 7s'
  }
  if (assist === 'duck') {
    task = 'Watch the beams'
    goal = 'Lower the whole line for 3.5s'
  }

  const button = touch ? 'Tap ' : 'Press ' + gameKeys.label('KeyE') + ' · '
  const distance = Math.ceil(dist(p, route[0])) + ' m'
  let hint: string
  if (watch) {
    hint = call
      ? button + call
      : j.opened
        ? count + '/' + j.prisoners.length + ' at exit'
        : 'Following ' + names[i]
  } else if (action) hint = button + action.label
  else if (waiting) hint = 'Wait · ' + count + '/' + j.prisoners.length + ' at exit'
  else if ((target === intercom || target === hatch) && j.rearm && dist(p, target) < 1.85)
    hint = 'Ready in ' + left(j.rearm)
  else if (target === j.key && !j.dropped && !j.radioUntil && !courier && dist(p, target) < 1.85)
    hint = j.rearm ? 'Signal in ' + left(j.rearm) : 'Wait for the lookout'
  else hint = (touch ? 'Hold Aim + move' : gameKeys.prompt('Hold Q + W')) + ' · ' + distance
  const role = watch
    ? 'WATCHING ' + names[i].toUpperCase()
    : courier
      ? 'COURIER'
      : j.members
        ? j.members.length > 1
          ? j.members.length + ' RESCUERS'
          : 'SOLO RESCUE'
        : 'JAILBREAK'
  const turn = angle(toward(p, route[0]) - yaw)
  const marker = (turn < -0.68 ? '◀ ' : turn > 0.68 ? '▶ ' : '◆ ') + distance
  return {
    route,
    target,
    task,
    goal,
    call,
    waiting,
    marker,
    where: role + '  /  ' + left(j.deadline),
    hint: step + '/4   ' + hint,
    stance: courier && p.speed > 5.2 ? 'Cap lifted' : p.stance ? 'Crouched' : courier ? 'In disguise' : '',
  }
}
