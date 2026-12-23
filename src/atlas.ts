import { optionalRound, rewardsFor } from '../shared/activity-perks'
import { albumRelief, photoFee, photoStops, photoTarget } from '../shared/album'
import { eventRecap } from '../shared/report'
import {sceneFor} from '../shared/stories'
import { streetFare } from '../shared/services'
import { acts, streetCorner } from '../shared/streetActs'
import { active, colors, names, type RoomState } from '../shared/data'
import {
  cityAim,
  cityPath,
  place,
  places,
  available,
  venueDistance,
  neighbourhood,
  precinct,
  type Place,
  type Category,
} from '../shared/city'
import { crossRoads, streets, summitZ, east, west } from '../shared/blocks'
import { vehicleOf } from '../shared/fleet'
import { roadZ, roadBlocks } from '../shared/road'
import { angle, clamp, dist, toward, venueHere, type Point, type World, type Driver } from '../shared/sim'
import type { Controls } from './drive'
import './atlas.css'

const $ = (id: string) => document.getElementById(id)!
const navy = '#0c2134'
const palette = {
  event: '#ffcf46',
  break: '#63e3c0',
  shop: '#ff98a0',
  job: '#b3e676',
  home: '#f6e4bd',
  rescue: '#8fbcff',
  civic: '#8fd5ff',
  sport: '#e7b3ff',
}
type Tab = 'event' | 'break' | 'shop' | 'job' | 'civic' | 'sport'
const groups: Record<Tab, string> = {
  event: 'Events',
  break: 'Breaks',
  shop: 'Shops',
  job: 'Jobs',
  sport: 'Sports',
  civic: 'City',
}
const mode = (q: Place): Tab => (q.kind === 'rescue' || q.kind === 'home' ? 'event' : q.kind)
const cash = (n?: number) => '$' + (n ?? 0)
const metres = (n: number) => (n > 1000 ? (n / 1000).toFixed(1) + ' km' : Math.round(n) + ' m')
const targetDistance = (p: Point, q: Place) => metres(venueDistance(p, q))
const chart = (w: World) =>
  !!w.city && !w.raid && !w.jail && !w.incident && !w.chase && ['road', 'return', 'meet'].includes(w.step)
export const atlasOpen = () => !!$('atlas')
const card = (q: Place) => '<span class="pin" style="--pin:' + palette[q.kind] + '">' + q.mark + '</span>'

export function onFootGPS(w: World, p: Driver) {
  if (!w.city || p.seat >= 0) return false
  const selected = place(w.city.pin)
  const nearby = (w.fleet ?? [w.van]).some((v) => dist(v, p) < 74)
  return !nearby || !!w.city.job || !['event', 'home'].includes(selected.kind) || dist(p, selected) < 33
}

export function cityGoal(w: World, p: Driver) {
  const q = venueHere(w, p)
  if (q) return { x: q.x, z: q.z }
  const destination = place(w.city!.pin)
  const job = w.city?.job
  if (job && job.target && job.to === destination.id && dist(job.target, p) < 46) return job.target
  if (p.seat < 0) {
    if (dist(p, destination) < 33) return destination
    if (onFootGPS(w, p)) return cityAim(p, destination, 21)
    return w.fleet!.reduce((a, b) => (dist(p, a) < dist(p, b) ? a : b))
  }
  const v = vehicleOf(w, p.seat)
  return Math.abs(v.x - destination.x) < 13 && Math.abs(v.z - destination.road) < 8
    ? destination
    : cityAim(v, destination, 13)
}
export function cityTip(w: World, p: Driver, yaw: number) {
  const ref = p.seat < 0 ? p : vehicleOf(w, p.seat)
  const q = place(w.city!.pin)
  if (dist(ref, q) < 18 && q.kind !== 'event')
    return (
      'Stop nearby • ' +
      (q.kind === 'break'
        ? 'Join the challenge'
        : q.kind === 'home'
          ? 'Head inside'
          : q.kind === 'rescue'
            ? 'Enter the jail'
            : 'Step out or interact')
    )
  const path = cityPath(ref, q, 48)
  let turn = 'Follow gold',
    prev: Point = ref,
    remaining = 0
  for (let j = 0; j < path.length; j++) {
    const a = path[j],
      d = angle(toward(prev, a) - yaw)
    if (Math.abs(d) > 1.04 && dist(prev, a) > 1.6) {
      turn =
        Math.abs(d) > 2.44
          ? 'Turn around'
          : (d < 0 ? 'Left' : 'Right') + (remaining < 8 ? ' here' : ' in ' + Math.round(remaining) + ' m')
      break
    }
    remaining += dist(prev, a)
    prev = a
  }
  return turn + ' · ' + targetDistance(ref, q)
}

