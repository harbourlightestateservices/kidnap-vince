import { keys as gameKeys } from './bindings'
import { sleeperLabel } from '../shared/phone'
import {
  bedroomGoal,
  bedroomTarget,
  bedroomAction,
  chores,
  crib,
  homeAddress,
  isQuiet,
  quietZone,
} from '../shared/bedrooms'
import {
  archPassage,
  nearPet,
  pets,
  petPause,
  sofa,
  archZ,
  doorWidth,
  doorZ,
  frontZ,
  frontRunner,
  runner,
  onRug,
  wall,
} from '../shared/homes'
import { clamp, dist, stopX, type World } from '../shared/sim'
import { names } from '../shared/data'
import { sound } from './audio'
import './bedrooms.css'

const byId = (id: string) => document.getElementById(id)!
const put = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value
}
export function bedroomHeading(w: World, i: number, time: number, touch: boolean) {
  const r = w.bedrooms?.[i],
    p = w.people[i]
  if (!p.inside || !r)
    return { head: 'Enter your bedroom', tip: 'Wake either sleeper and SWAT arrives · ' + time + 's' }
  const task = r.tasks[r.done],
    h = homeAddress(w, i)
  const risk = Math.max(r.wife, r.baby)
  if (r.home?.tuck) return { head: 'Home safe', tip: 'Everyone is still asleep' }
  const near = dist(p, bedroomGoal(w, i)) < (task ? 1.52 : 2.04)
  if (r.home && r.home.hush > 0)
    return {
      head: (r.home.listenAt === 2 ? sleeperLabel(i) : 'Baby') + ' stirred!',
      tip: time + 's · Stop until quiet',
    }
  const step = r.done + 1,
    total = r.tasks.length + 1
  const aim = touch ? 'Tap Aim' : 'Q to aim',
    tiptoe = touch ? 'Hold Tiptoe' : 'Hold Space to tiptoe'
  let head = task ? chores[task.kind].title : 'Slip into bed'
  let hint = tiptoe
  if (risk >= 74) {
    head = (r.wife > r.baby ? sleeperLabel(i) : 'Baby') + ' stirring!'
    hint = 'Stand still to calm both'
  } else if (r.warning) hint = r.warning
  else if (near) {
    if (p.speed > 0.08) hint = 'Stop here'
    else if (!bedroomAction(w, i)) hint = aim
    else if (task?.kind === 'shoes') hint = r.home?.steps ? 'Right shoe' : 'Left shoe'
    else if (task) hint = 'Keep still'
    else hint = touch ? 'Tap Get into bed' : 'Press E'
  } else if (h) {
    const z = p.z - h.z
    const pet = r.home?.pet
    if (pet && nearPet(p, h) && !pet.settled)
      hint = pet.ears > 0.35 ? 'Stop · ' + pets[i].name + ' hears you' : 'Pause for ' + pets[i].name
    else if (z < frontZ && r.done === 0) hint = touch ? 'Walk to the door' : 'W to approach'
    else if (z < frontZ + 0.4) hint = 'Step inside'
    else if (z < archZ && r.done === 2) hint = 'Go through the arch'
    else if (z < archZ + 1.62 && r.done === 2) hint = 'Dodge the train'
    else if (z < doorZ + 0.4 && r.done === 4) hint = 'Enter the bedroom'
    else if (p.speed > 0.08 && p.speed <= 1.56) hint = 'Avoid red toys'
  }
  return { head, tip: step + '/' + total + ' · ' + time + 's · ' + hint }
}

function build(fp: HTMLElement) {
  const panel = document.createElement('section')
  panel.id = 'sleepers'
  panel.innerHTML =
    '<p><strong>Wake risk</strong><small></small></p>' +
    '<div role="meter" aria-valuemin="0" aria-valuemax="100"><span></span><i><b></b></i><output></output></div>'.repeat(
      2,
    )
  const action = document.createElement('div')
  action.id = 'quietTask'
  action.innerHTML = `<div><b></b><i></i></div>
    <svg viewBox="0 0 140 76" aria-hidden="true">
      <path d="M12 66 A58 58 0 0 1 128 66" pathLength="100" stroke="#415975" stroke-width="13" fill="none"/>
      <path data-zone d="M12 66 A58 58 0 0 1 128 66" pathLength="100" stroke="#64e8ad" stroke-width="13" fill="none"/>
      <g data-hand>
        <path d="M70 66 H8 M16 66 V58 M24 66 V61" stroke="#ffdf83" stroke-width="4" stroke-linecap="round"/>
        <circle cx="70" cy="66" r="7" fill="#19334a" stroke="#ffdf83" stroke-width="4"/>
      </g>
    </svg><span></span>`
  const feedback = document.createElement('div')
  feedback.id = 'homeFeedback'
  feedback.setAttribute('role', 'status')
  const finish = document.createElement('div')
  finish.id = 'homeFinish'
  finish.innerHTML = '<strong>Home safe</strong><small>Everyone is still asleep</small>'
  byId('journey').insertAdjacentHTML('beforeend', '<div id="homeProgress" aria-hidden="true"></div>')
  const hint = document.createElement('div')
  hint.id = 'homeAdvice'
  hint.innerHTML = '<strong>Keep both asleep</strong>Stand still to calm them. At 100%, SWAT arrives.'
  fp.append(panel, action, feedback, finish, hint)
  return panel
}

