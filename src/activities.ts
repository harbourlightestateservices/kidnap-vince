import { castFrame } from './activityMotion'
import { nextBuck, program, programs, rodeo } from '../shared/rodeo'
import { keys } from './bindings'
import { beamMode, floors, gearDuration } from '../shared/signal'
import { pinPosition, pinValue } from '../shared/timber'
import { castPlan, fishRun, lineLength, releaseLine } from '../shared/charter'
import { active, names, type RoomState } from '../shared/data'
import { angle, clamp, station, type Driver, type World } from '../shared/sim'
import {
  axeCount,
  axeCorrection,
  axePreview,
  facingBoard,
  baskets,
  remountMs,
  fallLimit,
  laserCooldown,
  laserTrace,
  laserSolo,
  tagDrone,
  recipeLength,
  recipes,
  sailingMs,
  stowMs,
  snackMargin,
  species,
  targetZ,
  voyage,
} from '../shared/activities'
import './activities.css'
import './pier.css'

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
    return p.tag.includes('Bullseye') || p.tag.startsWith('Violet pin') ? 'bullseye' : 'axe'
  }
  if (stop === 6) {
    if (p.tag.startsWith('Landed')) return 'caught-fish'
    if (p.tag.startsWith('Bite')) return 'watch'
    if (p.tag === 'Watch the float') return 'cast'
  }
  if (stop === 8 && p.finish) return 'fall'
  if (stop === 8 && p.tag === 'Back on!') return 'hit'
  if (stop === 8 && p.tag.startsWith('Clean buck')) return 'hit'
  if (stop === 8 && (p.tag.startsWith('Missed') || p.tag === 'Grip save')) return 'door'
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
      <div id="reserve"><i></i></div>
      <div id="skillCue"></div>`
    const start = document.createElement('strong')
    start.id = 'tagStart'
    const aimMark = document.createElement('div')
    aimMark.id = 'tagAim'
    aimMark.innerHTML = '<i></i><b></b><strong></strong><em></em>'
    fp.append(panel, start, aimMark)
  }
  const k = w.stop,
    boat = k === 6 ? voyage(w, now) : undefined,
    t = Math.max(0, (now - w.goal) / 1000),
    seconds = Math.max(0, Math.ceil((w.limit - Math.max(now, w.goal)) / 1000))
  const wait = Math.max(0, (p.until - now) / 1000),
    ready = wait <= 0
  const key = touch ? 'Tap' : 'E',
    steer = touch ? 'Slide left or right' : 'A / D'
  const shot = now - (p.firedAt ?? -Infinity)
  let title = '',
    score = me.score + ' pts',
    cue = '',
    timing = 0,
    met = false,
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
    const floor = floors[w.signal ?? -1]
    const gear = beamMode(w, p, now)
    const canTag = trace.kind === 'hit' || trace.kind === 'drone'
    const hit = shot >= 0 && shot < 320 && (p.beam?.kind === 'hit' || p.beam?.kind === 'drone')
    const shield = (p.extra - now) / 1000
    const zip = byId('tagAim')
    zip.classList.toggle('lineup', canTag)
    zip.classList.toggle('confirm', hit)
    zip.classList.toggle('immune', trace.kind === 'shield')
    zip.style.setProperty('--charge', percent((p.until - now) / laserCooldown(p, gear)))
    const direction = zip.querySelector('em')!
    direction.hidden = shield <= 0.42
    if (!direction.hidden) direction.style.transform = 'rotate(' + (p.angle - aim.yaw) + 'rad)'
    const badge = zip.querySelector('strong')!
    const text = hit
      ? p.progress > 1
        ? '+1 · ' + p.progress + ' in a row'
        : '+1'
      : trace.kind === 'shield'
        ? 'SHIELD'
        : canTag
          ? trace.target < 0
            ? 'DRONE'
            : names[trace.target]
          : shot >= 0 && shot < 480 && p.beam?.correction
            ? 'Aim ' + p.beam.correction
            : ''
    if (badge.textContent !== text) badge.textContent = text
    title =
      countdown > 0
        ? floor?.name ?? 'Get ready'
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
        ? 'Hit rate ' + percent(p.work / p.tries)
        : 'Score one point per tag'
    hint = touch ? 'Drag to aim · tap or hold Tag' : 'WASD · click or hold E to tag'
    if (countdown > 0 && floor && touch) hint = 'Cross pads for Rapid or Focus'
    else if (!hit && trace.kind === 'shield') hint = 'Blue shield · wait to tag'
    else if (shot < 650 && p.beam?.kind === 'cover' && !canTag) hint = 'Step around cover'
    if (alone && !canTag) {
      const drone = tagDrone(w, i, now)
      const turn = angle(Math.atan2(drone.x - p.x, p.z - drone.z) - aim.yaw)
      if (Math.abs(turn) > 0.38)
        hint = turn < 0 ? '◀ Turn left to find the drone' : 'Turn right to find the drone ▶'
    }
    if (gear) {
      const remaining = p.blaster!.end - (now - w.goal)
      met = gear === 'focus'
      cue = (met ? 'Focus · Wider aim' : 'Rapid · Faster shots') + ' · ' + (remaining / 1000).toFixed(1) + ' s'
      timing = remaining / gearDuration
    }
    guide = !gear && floor && (countdown > 0 || t < 7)
      ? 'Step on Rapid for speed or Focus for a wider shot.'
      : alone
        ? 'The drone gets quicker every three tags.'
        : 'Mint sights mean a clear shot. Blue shields absorb tags. Fewer shots break ties.'
  } else if (k === 4) {
    const complete = p.tries >= axeCount
    const last = p.throws?.at(-1)
    const airborne = last && last.landing > t
    const seen = last && !airborne && (!ready || complete) && t - last.landing < 1.35
    const current = airborne || seen ? p.tries : Math.min(axeCount, p.tries + 1)
    const lane = station(w, i).x
    const guideShot = axePreview(
      { x: p.x, z: p.z, tries: p.tries, axeStep: p.axeStep, axePattern: p.axePattern, yaw: aim.yaw, pitch: aim.pitch },
      lane,
      t,
    )
    const leading = p.tries >= 3
    const pin = !airborne && !seen && pinPosition(p.tries, guideShot.landing, p.axePattern)
    const { dx, dy, points } = guideShot
    const adjust = axeCorrection(guideShot)
    const aimVerb = touch ? 'Drag' : 'Aim'
    const release = touch ? 'Tap Throw' : 'Click or press E'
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
    if (pin) {
      objective = 'Violet pin · ' + (current >= 7 ? 2 * pinValue : pinValue) + ' pts'
      if (ready && points) {
        if (guideShot.pin !== undefined) hint = release + ' · Pin lined up'
        else if (Math.hypot(dx, dy) >= 0.208) hint = leading ? 'Gold for centre · Violet for bonus' : 'Aim at the star or the violet pin'
      }
    }
    if (ready && !complete && !facingBoard(aim.yaw)) {
      hint = touch ? 'Tap Aim to face your board' : 'Q to face your board'
    } else if (ready && p.axeStep && !complete) {
      const range = Math.hypot(lane - p.x, targetZ - p.z)
      hint = range.toFixed(1) + ' m · Plant feet to steady'
    }
    guide = pin
      ? (leading ? 'Violet predicts the pin · Gold predicts the star' : 'Violet beats the bullseye · The dot marks impact')
      : complete
        ? 'Closest throws break ties.'
        : leading
          ? 'Gold predicts the moving target · The dot marks impact'
          : (touch ? 'Stick' : 'WASD') + ' to step · Stand still to aim at the star'
    const rounds = byId('roundMarks')
    for (let n = 0; n < axeCount; n++) {
      const shot = p.throws?.[n]
      const mark = rounds.children[n] as HTMLElement
      const done = shot && shot.landing <= t
      const chance = p.axePattern !== undefined && n % 3 === 2
      const value = done ? String(shot.points) : n >= 6 ? '×2' : chance ? '✦' : '•'
      const state = done
        ? shot.pin !== undefined ? 'hit pin' : shot.points ? 'hit' : 'miss'
        : (n === current - 1 ? 'active' : '') + (chance ? ' pin' : '')
      if (mark.textContent !== value) mark.textContent = value
      if (mark.className !== state) mark.className = state
    }
  } else if (boat) {
    const lure = p.tackle?.lure ?? 'Bait'
    const plan = castPlan(w, t, aim, lure)
    const range = p.work ? p.extra : plan.range
    const kind = p.work ? p.line?.fish ?? species(range) : plan.fish
    const shoal = !p.work && ready && plan.school && (lure !== 'Jig' || plan.fish === 'Bluefin')
    const aimAway = -Math.cos(aim.yaw) < 0.52
    const fish = fishRun(p, now)
    const turning = angle((p.work ? fish.yaw : Math.PI) - aim.yaw)
    const alert = aimAway || (!!p.work && Math.abs(turning) > 0.44)
    const turn = (turning < 0 ? 'Turn left' : 'Turn right') + (p.work ? ' to your float' : ' to open water')
    const switchLure = touch ? 'Slide ◀ ▶' : keys.prompt('A / D')
    const drift = Math.abs(Math.sin(plan.drift)) * range
    const breeze = plan.wind === 0 ? 'Calm' : 'Drift ' + (plan.drift < 0 ? '◀ ' : '▶ ') + Math.max(0.1, drift).toFixed(1) + ' m'
    score = me.score + ' kg · ' + me.secondary + ' fish'
    title = kind + ' · ' + Math.round(range) + ' m'
    objective = me.status === 'Brain Freeze' ? 'Slower bites' : 'Most weight wins'
    guide = 'Aim higher for heavier fish · Spinner for salmon · Jig for bluefin'
    if (!boat.fishing) {
      const due = boat.returning ? w.limit : w.goal + sailingMs
      title = boat.returning ? 'Back to the pier' : 'Heading offshore'
      score = Math.ceil(Math.max(0, due - now) / 1000) + ' s'
      objective = boat.returning ? 'Catch · ' + me.score + ' kg' : 'Gull Point Charters'
      guide = ''
      mode = 'steps'
      cursor = 1 - (due - now) / sailingMs
      hint = Math.round(boat.distance) + ' m offshore · ' + (boat.returning ? 'Lines in' : 'Cast at anchor')
      cue = boat.returning
        ? p.tackle?.best ? 'Best catch · ' + p.tackle.best + ' kg' : 'Next trip · Cast into silver ripples'
        : shot < 3400 ? 'Board at the stern · Fish off the bow' : switchLure + ' to change lure at anchor'
    } else if (!p.work && !boat.casting) {
      mode = 'steps'
      title = 'Lines in'
      hint = ready ? 'Heading back to the pier' : p.tag
      guide = ''
      cursor = 1 - boat.lineMs / stowMs
    } else if (!p.work) {
      mode = 'cast'
      lo = 7 / 15
      hi = 12 / 15
      cursor = range / 15
      cue = switchLure + ' · ' + lure + ' · ' + breeze
      timing = range / 15
      met = shoal && !aimAway
      hint = aimAway
        ? touch
          ? 'Tap to face open water'
          : turn + ' · Q'
        : shoal
          ? 'On target · ' + (touch ? 'Tap Cast line' : 'Click or E')
          : lure === 'Jig'
            ? 'Aim at gold for bluefin'
            : lure === 'Spinner'
              ? 'Aim at silver for salmon'
              : touch ? 'Aim higher · Tap Cast line' : 'Aim up to cast farther · Click or E'
      if (!ready) {
        hint = p.tag
        title = p.tag.startsWith('Landed') ? 'Landed!' : 'Line lost'
        cue = ''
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
            : p.line?.school
              ? 'On the shoal · Watch the float'
              : 'Watch your red float for a bite'
      cue = 'Let go · ' + (touch ? 'Hold' : keys.prompt('Hold E')) + ' at the bite'
      guide = 'Listen for the bite · Reel right away to set the hook'
    } else {
      lo = 0.3
      hi = 0.78
      mode = 'reel'
      const high = p.energy >= 0.732
      const low = p.energy < 0.26
      const bit = now - p.until < 760
      const release = releaseLine(p.energy, fish)
      const cmd = release ? 'Release!' : touch ? 'Hold to reel' : 'Hold E to reel'
      reserve = (p.work - 1) / lineLength(p)
      title =
        bit && !high
          ? 'Bite! · ' + p.progress + ' kg'
          : high
            ? 'Release!'
            : low
              ? 'Reel in!'
              : 'Tension ' + percent(p.energy)
      objective = kind + ' · ' + p.progress + ' kg'
      const off = Math.abs(fish.error) > 0.095
      const follow = fish.error > 0 ? 'Follow right ▶' : '◀ Follow left'
      hint = cmd + ' · ' + percent(reserve) + ' in'
      cue = fish.running
        ? 'Diving · ' + (low ? 'Reel briefly' : 'Let it run')
        : fish.warning
          ? release ? 'Dive coming · Ease off' : 'Dive coming · Build tension'
          : p.line?.strike && now - p.until < 1250
            ? 'Clean hook! · Line gained'
            : off ? follow : 'Rod lined up'
      met = !fish.running && !fish.warning && !off
      timing = fish.alignment
      guide = alert
        ? turn + ' · Q to face it'
        : 'Reel in green · Ease off on dives · A / D to follow fish'
    }
  } else {
    score = (me.score / 10).toFixed(1) + ' s'
    const level = Math.min(3, 1 + Math.floor(t / 20))
    const seat = p.saddle
    const clean = seat?.clean === 1 ? '1 clean kick' : (seat?.clean ?? 0) + ' clean kicks'
    const locked = !!seat?.locked
    const gripping = !!seat?.gripping
    objective = 'Level ' + level + ' / 3 · ' + p.tries + (p.tries === 1 ? ' fall' : ' falls')
    const instruction = touch ? 'Slide to lean' : 'A / D to lean'
    if (p.finish) {
      mode = 'steps'
      cursor = 1 - (wait * 1000) / remountMs
      title = 'Remount · ' + wait.toFixed(1) + ' s'
      hint = 'Best ' + (seat?.longest || 0).toFixed(1) + ' s · ' + clean
      guide = 'Counter the tilt · Hold E to grip through a kick'
    } else {
      mode = 'balance'
      cursor = 0.5 + p.energy / (2 * fallLimit)
      lo = 0.41
      hi = 0.59
      reserve = p.extra
      const ahead = rodeo(w, t + 0.21, seat?.since).force
      const buck = nextBuck(w, t, seat?.since)
      const drift = p.energy + 0.131 * p.angle + 0.137 * ahead * (gripping ? 0.35 : 1)
      panel.style.setProperty('--drift', percent(0.5 + drift / (2 * fallLimit)))
      title = drift > 0.21 ? '◀ Lean left' : drift < -0.21 ? 'Lean right ▶' : 'Balanced'
      const centred = seat?.centred ?? 0
      if (Math.abs(drift) <= 0.21 && centred > 1.5) title = 'Steady · ' + centred.toFixed(1) + ' s'
      if (buck) {
        const until = buck.due - t
        const key = touch ? '' : keys.label(buck.lean > 0 ? 'KeyW' : 'KeyS') + ' '
        const lean = key + (buck.lean > 0 ? '↑ Forward' : '↓ Back')
        met = (seat?.posture ?? 0) * buck.lean > 0.52 && Math.abs(p.energy) < 0.58
        timing = 1 - until / buck.warning
        cue = (buck.twin ? 'Double · ' : '') + lean + ' · ' + Math.max(0, until).toFixed(1) + ' s'
        if (seat?.beat === buck.id) {
          met = !!seat.caught
          cue = met ? 'Clean ×' + seat.chain + ' · Softer kick' : p.tag
        }
      } else {
        cue = programs[program(w)] + ' · ' + (t < 4.8 ? 'Watch for ↑ ↓' : clean)
      }
      const grip = gripping ? 'Gripping' : touch ? 'Grip' : 'Hold E'
      hint = locked
        ? seat?.recovering
          ? 'Grip refilling · ' + percent(p.extra) + ' / 25%'
          : 'Release to recover grip · ' + percent(p.extra)
        : instruction + ' · ' + grip + ' ' + percent(p.extra)
      guide =
        t < 4.8
          ? 'A / D to balance · Gold predicts drift · Hold E to grip'
          : 'W / S to meet the kick · Match it one-handed to refill grip'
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
  fp.classList.toggle('sailing', !!boat && !boat.fishing)
  fp.classList.toggle('shielded', k === 2 && p.extra > now)
  const lines = boat?.fishing ? Math.ceil(boat.lineMs / 1000) : 0
  if (lines && lines <= 8) objective = 'Lines in'
  set('goal', objective + ' · ' + (lines || seconds) + '\u00a0s')
  set('guide', !touch && !(k % 2) ? keys.prompt(guide) : guide)
  if (!(w.watch && w.watch.until > now)) set('notice', feedback)
  set('playTitle', title)
  set('playScore', score)
  set('playHint', !touch && !(k % 2) ? keys.prompt(hint) : hint)
  set('skillCue', cue)
  if (cue) {
    const strip = byId('skillCue')
    strip.classList.toggle('met', met)
    strip.style.setProperty('--timing', percent(timing))
  }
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