function localRoad(c: CanvasRenderingContext2D, ref: Point, scale: number) {
  const stroke = (points: Point[], color: string, thick: number) => {
    c.beginPath()
    points.forEach((p) => c.lineTo(p.x, p.z))
    c.strokeStyle = color
    c.lineWidth = thick
    c.stroke()
  }
  const center = Math.round(ref.x)
  const strip = Array.from({ length: 81 }, (_, n) => {
    const x = center + (n - 40) * 2
    return { x, z: roadZ(x) }
  })
  for (const [width, color] of [
    [16, '#2d5663'],
    [12, '#567286'],
  ] as const) {
    stroke(strip, color, width)
    stroke(
      [
        { x: 0, z: 20 },
        { x: 0, z: -34 },
      ],
      color,
      width * 0.68,
    )
    for (const z of streets)
      stroke(
        [
          { x: west, z },
          { x: east, z },
        ],
        color,
        width,
      )
    for (const x of crossRoads)
      if (Math.abs(center - x) < 80)
        stroke(
          [
            { x, z: summitZ },
            { x, z: roadZ(x) },
          ],
          color,
          width,
        )
  }
  for (const q of roadBlocks) {
    c.fillStyle = '#ff7659'
    c.fillRect(q.x - 0.7, q.z - q.depth / 2, 1.4, q.depth)
  }
}
export function localChart(c: CanvasRenderingContext2D, w: World, p: Driver, t: Point) {
  const v = p.seat < 0 ? p : vehicleOf(w, p.seat)
  const scale = p.seat < 0 ? 3.9 : 2.43
  c.scale(scale, scale)
  c.translate(-v.x - (p.seat < 0 ? 0 : Math.sin(v.yaw) * 14), -v.z + (p.seat < 0 ? 0 : Math.cos(v.yaw) * 11))
  localRoad(c, v, scale)
  const pin = place(w.city!.pin)
  const line = w.step === 'road' ? cityPath(v, pin, 116) : [w.van]
  c.beginPath()
  c.moveTo(v.x, v.z)
  for (const q of line) c.lineTo(q.x, q.z)
  c.strokeStyle = '#092333'
  c.lineWidth = 2.6
  c.stroke()
  c.strokeStyle = '#ffd144'
  c.lineWidth = 1.6
  c.stroke()
  const dot = (q: Point, color: string, r: number) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(q.x, q.z, r, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = navy
    c.lineWidth = 0.55
    c.stroke()
  }
  for (const q of places) {
    if (dist(q, v) > 94 || !available(w, q.id)) continue
    dot(q, palette[q.kind], q.id === pin.id ? 4.4 : 3.5)
    c.font = '900 4.4px "Barlow Condensed",sans-serif'
    c.fillStyle = navy
    c.textAlign = 'center'
    c.fillText(q.mark, q.x, q.z + 1.4)
  }
  const goal = w.city?.job?.target
  if (goal) dot(goal, palette.job, 3)
  for (const car of w.traffic || []) dot(car, '#95aec2', 1)
  for (const a of w.fleet!) dot(a, '#ffeed6', 1.6)
  for (const a of w.people) if (a.seat < 0 && a !== p) dot(a, '#78c5fc', 1.02)
  if (w.step === 'road' && dist(v, t) > 12) dot(t, '#ffdc60', 1.44)
}
interface Marker extends Point {
  id: number
}
function drawChart(canvas: HTMLCanvasElement, s: RoomState, me: number, selected: number, tab: Tab) {
  const world = s.world!,
    city = world.city!,
    ref = world.people[me] ?? world.van
  const marks: Marker[] = []
  const { width: w, height: h } = canvas.getBoundingClientRect()
  const ratio = Math.min(2, devicePixelRatio || 1)
  if (!w || !h) return marks
  canvas.width = Math.ceil(w * ratio)
  canvas.height = Math.ceil(h * ratio)
  const c = canvas.getContext('2d')!
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  const x = (m: number) => 19 + (w - 38) * ((m + 20) / 1860)
  const y = (n: number) => 16 + (h - 39) * ((n + 822) / 846)
  const pos = (p: Point) => [x(p.x), y(p.z)] as const
  const line = (pts: Point[], color: string, width: number) => {
    c.beginPath()
    for (const p of pts) c.lineTo(...pos(p))
    c.lineWidth = width
    c.strokeStyle = color
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.stroke()
  }
  function dot(px: number, py: number, r: number, fill: string) {
    c.fillStyle = fill
    c.beginPath()
    c.arc(px, py, r, 0, Math.PI * 2)
    c.fill()
  }
  c.fillStyle = '#16465a'
  c.fillRect(0, 0, w, h)
  const coast = Array.from({ length: 149 }, (_, i) => ({ x: i * 13 - 32, z: roadZ(i * 13 - 32) + 22 }))
  c.beginPath()
  c.moveTo(0, 0)
  coast.forEach((p) => c.lineTo(...pos(p)))
  c.lineTo(w, 0)
  c.closePath()
  c.fillStyle = '#1b3445'
  c.fill()
  c.save()
  c.clip()
  for (let j = 0; j < 22; j++) {
    for (let k = 0; k < 32; k++) {
      const left = x(k * 60 - 30),
        top = y(-845 + j * 41)
      c.fillStyle =
        j < 4
          ? ['#567775', '#3f6667', '#4a7470'][(j * 5 + k) % 3]
          : (k * 3 + j * 13) % 11 < 2
            ? '#214b47'
            : (k + 3 * j) % 4 === 0
              ? '#2e4654'
              : '#243f50'
      c.fillRect(left, top, w / 35, h / 23.8)
    }
  }
  c.restore()
  line(coast, '#256e7b', 5)
  const roads = [
    coast.map((p) => ({ ...p, z: p.z - 22 })),
    ...streets.map((z) => [
      { x: west, z },
      { x: east, z },
    ]),
    ...crossRoads.map((x) => [
      { x, z: summitZ },
      { x, z: roadZ(x) },
    ]),
    [
      { x: 0, z: 6 },
      { x: 0, z: -34 },
    ],
  ]
  for (const width of [8, 5]) for (const road of roads) line(road, width === 8 ? '#102937' : '#627984', width)
  const next = place(selected)
  line([ref, ...cityPath(ref, next)], '#fff3cd', 4)
  line([ref, ...cityPath(ref, next)], '#ffbe38', 2)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  if (w > 420) {
    c.fillStyle = '#b3d7da'
    c.font = '800 10px "Nunito Sans"'
    for (const [j, area] of ['GONDOLA VILLAGE', 'GULL MOUNTAIN', 'SUMMIT DRIVE'].entries())
      c.fillText(area, w * (0.18 + j * 0.32), 11, w * 0.26)
    c.fillStyle = '#b2dbe2'
    c.fillText('H A R B O U R', w * 0.52, h - 10)
  }
  for (const q of [...places].sort((a, b) => Number(a.id === selected) - Number(b.id === selected))) {
    if (mode(q) !== tab && q.id !== selected && q.id !== precinct) continue
    if (q.kind === 'home' && !available(world, 9)) continue
    const px = x(q.x),
      py = y(q.z) + (q.z > q.road ? 5 : -5) + (q.id === precinct ? 19 : 0)
    const r = q.id === selected ? 13 : w > 440 ? 10 : 8
    const open = available(world, q.id)
    if (q.id === precinct) {
      c.beginPath()
      c.moveTo(px, py)
      c.lineTo(px, y(q.road))
      c.strokeStyle = palette.rescue
      c.lineWidth = 2
      c.stroke()
    }
    marks.push({ x: px, z: py, id: q.id })
    if (q.id === selected) dot(px, py, r + 4, '#fff8e0')
    dot(px, py, r + 1.65, navy)
    dot(px, py, r, open ? palette[q.kind] : '#516573')
    c.fillStyle = open ? navy : '#effbee'
    c.font = '900 ' + r * 1.06 + 'px "Barlow Condensed",sans-serif'
    c.fillText(open ? q.mark : '✓', px, py + 1)
  }
  for (const p of world.people) if (dist(p, ref) > 8) dot(x(p.x), y(p.z), 3, '#dffff5')
  const [rx, ry] = pos(ref)
  dot(rx, ry, 8, '#071d28')
  dot(rx, ry, 6, '#4cebd1')
  dot(rx, ry, 2.5, '#f1fff6')
  return marks
}