export function bedroomHUD(w: World, i: number, touch: boolean, yaw: number) {
  const fp = byId('fp'),
    r = w.bedrooms?.[i],
    p = w.people[i]
  const inside = w.step === 'house' && p.inside && !!r
  fp.classList.toggle('bedroom', inside)
  fp.classList.toggle('settling', inside && !!r.home?.tuck)
  if (!inside || !r) return
  const panel = byId('sleepers') || build(fp)
  const h = homeAddress(w, i),
    watching = fp.classList.contains('watch')
  if (h && !watching) put(byId('where'), names[i] + ' / ' + h.address)
  byId('homeAdvice').hidden = watching || !h || r.done > 0 || dist(p, r.tasks[0]) < 3.25
  const progress = byId('homeProgress')
  if (progress.childElementCount !== r.tasks.length + 1)
    progress.innerHTML = '<i></i>'.repeat(r.tasks.length + 1)
  Array.from(progress.children).forEach(
    (el, j) => (el.className = j < r.done ? 'done' : j === r.done ? 'current' : ''),
  )
  const noise = p.speed > 1.56
  const still = p.speed < 0.08
  const soft = h && onRug(p, h)
  panel.classList.toggle('loud', noise && !soft)
  const pet = r.home?.pet
  const quietPet =
    h &&
    pet &&
    nearPet(p, h) &&
    (pet.settled ? 'Pet calm' : pet.stay > 0.1 ? 'Pet ' + Math.floor((100 * pet.stay) / petPause) + '%' : '')
  put(
    panel.querySelector('small')!,
    quietPet || (still ? 'Still' : soft ? 'On rug' : noise ? 'Loud' : 'Tiptoe'),
  )
  panel.querySelectorAll('div').forEach((row, j) => {
    const name = j ? 'Baby' : sleeperLabel(i)
    put(row.querySelector('span')!, name)
    const value = j ? r.baby : r.wife
    row.setAttribute('aria-label', name + ' wake risk')
    row.setAttribute('aria-valuenow', String(Math.floor(value)))
    row.classList.toggle('stirring', value >= 74)
    row.classList.toggle('restless', value >= 42 && value < 74)
    row.querySelector('b')!.style.width = value + '%'
    put(row.querySelector('output')!, Math.floor(value) + '%')
  })
  const task = r.tasks[r.done],
    timing = byId('quietTask')
  timing.hidden = watching || !bedroomAction(w, i)
  if (!timing.hidden) {
    const quietMargin = quietZone(r)
    const mode = task ? chores[task.kind].mode : 'sleep'
    const band = timing.querySelector('b')!
    timing.dataset.mode = mode
    timing.querySelector('div')!.hidden = !task || mode === 'release'
    if (mode === 'release') {
      const arc = timing.querySelector('[data-zone]')!
      arc.setAttribute('stroke-dasharray', quietMargin * 200 + ' 100')
      arc.setAttribute('stroke-dashoffset', String((quietMargin - task.mark) * 100))
      timing.querySelector('[data-hand]')!.setAttribute('transform', 'rotate(' + 180 * r.charge + ' 70 66)')
    }
    const linedUp = task && mode !== 'hold' && isQuiet(r)
    timing.classList.toggle('ready', !!linedUp)
    if (task) {
      band.style.left = (mode === 'hold' ? 0 : task.mark - quietMargin) * 100 + '%'
      band.style.width = (mode === 'hold' ? r.charge : quietMargin * 2) * 100 + '%'
      timing.querySelector('i')!.style.left = 100 * r.charge + '%'
    }
    const key = touch ? '' : ' ' + gameKeys.label('KeyE')
    const cue =
      mode === 'sleep'
        ? touch
          ? 'Tap Get into bed'
          : gameKeys.prompt('E  ·  Get into bed')
        : mode === 'hold'
          ? 'Hold' + key + ' until full'
          : mode === 'release'
            ? linedUp
              ? 'Release' + key + ' now'
              : 'Hold' + key + ' · release in green'
            : 'Tap' + key + (linedUp ? ' now' : ' in green')
    put(timing.querySelector('span')!, cue)
  }
  const feedback = byId('homeFeedback')
  const warning = r.warning
  const danger = warning.endsWith('!')
  feedback.hidden = !warning || !!r.home?.tuck
  feedback.classList.toggle('danger', danger)
  if (feedback.textContent !== warning) {
    put(feedback, warning)
    if (!watching && warning)
      sound(
        warning.endsWith('barked!')
          ? 'woof'
          : warning.endsWith('meowed!')
            ? 'mew'
            : danger
              ? 'clatter'
              : warning === 'Door open'
                ? 'door'
                : 'hit',
      )
  }
  const hush = r.home?.hush ?? 0
  feedback.classList.toggle('freeze', hush > 0)
  feedback.style.setProperty('--settled', 100 * (1 - Math.max(0, hush) / (r.home?.hushTime ?? 1.35)) + '%')
  const finish = byId('homeFinish')
  if (r.home?.tuck) {
    if (finish.hidden && !watching) sound('bed')
    finish.hidden = false
    finish.style.opacity = String(clamp((r.home.tuck - 0.35) * 2.5, 0, 1))
  } else finish.hidden = true
  drawMap(w, i, yaw)
}

