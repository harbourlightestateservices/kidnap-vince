import * as T from 'three'
import { imaginedRaid, intox, canImagine, lostCount, buzzReading } from '../shared/buzz'
import { clamp, pavement, pi, type World } from '../shared/sim'
import { prefs } from './audio'
import { group, box, ball } from './art'
import { prop } from './venues'
import { StreetPerson } from './street-people'
import './buzz.css'

const byId = (id: string) => document.getElementById(id)!
export function buzzHUD(w: World, i: number, now: number) {
  const p = w.people[i],
    b = p?.buzz,
    fp = byId('fp')
  let meter = byId('buzz')
  if (!meter) {
    byId('stats').insertAdjacentHTML(
      'beforeend',
      '<div id="buzz" role="meter" aria-label="Intoxication" aria-valuemin="0" aria-valuemax="100"><b></b><span></span><i></i></div>',
    )
    meter = byId('buzz')
    fp.insertAdjacentHTML('beforeend', '<div id="buzzAlert" hidden></div>')
  }
  meter.hidden = !p
  const k = p ? intox(p) : 0,
    value = p ? buzzReading(p, now, i) : 0,
    hazy = p && lostCount(p) && !b?.blackout && !b?.heroUntil
  const stunned = b?.blackout || b?.frozen || 0
  const heroLeft = (b?.heroUntil || 0) - now
  const hero = heroLeft > 0
  const title =
    stunned > now
      ? b?.blackout
        ? 'Blackout'
        : 'Frozen'
      : hero
        ? 'Hero Trip'
        : b?.spores
          ? 'Trip ' + (b.doses || 0) + '/3'
          : k
            ? hazy
              ? 'Hazy'
              : 'Buzz'
            : 'Sober'
  const count =
    stunned > now
      ? Math.ceil((stunned - now) / 1000) + 's'
      : hero
        ? Math.ceil(heroLeft / 1000) + 's · MAX'
        : hazy
          ? '≈ ' + value + '%'
          : b
            ? b.units + '💧 · ' + value + '%'
            : '0%'
  const state = title + count + value + (b?.spores ? 'trip' : '')
  if (meter.dataset.state !== state) {
    meter.dataset.state = state
    meter.setAttribute('aria-valuenow', String(value))
    meter.setAttribute(
      'aria-valuetext',
      hazy
        ? title + ' · unreliable estimate around ' + value + '%'
        : stunned > now || hero
          ? title + ' · ' + count
          : title + ' · ' + value + '% · ' + (b?.units || 0) + ' waters to sober up',
    )
    meter.querySelector('b')!.textContent = title
    meter.querySelector('span')!.textContent = count
    meter.style.setProperty(
      '--tint',
      stunned > now || value >= 80 ? '#ff8274' : b?.spores ? '#dfacff' : k ? '#ffcf63' : '#74e9cf',
    )
    meter.style.setProperty('--fill', value + '%')
    const canvas = byId('world')
    fp.classList.toggle('spores', !!b?.spores)
    fp.classList.toggle('heroTrip', hero)
    fp.classList.toggle('blackout', !!b?.blackout)
    fp.classList.toggle('impaired', !!k)
    fp.style.setProperty('--buzz', String(k))
    canvas.style.setProperty(
      '--buzzFilter',
      (b?.spores ? 'hue-rotate(' + Math.min(12, b.spores) * 14 + 'deg) ' : 'sepia(' + k * 0.46 + ') ') +
        'saturate(' +
        (1 + k * (hero ? 2.6 : b?.spores ? 2 : 0.68)) +
        ') brightness(' +
        (1 - k * k * 0.29) +
        ') blur(' +
        Math.max(0, (k - 0.43) * 2.8) +
        'px)',
    )
  }
  const alarm = byId('buzzAlert')
  const raid = b?.vision === 'patrol' ? imaginedRaid(w, i, now).raid : undefined
  let line = ''
  if (stunned > now) line = title + ' · ' + count
  else if (raid && raid !== w.raid) {
    line =
      now < raid.searchAt
        ? 'SWAT incoming · get down'
        : raid.hidden[i]
          ? 'Hidden · stay down'
          : 'SWAT · ' + Math.round(raid.exposure[i]) + '% spotted · crouch!'
  }
  if (alarm.textContent !== line) alarm.textContent = line
  alarm.hidden = !line
}

