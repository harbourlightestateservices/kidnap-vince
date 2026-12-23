import { names } from '../shared/data'
import './boarding.css'

export function loadingMeter() {
  const count = Math.min(Number(document.body.dataset.models) || 0, names.length)
  return (
    '<div class="crewProgress" role="status"><span>Boarding the crew · ' +
    count +
    ' / ' +
    names.length +
    '</span><progress aria-label="Crew ready" max="' +
    names.length +
    '" value="' +
    count +
    '"></progress></div>'
  )
}

export function crewProgress(count: number) {
  for (const elem of document.querySelectorAll<HTMLElement>('.crewProgress')) {
    elem.querySelector('span')!.textContent = 'Boarding the crew · ' + count + ' / ' + names.length
    elem.querySelector('progress')!.value = count
  }
}

// Keep the harbour illustration if the browser cannot even create a context.
// Starting a room here would use up a seat behind a frozen view.
export function graphicsHelp(root: HTMLElement, room: string) {
  const shell = root.querySelector<HTMLElement>('#harbourStart')
  if (!shell || shell.querySelector('#graphicsHelp')) return
  const web = /^https?:$/.test(location.protocol)
  shell.querySelector('a')?.remove()
  shell.querySelector('[role=status]')?.remove()
  const panel = document.createElement('section')
  panel.id = 'graphicsHelp'
  panel.innerHTML =
    '<h2 role="alert">The 3D view couldn’t start</h2>' +
    '<p>This game needs WebGL 2. Close other games and try again, or open ' +
    (web ? 'this link' : 'this file') +
    ' in a browser with graphics acceleration on.</p>' +
    '<button class="yellow" type="button">Try again</button>' +
    (web ? '<button type="button" class="blue">Copy link</button>' : '') +
    '<div role="status"></div>'
  shell.append(panel)
  const [retry, copy] = panel.querySelectorAll('button')
  retry.onclick = () => location.reload()
  if (!copy) return
  const invite = new URL(location.pathname, location.origin)
  if (room) invite.searchParams.set('room', room)
  const message = panel.querySelector<HTMLElement>('[role=status]')!
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(invite.href)
      message.textContent = 'Link copied'
    } catch {
      const link = document.createElement('input')
      link.value = invite.href
      link.readOnly = true
      link.setAttribute('aria-label', 'Game link')
      message.replaceChildren(link)
      link.select()
    }
  }
}

// Separate from the network overlay. A phone may lose both at once.
let timer: number | undefined
export function screenRecovery(ready: boolean, solo: boolean, booting: boolean) {
  const old = document.getElementById('screenRecovery')
  if (ready) {
    window.clearTimeout(timer)
    old?.remove()
    return
  }
  if (old && old.dataset.boot === String(booting)) return
  window.clearTimeout(timer)
  old?.remove()
  const curtain = document.createElement('div')
  curtain.id = 'screenRecovery'
  curtain.dataset.boot = String(booting)
  curtain.setAttribute('role', 'status')
  const title = booting ? 'Getting ready' : 'Restoring your view'
  const note = solo ? 'Solo play is paused.' : 'The room stays live while your screen recovers.'
  curtain.innerHTML =
    '<div><b>' +
    title +
    '</b>' +
    (booting ? loadingMeter() : '') +
    '<span class="recoveryNote">' +
    note +
    '</span></div>'
  document.body.append(curtain)
  timer = window.setTimeout(() => {
    const button = document.createElement('button')
    button.textContent = 'Reload game'
    button.className = 'yellow'
    button.onclick = () => window.location.reload()
    curtain.firstElementChild?.append(button)
    const note = curtain.querySelector('.recoveryNote')!
    note.textContent = solo
      ? 'Still waiting? Reload to return to the menu. Any saved night stays on this device.'
      : 'Reload to try reconnecting to your seat.'
  }, 15000)
}
