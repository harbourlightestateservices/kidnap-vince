import type { Body } from '../shared/sim'
import { keys } from './bindings'

export function roadReadout(car: Body | undefined, repairable: boolean, touch: boolean, layout = keys) {
  if (!car) return
  if (car.repair) {
    const progress = Math.floor(car.repair * 100)
    return { tone: 'repair', status: 'Repairing ' + progress + '%', fill: progress / 100 }
  }
  const slide = car.slide || 0
  if ((car.drift || 0) > 0.2 && Math.abs(slide) > 1.25) {
    // Countersteering matches the sign of lateral speed in the tyre solver.
    const key = touch ? '' : layout.label(slide < 0 ? 'KeyA' : 'KeyD') + ' · '
    const hint = slide < 0 ? 'Steer left' : 'Steer right'
    return {
      tone: 'drift',
      status: 'Drifting' + (repairable ? '\n' + key + hint : ''),
      fill: Math.min(1, Math.round(Math.abs(slide) * 20) / 100),
    }
  }
  if (!car.damage) return
  const key = touch ? 'Brake' : layout.label('Space')
  return {
    tone: car.damage >= 60 ? 'critical' : 'damage',
    status: car.damage + '% damage' + (repairable ? '\nHold ' + key + ' 3s' : ''),
    fill: car.damage / 100,
  }
}

/** Append one compact condition line without moving a live touch target. */
export function condition(gauge: HTMLElement, car: Body | undefined, repairable: boolean, touch: boolean) {
  const display = roadReadout(car, repairable, touch)
  if (!display) {
    if (gauge.dataset.wear) {
      delete gauge.dataset.wear
      delete gauge.dataset.readout
      gauge.removeAttribute('aria-label')
      gauge.removeAttribute('role')
      gauge.removeAttribute('aria-live')
      gauge.style.removeProperty('--condition')
    }
    return
  }
  const { status, tone, fill } = display
  const accessible =
    gauge.textContent + ' · ' + status.replace('\n', tone === 'drift' ? ' · ' : ' · Stop and ')
  if (gauge.style.getPropertyValue('--condition') !== String(fill))
    gauge.style.setProperty('--condition', String(fill))
  if (gauge.dataset.wear !== tone) gauge.dataset.wear = tone
  if (gauge.dataset.readout !== status) {
    gauge.dataset.readout = status
    gauge.setAttribute('role', 'status')
    gauge.setAttribute('aria-live', 'off')
  }
  if (gauge.getAttribute('aria-label') !== accessible) gauge.setAttribute('aria-label', accessible)
}
