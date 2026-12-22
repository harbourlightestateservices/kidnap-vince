import { castFrame } from './activityMotion'
import { active, names, type RoomState } from '../shared/data'
import { angle, clamp, station, type Driver, type World } from '../shared/sim'
import {
  axeCount,
  axePreview,
  baskets,
  castDistance,
  bullPush,
  remountMs,
  fallLimit,
  laserCooldown,
  laserTrace,
  laserSolo,
  tagDrone,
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

export function sportCue(stop: number, p: Driver) {
  if (stop === 2) {
    if (p.tag.startsWith('Tagged by')) return 'tagged'
    if (p.tries) return p.beam?.kind === 'hit' || p.beam?.kind === 'drone' ? 'tag-hit' : 'tag-fire'
  }
  if (stop === 4 && p.tries) {
    if (!p.tag) return 'cast'
    return p.tag.includes('Bullseye') ? 'bullseye' : 'axe'
  }
  if (stop === 6) {
    if (p.tag.startsWith('Landed')) return 'caught-fish'
    if (p.tag.startsWith('Bite')) return 'watch'
    if (p.tag === 'Watch the float') return 'cast'
  }
  if (stop === 8 && p.finish) return 'fall'
  if (stop === 8 && p.tag === 'Back on!') return 'hit'
  return ''
}

export function activityHUD(
  w: World,
  s: RoomState,
  i: number,
  now: number,
  touch: boolean,
  aim = w.people[i] as { yaw: number; pitch: number },
) {
  const p = w.people[i],
    me = s.players[i],
    fp = byId('fp')
  if (w.step !== 'activity' || w.stop > 8 || !p.inside || !w.goal) {
    if (fp.dataset.activity) delete fp.dataset.activity
    return
  }
  let panel = byId('activity')
  if (!panel) {
    panel = document.createElement('section')
    panel.id = 'activity'
    panel.innerHTML = `<div><strong id="playTitle"></strong><b id="playScore"></b></div>
      <div class="track"><span></span><em></em><i></i></div>
      <div id="roundMarks">${'<i></i>'.repeat(axeCount)}</div>
      <div id="playHint"></div>
      <div id="reserve"><i></i></div>`
    const start = document.createElement('strong')
    start.id = 'tagStart'
    const aimMark = document.createElement('div')
    aimMark.id = 'tagAim'
    aimMark.innerHTML = '<i></i><b></b><strong></strong><em></em>'
    fp.append(panel, start, aimMark)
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
    hi = 1,
    reserve = 0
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
    const alone = laserSolo(w, s)
    const trace = laserTrace(w, s, i, now, aim)
    const canTag = trace.kind === 'hit' || trace.kind === 'drone'
    const hit = shot >= 0 && shot < 320 && (p.beam?.kind === 'hit' || p.beam?.kind === 'drone')
    const shield = (p.extra - now) / 1000
    const zip = byId('tagAim')
    zip.classList.toggle('lineup', canTag)
    zip.classList.toggle('confirm', hit)
    zip.classList.toggle('immune', trace.kind === 'shield')
    zip.style.setProperty('--charge', percent((p.until - now) / laserCooldown(p)))
    const direction = zip.querySelector('em')!
    const attacker = shield > 0.42 ? w.people.find((_, j) => p.tag === 'Tagged by ' + names[j]) : undefined
    direction.hidden = !attacker
    if (attacker) {
      const bearing = Math.atan2(attacker.x - p.x, p.z - attacker.z) - aim.yaw
      direction.style.transform = 'rotate(' + bearing + 'rad)'
    }
    const badge = zip.querySelector('strong')!
    const text = hit
      ? '+1'
      : trace.kind === 'shield'
        ? 'SHIELD'
        : canTag
          ? trace.target < 0
            ? 'DRONE'
            : names[trace.target]
          : ''
    if (badge.textContent !== text) badge.textContent = text
    title =
      countdown > 0
        ? 'Get ready'
        : shield > 0.78 && p.tag.startsWith('Tagged by')
          ? p.tag
          : shot >= 0 && shot < 850 && p.tag && !p.tag.startsWith('Tagged by')
            ? p.tag
            : shield > 0
              ? 'Shield · ' + shield.toFixed(1) + ' s'
              : alone
                ? 'Drone chase'
                : 'Laser tag'
    score = me.score + (me.score !== p.work ? ' pts' : me.score === 1 ? ' tag' : ' tags')
    objective = alone
      ? 'Hit the moving drone'
      : p.tries
        ? 'On target · ' + percent(p.work / p.tries)
        : 'Score one point per tag'
    hint = touch ? 'Drag to aim · tap or hold Tag' : 'WASD · click or hold E to tag'
    if (alone && !canTag) {
      const drone = tagDrone(w, i, now)
      const turn = angle(Math.atan2(drone.x - p.x, p.z - drone.z) - aim.yaw)
      if (Math.abs(turn) > 0.38)
        hint = turn < 0 ? '◀ Turn left to find the drone' : 'Turn right to find the drone ▶'
    }
    guide = 'Aim at a rival until the sight turns mint. Blue shields absorb tags.'
  } else if (k === 4) {
    const complete = p.tries >= axeCount
    const last = p.throws?.at(-1)
    const airborne = last && last.landing > t
    const seen = last && !airborne && t - last.landing < 1.35
    const current = airborne ? p.tries : Math.min(axeCount, p.tries + 1)
    const lane = station(w, i).x
    const guideShot = axePreview({ x: p.x, z: p.z, tries: p.tries, yaw: aim.yaw, pitch: aim.pitch }, lane, t)
    const leading = p.tries >= 3
    const { dx, dy, points } = guideShot
    const adjust = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'lower' : 'higher'
    const aimVerb = touch ? 'Drag' : 'Aim'
    const release = touch ? 'Tap Throw axe' : 'Click or press E'
    title = complete && !airborne ? 'Lane complete' : 'Axe ' + current + ' / ' + axeCount
    objective =
      complete && !airborne
        ? 'Watching the crew'
        : current <= 3
          ? ['Centre', 'High target', 'Low target'][current - 1]
          : current <= 6
            ? 'Moving target'
            : 'Double points'
    mode = 'axes'
    hint = airborne
      ? 'In flight…'
      : seen
        ? p.tag
        : complete
          ? 'Look around the other lanes'
          : !ready
            ? 'Next axe in ' + wait.toFixed(1) + ' s'
            : !points
              ? aimVerb + ' ' + adjust + ' to reach the board'
              : Math.hypot(dx, dy) < 0.208
                ? release + ' · Bullseye lined up'
                : leading
                  ? 'Match the dot to the gold ring'
                  : aimVerb + ' ' + adjust + ' toward the star'
    guide = complete
      ? ''
      : leading
        ? 'Gold predicts the moving target · Mint marks impact'
        : 'The dots trace your throw · Land on the star for 10'
    const rounds = byId('roundMarks')
    for (let n = 0; n < axeCount; n++) {
      const shot = p.throws?.[n]
      const mark = rounds.children[n] as HTMLElement
      const done = shot && shot.landing <= t
      const value = done ? String(shot.points) : n >= 6 ? '×2' : '•'
      const state = done ? (shot.points ? 'hit' : 'miss') : n === current - 1 ? 'active' : ''
      if (mark.textContent !== value) mark.textContent = value
      if (mark.className !== state) mark.className = state
    }
  } else if (k === 6) {
    const boat = voyage(w, now)
    const range = p.work ? p.extra : castDistance(aim.pitch)
    const kind = species(range)
    const aimAway = -Math.cos(aim.yaw) < 0.52
    const turning = angle((p.work ? p.angle : Math.PI) - aim.yaw)
    const alert = aimAway || (!!p.work && Math.abs(turning) > 0.44)
    const turn = (turning < 0 ? 'Turn left' : 'Turn right') + (p.work ? ' to your float' : ' to open water')
    score = me.score + ' kg · ' + me.secondary + ' fish'
    title = kind + ' · ' + Math.round(range) + ' m'
    objective = me.status === 'Brain Freeze' ? 'Slower bites' : 'Most weight wins'
    guide = 'Aim up for heavier fish · Q to face the water · Click or E to cast'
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
      mode = 'cast'
      lo = 7 / 15
      hi = 12 / 15
      cursor = range / 15
      hint = aimAway
        ? touch
          ? 'Tap to face open water'
          : turn + ' · Q'
        : touch
          ? 'Aim higher for big fish · Tap Cast line'
          : 'Aim up to cast farther · Click or E'
      if (!ready) {
        hint = p.tag
        title = p.tag.startsWith('Landed') ? 'Landed!' : 'Line lost'
      }
    } else if (!ready) {
      mode = 'steps'
      const cast = castFrame(p, now)
      cursor = cast.flight
      hint = alert
        ? turn
        : !cast.released
          ? 'Casting…'
          : cast.flight < 1
            ? 'Line out…'
            : 'Watch your red float for a bite'
      guide = 'Listen for the bite · Hold E to reel once the fish takes the hook'
    } else {
      lo = 0.3
      hi = 0.78
      mode = 'reel'
      const high = p.energy >= 0.732
      const low = p.energy < 0.26
      const bit = now - p.until < 760
      const cmd = high ? 'Release!' : touch ? 'Hold to reel' : 'Hold E to reel'
      reserve = (p.work - 1) / reelLength(range)
      title =
        bit && !high
          ? 'Bite! · ' + p.progress + ' kg'
          : high
            ? 'Release!'
            : low
              ? 'Reel in!'
              : 'Tension ' + percent(p.energy)
      objective = kind + ' · ' + p.progress + ' kg'
      hint = cmd + ' · ' + percent(reserve) + ' in'
      guide = alert ? turn + ' · Q to face it' : 'Hold E to reel · Release to ease tension · Stay in green'
    }
  } else {
    score = (me.score / 10).toFixed(1) + ' s'
    const level = Math.min(3, 1 + Math.floor(t / 20))
    const seat = p.saddle
    const locked = !!seat?.locked
    const gripping = !!seat?.gripping
    objective = 'Level ' + level + ' / 3 · ' + p.tries + (p.tries === 1 ? ' fall' : ' falls')
    const instruction = touch ? 'Slide to lean' : 'A / D to lean'
    if (p.finish) {
      mode = 'steps'
      cursor = 1 - (wait * 1000) / remountMs
      title = 'Remount · ' + wait.toFixed(1) + ' s'
      hint = 'Best ride · ' + (seat?.longest || 0).toFixed(1) + ' s'
      guide = 'Counter each tilt · Hold grip for a hard kick'
    } else {
      mode = 'balance'
      cursor = 0.5 + p.energy / (2 * fallLimit)
      lo = 0.41
      hi = 0.59
      reserve = p.extra
      const ahead = bullPush(t + 0.21, seat?.since)
      const drift = p.energy + 0.131 * p.angle + 0.137 * ahead * (gripping ? 0.35 : 1)
      panel.style.setProperty('--drift', percent(0.5 + drift / (2 * fallLimit)))
      title = drift > 0.21 ? '◀ Lean left' : drift < -0.21 ? 'Lean right ▶' : 'Balanced'
      const grip = gripping ? 'Gripping' : touch ? 'Grip' : 'Hold E'
      hint = locked
        ? 'Release to recover grip · ' + percent(p.extra)
        : instruction + ' · ' + grip + ' ' + percent(p.extra)
      guide = 'A / D to counter the tilt · Gold marks the next kick · Hold E to grip, release to recover'
    }
  }
  if (k % 2 === 0) {
    const ahead = s.players.filter(
      (q, j) =>
        w.people[j].inside &&
        active(q) &&
        (q.score > me.score || (q.score === me.score && q.secondary > me.secondary)),
    ).length
    const rank = '#' + (1 + ahead)
    score = score + ' · ' + rank
  }
  if (fp.dataset.activity !== String(k)) fp.dataset.activity = String(k)
  fp.classList.toggle('counting', k === 2 && now < w.goal)
  fp.classList.toggle('sailing', k === 6 && !voyage(w, now).fishing)
  fp.classList.toggle('shielded', k === 2 && p.extra > now)
  set('goal', objective + ' · ' + seconds + ' s')
  set('guide', guide)
  if (!(w.watch && w.watch.until > now)) set('notice', feedback)
  set('playTitle', title)
  set('playScore', score)
  set('playHint', hint)
  if (panel.dataset.mode !== mode) panel.dataset.mode = mode
  panel.classList.toggle('warning', cursor > hi || cursor < lo)
  panel.classList.toggle(
    'danger',
    (mode === 'reel' && p.energy >= 0.732) || (mode === 'balance' && Math.abs(p.energy) > 0.71),
  )
  panel.classList.toggle('locked', mode === 'balance' && !!p.saddle?.locked)
  panel.style.setProperty('--reserve', percent(reserve))
  panel.style.setProperty('--lo', percent(lo))
  panel.style.setProperty('--hi', percent(hi))
  panel.style.setProperty('--cursor', percent(cursor))
}
