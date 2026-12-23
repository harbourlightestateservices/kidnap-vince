import { names, type RoomState } from '../shared/data'
import { cheerDuration, cheerGap, eligibleViews, followed, mayCheer } from '../shared/gallery'
import './gallery.css'
export class Gallery {
  chosen = -1
  private until = 0
  private root?: HTMLElement
  private banner?: HTMLElement

  reset() {
    this.chosen = -1
    this.until = 0
    this.root = undefined
    this.banner = undefined
  }
  subject(s: RoomState, me: number) {
    return followed(s, me, this.chosen)
  }
  cycle(s: RoomState, me: number, step: number) {
    const live = eligibleViews(s)
    if (!live.length) return
    const j = live.indexOf(this.subject(s, me))
    this.chosen = live[(live.length + j + step) % live.length]
  }
  draw(s: RoomState, me: number, now: number, watching: boolean) {
    const fp = document.getElementById('fp')
    if (!fp) return
    const shout = s.cheer
    const cheering = shout && now < shout.at + cheerDuration
    if (cheering && (shout.to === me || watching)) {
      if (!this.banner?.isConnected) {
        this.banner = document.createElement('div')
        this.banner.id = 'encourage'
        this.banner.role = 'status'
        fp.append(this.banner)
      }
      const text =
        (names[shout.from] || 'A spectator') +
        ' is cheering for ' +
        (me === shout.to ? 'you' : names[shout.to]) +
        '!'
      if (this.banner.textContent !== text) this.banner.textContent = text
      this.banner.hidden = false
      if (shout.from === me) this.until = shout.at + cheerGap
    } else if (this.banner && !this.banner.hidden) this.banner.hidden = true
    if (
      !watching ||
      s.lesson ||
      s.practicing ||
      !s.world ||
      ['places', 'prizes', 'morning'].includes(s.world.step) ||
      !s.players.some((p) => !p.caught && !p.passed)
    ) {
      if (this.root && !this.root.hidden) this.root.hidden = true
      return
    }
    if (!this.root?.isConnected) {
      this.root = document.createElement('div')
      this.root.id = 'audience'
      this.root.setAttribute('role', 'group')
      this.root.setAttribute('aria-label', 'Spectator controls')
      this.root.innerHTML = `<button data-watch="-1" aria-label="Previous character">‹</button>
   <span aria-live="polite"><small></small><b></b></span>
   <button data-watch="1" aria-label="Next character">›</button><button data-cheer>Cheer</button>`
      fp.append(this.root)
      if (document.pointerLockElement) document.exitPointerLock()
    }
    const bar = this.root
    if (bar.hidden) bar.hidden = false
    const person = this.subject(s, me)
    const group = s.world.festival?.kind === 'brawl'
    const identity = person + '/' + group + '/' + eligibleViews(s).length + '/' + me
    if (bar.dataset.id !== identity) {
      bar.dataset.id = identity
      const only = eligibleViews(s).length === 1
      for (const b of bar.querySelectorAll<HTMLButtonElement>('[data-watch]')) b.disabled = only
      bar.querySelector('small')!.textContent = group ? 'Cheer for' : 'Watching'
      bar.querySelector('b')!.textContent = names[person]
      const button = bar.querySelector<HTMLButtonElement>('[data-cheer]')!
      button.dataset.cheer = names[person]
      button.setAttribute('aria-label', 'Cheer for ' + names[person])
      button.hidden = !mayCheer(s, me, person)
    }
    const cheer = bar.querySelector<HTMLButtonElement>('[data-cheer]')!
    if (!cheer.hidden) {
      const wait = Math.max(0, this.until - now, cheering ? shout.at + cheerDuration - now : 0)
      const text = wait ? Math.ceil(wait / 1000) + ' s' : 'Cheer'
      if (cheer.textContent !== text) cheer.textContent = text
      if (cheer.disabled !== !!wait) cheer.disabled = !!wait
    }
  }
}