export class Atlas {
  selected = 0
  tab: Tab = 'event'
  private token = ''
  private mapped = 0
  private photo = false
  private marks: Marker[] = []
  private controller: Controls
  constructor(c: Controls) {
    this.controller = c
  }
  private draw() {
    const c = this.controller,
      s = c.state!,
      w = s.world!,
      city = w.city!,
      p = w.people[c.me] || w.van
    const panel = $('atlas')
    if (!panel) return
    const tabs = Object.entries(groups)
    const results = places
      .filter((q) => mode(q) === this.tab && (q.id !== 9 || available(w, 9)))
      .sort(
        (a, b) =>
          Number(!available(w, a.id)) - Number(!available(w, b.id)) ||
          Number(b.id === 9) - Number(a.id === 9) ||
          venueDistance(p, a) - venueDistance(p, b),
      )
    const chosen = place(this.selected)
    const album=photoStops(w)
    const credit=city.album?.[this.selected]
    const count=album.filter(id=>city.album?.[id]!==undefined).length
    const can = this.photo ? credit===undefined && !city.guests?.[c.me] && !city.acts?.[c.me] : available(w, this.selected)
    const free =
      p.seat < 0 &&
      w.step === 'road' &&
      !city.guests?.[c.me] &&
      !city.acts?.[c.me] &&
      !p.ring &&
      p.phone?.state !== 'visit'
    const fare = free && !this.photo && can && dist(p, chosen) >= 25 ? streetFare(p, chosen.id) : 0
    const personal = city.personalPins?.[c.me] !== undefined
    const token = [
      w.step,
      personal,
      fare,
      city.crewPin,
      this.tab,
      city.pin,
      this.selected,
      s.players[c.me]?.cash,
      JSON.stringify(city.votes),
      city.done,
      city.visited,
      this.photo,
      count,
    ].join('/')
    if (this.token !== token) {
      this.token = token
      $('atlas-title').textContent = neighbourhood(p.x, p.z)
      $('atlas-balance').textContent = cash(s.players[c.me]?.cash)
      $('atlas-count').textContent = city.done.length + ' / ' + city.target + ' events'
      $('atlas-filters').innerHTML = tabs
        .map(
          ([k, label]) =>
            '<button type="button" data-tab="' +
            k +
            '" aria-pressed="' +
            (k === this.tab) +
            '">' +
            label +
            '</button>',
        )
        .join('')
      const list = $('atlas-list'),
        scroll = list.scrollTop
      const photos = this.tab!=='job'?'':album.map(id=>{
        const q=place(id),j=city.album?.[id]
        return '<button type="button" data-album="'+id+'" aria-pressed="'+(this.photo&&this.selected===id)+'">'+
          '<span class="pin" style="--pin:#61e0d1"><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/></svg></span>'+
          '<span><b>'+q.name+'</b><small>'+(j===undefined?'Wedding album · $'+photoFee:'Taken by '+names[j])+'</small></span>'+
          '<strong>'+(j!==undefined?'Done':photoTarget(w,c.me)?.id===id?'GPS':targetDistance(p,q))+'</strong></button>'
      }).join('')
      list.innerHTML = photos + results
        .map((q) => {
          const votes = s.players.flatMap((a, i) =>
            a.online && active(a) && city.votes[i] === q.id ? [names[i]] : [],
          )
          return (
            '<button type="button" data-venue="' +
            q.id +
            '" aria-pressed="' +
            (!this.photo && q.id === this.selected) +
            '">' +
            card(q) +
            '<span><b>' +
            q.game +
            '</b><small>' +
            (votes.length ? votes.join(', ') : q.name + ' · ' + q.area) +
            '</small></span><strong>' +
            (city.pin === q.id ? 'GPS' : !available(w, q.id) ? 'Done' : targetDistance(p, q)) +
            '</strong></button>'
          )
        })
        .join('')
      list.scrollTop = scroll
      const online = s.players.filter((a) => a.online && active(a)).length
      const button = this.photo ? (credit!==undefined?'Photo saved':!can?'Leave venue first':'Set photo GPS') : !can
        ? 'Completed'
        : online > 1 && (chosen.kind === 'event' || chosen.kind === 'home')
          ? 'Vote for stop'
          : online > 1
            ? 'Set my GPS'
            : city.pin === chosen.id
              ? 'Follow GPS'
              : 'Set GPS'
      const votes = s.players.flatMap((a, i) =>
        a.online && active(a) && city.votes[i] !== undefined
          ? [a.id + ' → ' + place(city.votes[i]).game]
          : [],
      )
      const text = this.photo ?
        'Wedding album · '+count+'/3 · Complete all three together or solo for −'+albumRelief+' Group Sus' : city.job
        ? (city.job.kind===6 ? sceneFor(city.job.code).title : place(city.job.from).name) +
          ' → ' +
          place(city.job.to).name +
          ' · ' +
          Math.ceil(city.job.ms / 1000) +
          's left' + (city.job.kind===6 ? ' · '+sceneFor(city.job.code).clues[city.job.code%3] : '')
        : votes.join('   •   ') ||
          (online > 1
            ? 'Vote on events. Optional stops get personal directions.'
            : 'Drive to any open venue. You can change course at any time.')
      const who = acts.find((_, idx) => streetCorner(w, idx).venue === chosen.id)
      const podium = eventRecap(city, chosen.id, c.me)
      const bonus = optionalRound(chosen) ? rewardsFor(chosen.id,city.scores?.[chosen.id]?.[c.me],s.players[c.me]?.safetyPass).brief : ''
      const local = who ? ' Nearby • ' + who.name + ' · ' + who.role : ''
      const back = personal ? '<button type="button" id="crew-route">Crew GPS</button>' : ''
      const cab = fare
        ? '<button type="button" id="atlas-hail" ' +
          ((s.players[c.me].cash ?? 0) < fare ? 'disabled' : '') +
          '>Taxi · $' +
          fare +
          '</button>'
        : ''
      $('atlas-detail').innerHTML =
        '<div>' +
        card(chosen) +
        '<b>' +
        chosen.name +
        '</b><strong>' +
        targetDistance(p, chosen) +
        '</strong></div><p>' +
        (this.photo?(credit===undefined?'On foot, face the sign from across the street. Snap for $'+photoFee+' and −1 visibility.':names[credit]+' took this photo for the wedding.'):(podium || bonus || chosen.note + local)) +
        '</p><footer>' +
        back +
        cab +
        '<button type="button" id="atlas-set" ' +
        (can && c.active() ? '' : 'disabled') +
        '>' +
        button +
        '  →</button></footer>'
      $('atlas-votes').textContent = text
    }
    this.marks = drawChart($('atlas-canvas') as HTMLCanvasElement, s, c.me, this.selected, this.tab)
  }
  close() {
    if (!atlasOpen()) return
    $('atlas').remove()
    this.controller.release()
    $('map')?.focus({ preventScroll: true })
  }
  toggle() {
    if (atlasOpen()) {
      this.close()
      return
    }
    const { state: s, me } = this.controller,
      w = s?.world
    if (!w || !chart(w) || !w.city || !s?.players[me] || !active(s.players[me])) return
    this.controller.release()
    if (document.pointerLockElement) document.exitPointerLock()
    const root = document.createElement('div')
    root.id = 'atlas'
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-label', 'City map')
    root.innerHTML =
      '<article><div class="atlas-top"><div><small>City guide</small><h2 id="atlas-title"></h2></div><b id="atlas-count"></b><b id="atlas-balance"></b><button id="atlas-close" aria-label="Close map">×</button></div>' +
      '<section><canvas id="atlas-canvas" aria-label="City routes and destinations"></canvas><div id="atlas-votes"></div></section>' +
      '<div class="atlas-menu"><div id="atlas-filters"></div><div id="atlas-list"></div></div><div id="atlas-detail"></div></article>'
    document.body.appendChild(root)
    this.selected = w.city.pin
    this.photo = photoTarget(w,me)?.id===this.selected
    this.tab = this.photo?'job':mode(place(this.selected))
    this.token = ''
    const select = (id: number, reveal = false, photo=false) => {
      this.selected = id
      this.photo = photo
      this.tab = photo?'job':mode(place(id))
      this.draw()
      if (reveal)
        $('atlas-list')
          .querySelector<HTMLElement>('[data-'+(photo?'album':'venue')+'="' + id + '"]')
          ?.scrollIntoView({ block: 'nearest' })
    }
    root.addEventListener('click', (e) => {
      const el = e.target as HTMLElement,
        button = el.closest('button')
      if (el === root || button?.id === 'atlas-close') {
        this.close()
        return
      }
      if (button?.id === 'atlas-hail') {
        this.controller.act('visit:hail:' + this.selected)
        this.close()
        return
      }
      if (button?.id === 'crew-route') {
        this.controller.act('route:crew')
        this.close()
        return
      }
      if (button?.id === 'atlas-set') {
        this.controller.act((this.photo?'route:photo:':'route:') + this.selected)
        this.close()
        return
      }
      if(button?.dataset.album) {
        select(+button.dataset.album,false,true)
        return
      }
      if (button?.dataset.tab) {
        const tab = button.dataset.tab as Tab,
          ref = w.people[me]
        const q = places
          .filter((q) => mode(q) === tab && (q.id !== 9 || available(w, 9)))
          .sort(
            (a, b) =>
              +available(w, b.id) - +available(w, a.id) || venueDistance(ref, a) - venueDistance(ref, b),
          )[0]
        select(q.id, true)
        if(tab==='job')$('atlas-list').scrollTop=0
        return
      }
      if (button?.dataset.venue) {
        select(+button.dataset.venue)
        return
      }
      if (el.id === 'atlas-canvas') {
        const r = el.getBoundingClientRect(),
          p = { x: e.clientX - r.left, z: e.clientY - r.top }
        const hit = [...this.marks].sort((a, b) => dist(a, p) - dist(b, p))[0]
        if (hit && dist(hit, p) < 28) select(hit.id, true)
      }
    })
    select(this.selected, true,this.photo)
    $('atlas-close').focus({ preventScroll: true })
  }
  update() {
    const c = this.controller,
      s = c.state,
      w = s?.world
    if (!w || !s || !$('fp') || !$('map')) {
      this.close()
      return
    }
    const enabled = chart(w) && c.active()
    $('fp').classList.toggle('atlas-available', enabled)
    const target = $('map')
    if (!enabled) {
      this.close()
      target.tabIndex = -1
      return
    }
    if (!target.hasAttribute('aria-keyshortcuts')) {
      target.setAttribute('aria-keyshortcuts', 'M')
      target.setAttribute('role', 'button')
      target.setAttribute('aria-label', 'City map · M')
      target.title = 'Choose a destination (M)'
      target.onclick = () => this.toggle()
      target.onkeydown = (e) => {
        if (e.code === 'Enter') {
          e.preventDefault()
          this.toggle()
        }
      }
    }
    target.tabIndex = 0
    if (atlasOpen()) {
      if (w.people[c.me].phone?.state === 'call' || w.people[c.me].ring) this.close()
      else if (performance.now() - this.mapped > 250) {
        this.mapped = performance.now()
        this.draw()
      }
    }
  }
}