function drawMap(w: World, i: number, yaw: number) {
  const r = w.bedrooms![i],
    p = w.people[i],
    h = homeAddress(w, i)
  const c = (byId('map') as HTMLCanvasElement).getContext('2d')!
  c.clearRect(0, 0, 300, 200)
  c.save()
  c.translate(150, 100)
  const x = h?.x ?? stopX(w.trip),
    z = h?.z ?? 0
  c.scale(-14, -14)
  c.translate(-x, -z + (h ? -clamp(p.z - z + 2.06, -28.8, -14.36) : 17.32))
  c.lineWidth = 0.16
  c.strokeStyle = '#b7c7d4'
  if (h && r.home) {
    c.fillStyle = '#233e52'
    c.fillRect(x - wall, z + frontZ, 2 * wall, -7.41 - frontZ)
    c.fillStyle = '#526a74'
    c.fillRect(x + h.front - 1, z - 35.2, 2, 6.9)
    c.fillStyle = '#326766'
    c.fillRect(
      x + h.front - frontRunner.width / 2,
      z + frontRunner.z - frontRunner.depth / 2,
      frontRunner.width,
      frontRunner.depth,
    )
    c.fillRect(x - runner.width / 2, z + runner.z - runner.depth / 2, runner.width, runner.depth)
    c.strokeRect(x - wall, z + frontZ, 2 * wall, -7.41 - frontZ)
    const passage = archPassage(h, r.home)
    for (const [mid, where, width, open] of [
      [h.front, frontZ, doorWidth, r.home.frontOpen],
      [passage.x, archZ, passage.width, 1],
      [h.door, doorZ, doorWidth, r.home.bedroomOpen],
    ]) {
      c.fillStyle = '#b7c7d4'
      c.fillRect(x - wall, z + where - 0.11, 2 * wall, 0.22)
      c.fillStyle = open < 0.9 ? '#ffc363' : '#233e52'
      c.fillRect(x + mid - width / 2, z + where - 0.16, width, 0.32)
    }
    c.fillStyle = '#8690a7'
    c.fillRect(x - 3.54, z + archZ + 0.96, 7.08, 0.14)
    const pet = r.home.pet
    if (pet) {
      c.save()
      c.translate(x + h.side * sofa.x, z + sofa.z)
      c.fillStyle = pet.settled ? '#78efc9' : pet.ears > 0.35 ? '#ff956e' : '#ffeac2'
      for (const [dx, dz, radius] of [
        [0, -0.12, 0.26],
        [-0.35, 0.12, 0.115],
        [0, 0.31, 0.13],
        [0.35, 0.12, 0.115],
      ]) {
        c.beginPath()
        c.arc(dx, dz, radius, 0, Math.PI * 2)
        c.fill()
      }
      if (nearPet(p, h) && !pet.settled) {
        const progress = pet.stay ? pet.stay / petPause : pet.ears
        c.strokeStyle = pet.stay ? '#78efc9' : '#ff9169'
        c.lineWidth = 0.106
        c.beginPath()
        c.arc(0, 0, 0.635, Math.PI / 2, Math.PI / 2 + 2 * Math.PI * progress)
        c.stroke()
      }
      c.restore()
    }
  } else c.strokeRect(x - 5.6, -23.35, 11.2, 12.3)
  const cot = crib(r, x)
  c.fillStyle = '#91afc9'
  c.fillRect(cot.x - 0.83, cot.z - 0.48, 1.66, 0.96)
  c.fillRect(x - 1.9, z - 11.6, 3.8, h ? 3.5 : 0.84)
  c.fillStyle = '#ff8066'
  for (const hazard of r.hazards) {
    const width = hazard.kind === 'board' ? 1.64 : 0.8
    c.fillRect(hazard.x - width / 2, hazard.z - 0.29, width, 0.58)
  }
  const q = bedroomTarget(w, i)
  c.strokeStyle = '#ffe67a'
  c.setLineDash([0.21, 0.25])
  c.beginPath()
  c.moveTo(p.x, p.z)
  c.lineTo(q.x, q.z)
  c.stroke()
  c.setLineDash([])
  c.fillStyle = '#ffdb4f'
  c.beginPath()
  c.arc(q.x, q.z, 0.48, 0, Math.PI * 2)
  c.fill()
  c.translate(p.x, p.z)
  c.rotate(yaw)
  c.fillStyle = '#75fce0'
  c.strokeStyle = '#123145'
  c.beginPath()
  c.moveTo(0, -0.88)
  c.lineTo(0.58, 0.52)
  c.lineTo(0, 0.35)
  c.lineTo(-0.58, 0.52)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}
