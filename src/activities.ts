import { castFrame } from './activityMotion'
import type { RoomState } from '../shared/data'
import { clamp, type World } from '../shared/sim'
import {
  axeCount,
  baskets,
  castDistance,
  fallLimit,
  recipeLength,
  recipes,
  reelLength,
  sailingMs,
  snackMargin,
  species,
  voyage,
} from '../shared/activities'
import './activities.css'

const byId = (id: string) => document.getElementById(id)!
const set = (id: string, value: string) => {
  const el = byId(id)
  if (el.textContent !== value) el.textContent = value
}
const percent = (n: number) => Math.round(clamp(n, 0, 1) * 100) + '%'

export function activityHUD(w: World, s: RoomState, i: number, now: number, touch: boolean) {
  const p = w.people[i],
    me = s.players[i],
    fp = byId('fp')
  if (w.step !== 'activity' || !p.inside || !w.goal) {
    if (fp.dataset.activity) delete fp.dataset.activity
    return
  }
  let panel = byId('activity')
  if (!panel) {
    panel = document.createElement('section')
    panel.id = 'activity'
    panel.innerHTML = `<div><strong id="playTitle"></strong><b id="playScore"></b></div>
      <div class="track"><span></span><i></i></div>
      <div id="playHint"></div>`
    const start = document.createElement('strong')
    start.id = 'tagStart'
    fp.append(panel, start)
  }
  const k = w.stop,
    t = Math.max(0, (now - w.goal) / 1000),
    seconds = Math.max(0, Math.ceil((w.limit - Math.max(now, w.goal)) / 1000))
  const wait = Math.max(0, (p.until - now) / 1000),
    ready = wait <= 0
  const key = touch ? 'Tap' : 'E',
    steer = touch ? 'Slide left or right' : 'A / D'
  const shot = now - (p.firedAt ?? -Infinity)
  let title = '',
    score = me.score + ' pts',
    hint = '',
    objective = '',
    guide = '',
    feedback = '',
    mode = 'marker'
  let cursor = p.energy,
    lo = 0,
    hi = 1
  if (k % 2) {
    const done = p.tries >= recipeLength,
      stage = Math.min(recipeLength, p.tries + 1)
    const margin = snackMargin(p, now)
    lo = p.extra - margin
    hi = p.extra + margin
    score = p.work + ' / ' + recipeLength + ' right'
    objective = 'Crew needs 60% to lower Sus'
    guide = 'Clean service  −5 Sus     Messy service  +4 Sus     Perfect order  30 s boost'
    feedback = wait > 0 ? p.tag : ''
    if (done) {
      title = 'Order ready'
      hint = 'Waiting for the crew'
      mode = 'steps'
      cursor = p.work / recipeLength
    } else if (k === 7) {
      title = 'Pack ' + baskets[2 * p.extra]
      hint = touch ? '← Jam    Tap Plain    Butter →' : 'A  Jam      E  Plain      D  Butter'
      lo = (p.extra * 2) / 3
      hi = lo + 1 / 3
      cursor = lo + 1 / 6
      mode = 'baskets'
    } else {
      title = stage + ' · ' + recipes[k][p.tries]
      if (k === 1) hint = (touch ? 'Hold to pour' : 'Hold E to pour') + ' · release in green'
      if (k === 3) hint = (touch ? 'Tap' : 'Press E') + ' in green to lift'
      if (k === 5) hint = steer + ' to line up · ' + key + ' to drop'
    }
    if (!ready && !done) {
      title = wait > 0.4 && p.tries ? p.tag : title
      feedback = ''
    }
  } else if (k === 2) {
    const countdown = Math.ceil((w.goal - now) / 1000)
    set('tagStart', countdown > 0 ? String(countdown) : t < 0.65 ? 'GO!' : '')
    mode = 'tag'
    title = countdown > 0 ? 'Get ready' : p.extra > now ? 'Shield · ' + ((p.extra - now) / 1000).toFixed(1) + ' s' :
      shot < 1100 ? p.tag : 'Laser tag'
    objective = 'Score one point per tag'
    hint = touch ? 'Move · aim · tap Tag' : 'WASD to move · click or E to tag'
    guide = 'Each tag scores one point. Use the barricades for cover.'
  } else if (k === 4) {
    const complete = p.tries >= axeCount
    const duration = p.until - (p.firedAt ?? 0)
    title = complete ? 'Lane complete' : 'Axe ' + (p.tries + 1) + ' / ' + axeCount
    objective = complete
      ? 'Waiting for the crew'
      : p.tries < 3
        ? ['Centre', 'High target', 'Low target'][p.tries]
        : p.tries < 6
          ? 'Moving target'
          : 'Fast target · double points'
    mode = 'steps'
    cursor = complete ? 1 : !ready ? shot / duration : 1
    hint = complete
      ? 'Watch the other lanes'
      : !ready
        ? 'Next axe in ' + wait.toFixed(1) + ' s'
        : key + ' to throw · aim the mint dot'
    guide = 'Aim above the bullseye to allow for drop     Click or E   Throw'
    feedback = shot < 3000 ? p.tag : ''
  } else if (k === 6) {
    const boat = voyage(w, now)
    const range = p.work ? p.extra : castDistance(p.pitch)
    score = me.score + ' kg · ' + me.secondary + ' fish'
    title = species(range) + ' · ' + Math.round(range) + ' m'
    objective = me.status === 'Brain Freeze' ? 'Brain Freeze · slower bites' : 'Most weight wins'
    guide = 'Aim higher for heavier fish     Click or E   Cast     Hold to reel, release to ease tension'
    if (!boat.fishing) {
      const due = boat.returning ? w.limit : w.goal + sailingMs
      title = boat.returning ? 'Back to the pier' : 'Heading offshore'
      score = Math.ceil(Math.max(0, due - now) / 1000) + ' s'
      objective = boat.returning ? 'Catch · ' + me.score + ' kg' : 'Gull Point Charters'
      guide = ''
      mode = 'steps'
      cursor = 1 - (due - now) / sailingMs
      hint = Math.round(boat.distance) + ' m offshore · ' + (boat.returning ? 'Lines in' : 'Cast at anchor')
    } else if (!p.work) {
      lo = 7 / 15
      hi = 12 / 15
      cursor = range / 15
      hint = 'Aim higher for big fish · ' + key + ' to cast'
      feedback = p.tag
    } else if (!ready) {
      mode = 'steps'
      const cast = castFrame(p, now)
      cursor = cast.flight
      hint = !cast.released ? 'Casting…' : cast.flight < 1 ? 'Line out…' : 'Watch the float for a bite'
    } else {
      lo = 0.3
      hi = 0.78
      title = 'Tension ' + percent(p.energy)
      hint =
        (p.energy > 0.76 ? 'Release!' : touch ? 'Hold to reel' : 'Hold E to reel') +
        ' · ' +
        percent((p.work - 1) / reelLength(range)) +
        ' in'
      feedback = p.tag
    }
  } else {
    score = (me.score / 10).toFixed(1) + ' s'
    objective = 'Level ' + Math.min(3, 1 + Math.floor(t / 20)) + ' / 3 · ' + p.tries + (p.tries === 1 ? ' fall' : ' falls')
    cursor = 0.5 + p.energy / (2 * fallLimit)
    lo = 0.41
    hi = 0.59
    title = p.finish
      ? 'Remount in ' + wait.toFixed(1) + ' s'
      : p.energy > 0.18
        ? '◀ Lean left'
        : p.energy < -0.18
          ? 'Lean right ▶'
          : 'Steady'
    hint = p.finish
      ? 'Off the bull!'
      : steer + ' to lean · ' + (p.extra < 0.04 ? 'Release to recharge' : (touch ? 'Grip' : 'Hold E') + ' ' + percent(p.extra))
    guide = 'Stay centred     Hold E to steady yourself     Release to recover grip'
  }
  fp.dataset.activity = String(k)
  fp.classList.toggle('counting', k === 2 && now < w.goal)
  fp.classList.toggle('sailing', k === 6 && !voyage(w, now).fishing)
  fp.classList.toggle('shielded', k === 2 && p.extra > now)
  set('goal', objective + ' · ' + seconds + ' s')
  set('guide', guide)
  if (!(w.watch && w.watch.until > now)) set('notice', feedback)
  set('playTitle', title)
  set('playScore', score)
  set('playHint', hint)
  panel.dataset.mode = mode
  panel.classList.toggle('warning', cursor > hi || cursor < lo)
  panel.style.setProperty('--lo', percent(lo))
  panel.style.setProperty('--hi', percent(hi))
  panel.style.setProperty('--cursor', percent(cursor))
}