function patient(scene: T.Scene) {
  const actor = new StreetPerson('walker', 2)
  const root = group(scene),
    cross = group(root)
  root.add(actor.root)
  for (const angle of [0, pi / 2]) box(cross, 0xff5558, 0, 0, 0, 0.31, 0.108, 0.05).rotation.z = angle
  // Pivot a prone pedestrian about the hips as they sit up.
  actor.root.position.y = 0.19
  actor.hips.position.y = 0
  actor.root.children.forEach((o) => {
    if (o !== actor.hips) o.visible = false
  })
  return { root, actor, cross }
}
export class Visions {
  private rescue?: ReturnType<typeof patient>
  private spores?: T.Group
  constructor(
    private scene: T.Scene,
    private camera: T.Camera,
  ) {}
  update(w: World, i: number, now: number) {
    const p = w.people[i],
      b = p?.buzz
    if (this.rescue) this.rescue.root.visible = false
    if (this.spores) this.spores.visible = false
    if (!b?.spores) return
    // A persistent, private visual even on a boat, during a real raid, or
    // whenever the current scene has no loose items to disguise.
    if (!this.spores) {
      this.spores = group(this.camera)
      for (let n = 0; n < 6; n++) {
        const g = group(this.spores)
        prop(g, 31)
        for (let j = 0; j < 4; j++)
          ball(
            g,
            j % 2 ? 0xf4dc52 : 0x6afcef,
            0.19 * Math.sin(j * 3),
            -0.23 - j * 0.09,
            0.14 * Math.cos(j * 3),
            0.026,
          )
      }
    }
    this.spores.visible = true
    const time = prefs.motion ? 0 : now * (b.heroUntil ? 0.00088 : 0.00043)
    this.spores.children.forEach((o, n) => {
      const phase = (time * 0.21 + n / 6) % 1,
        wave = Math.sin(pi * phase)
      o.position.set((n % 2 ? 1 : -1) * (0.49 + 0.18 * Math.sin(n + time)), phase * 1.3 - 0.65, -1.05)
      o.rotation.set(0.19 * Math.sin(time + n), time + n, 0.52 * Math.sin(n - time))
      o.scale.setScalar(wave * (b.heroUntil ? 1.45 : 1) * (0.07 + 0.012 * Math.min(12, b.spores)))
    })
    const q = b.phantom
    if (!q || !canImagine(w, p)) return
    const age = q.revived === undefined ? 0 : (now - q.revived) / 1000
    if (age > 3.5) return
    const { root, actor, cross } = (this.rescue ??= patient(this.scene))
    root.visible = true
    root.position.set(q.x, pavement(q) ? 0.14 : 0, q.z)
    root.rotation.y = -q.yaw
    const sit = clamp(age / 0.91, 0, 1),
      rise = clamp((age - 0.91) / 0.86, 0, 1)
    actor.pose(time * 3, 0, sit)
    actor.hips.position.y = 0
    actor.root.position.y = 0.19 + 0.81 * rise
    actor.torso.rotation.x = -pi * 0.5 * (1 - sit) + 0.28 * Math.sin(rise * pi)
    actor.thighs.forEach((thigh, j) => {
      thigh.rotation.x = -pi * 0.5 * (1 - rise)
      actor.shins[j].rotation.x = 1.4 * Math.sin(rise * pi)
    })
    cross.visible = !q.revived
    cross.position.set(0, 0.91 + 0.064 * Math.sin(time * 7), 0)
    cross.lookAt(this.camera.position)
    root.scale.setScalar(1 - clamp((age - 2.94) / 0.56, 0, 1))
  }
}
