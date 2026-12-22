import { portable } from './assets'

interface InstallInvite extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: string }>
}
let invitation: InstallInvite | undefined
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  invitation = e as InstallInvite
  const button = document.getElementById('addGame')
  if (button) button.hidden = false
})
const canStore = () => window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
const saved = () => {
  try {
    return !!localStorage.getItem('kvs.offline')
  } catch {
    return false
  }
}
export function downloadSheet() {
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instructions = ios
    ? 'In Safari, tap Share, then Add to Home Screen.'
    : 'Use your browser’s Install or Add to Home Screen option for a shortcut.'
  return `<div class="dimmer"><section class="sheet modal downloads" role="dialog" aria-modal="true" aria-labelledby="keepTitle">
 <div class="downloadMark"><img width="68" height="68" src="/crew-192.png" alt=""><div><small>KIDNAP VINCE</small><h2 id="keepTitle">Play offline</h2></div></div>
 <p>Play solo with the crew, all 11 events and the whole city. Online lobbies need internet.</p>
 ${
   canStore()
     ? `<button class="yellow wide" id="cacheGame">${saved() ? 'Update offline copy' : 'Save on this device'}</button>
 <button class="blue wide" id="addGame" ${invitation ? '' : 'hidden'}>Install app</button>
 <p id="cacheNote" role="status">${saved() ? 'Saved in this browser. ' : ''}${instructions}</p>`
     : ''
 }
 <a class="fileGame" download="Kidnap Vince.html" href="/solo-offline.html">Download solo game · ~20 MB</a>
 <p>On desktop, open the HTML file in your browser. Saved nights stay in the browser that created them.</p>
 <button data-act="close" class="flat wide">Done</button></section></div>`
}
export function connectDownload() {
  if (portable) return
  const store = document.getElementById('cacheGame') as HTMLButtonElement | null
  const add = document.getElementById('addGame')
  if (add)
    add.onclick = async () => {
      if (!invitation) return
      const request = invitation
      invitation = undefined
      try {
        await request.prompt()
        await request.userChoice
      } finally {
        add.hidden = true
      }
    }
  if (!store) return
  const note = document.getElementById('cacheNote')!
  const original = note.textContent
  store.onclick = async () => {
    if (store.disabled) return
    store.disabled = true
    store.textContent = 'Saving game…'
    note.textContent = 'Downloading the full solo game. Stay online for this step.'
    try {
      await navigator.serviceWorker.register('/night-worker.js', { scope: '/' })
      const worker = (await navigator.serviceWorker.ready).active
      if (!worker) throw Error()
      const ok = await new Promise<boolean>((resolve) => {
        const channel = new MessageChannel()
        const timeout = setTimeout(() => resolve(false), 120000)
        channel.port1.onmessage = (e) => {
          clearTimeout(timeout)
          channel.port1.close()
          resolve(e.data === true)
        }
        worker.postMessage('keep-solo', [channel.port2])
      })
      if (!ok) throw Error()
      try {
        localStorage.setItem('kvs.offline', '1')
      } catch {}
      note.textContent =
        'Ready. Reopen this site offline to play solo. ' +
        (original ?? '').replace('Saved in this browser. ', '')
      store.textContent = '✓ Game saved'
    } catch {
      store.disabled = false
      store.textContent = 'Try again'
      note.textContent =
        'Could not save in this browser. Check your connection and storage, or use the download below.'
    }
  }
}
