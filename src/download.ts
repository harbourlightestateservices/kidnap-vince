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
 <a class="fileGame" download="Kidnap Vince.html" href="/solo-offline.html">Download solo game</a>
 <p>On desktop, open the HTML file in your browser. Saved nights stay in the browser that created them.</p>
 <button data-act="close" class="flat wide">Done</button></section></div>`
}
type Revision = { bytes:number; sha256:string }

async function currentRevision():Promise<Revision|undefined>{
  const abort=new AbortController()
  const timer=window.setTimeout(()=>abort.abort(),12000)
  try {
    const response=await fetch('/solo-version.json',{cache:'no-store',credentials:'omit',signal:abort.signal})
    if(!response.ok)return
    const meta=await response.json()
    if(Number.isSafeInteger(meta.bytes)&&meta.bytes>0&&/^[0-9a-f]{64}$/.test(meta.sha256))return meta
  }catch{}finally{clearTimeout(timer)}
}
async function installedRevision(){
  try{
    if(!canStore() || !(await caches.has('kvs-solo-v1')))return ''
    const cache=await caches.open('kvs-solo-v1')
    const installed=await cache.match('/solo-offline.html')
    return installed ? installed.headers.get('X-Solo-Revision') || 'legacy' : ''
  } catch {return ''}
}

let updateAvailable=false
export function updateLabel(){
  return updateAvailable?'Update':'Download'
}
function showRevision(available:boolean) {
  updateAvailable=available
  const label=document.getElementById('offlineLabel')
  if(label) label.textContent=updateLabel()
}
// Only check automatically when the player has explicitly kept a copy.
export async function checkRevision(){
  if(portable||!saved()||!navigator.onLine)return
  const [installed,meta]=await Promise.all([installedRevision(),currentRevision()])
  if(meta&&installed) showRevision(installed!==meta.sha256)
}

const size=(n:number)=>(n/1048576).toFixed(1)+' MB'
const progress=(message:string)=>{
  const note=document.getElementById('cacheNote')
  if(note)note.textContent=message
}
let writing=false
async function activeWorker(reg:ServiceWorkerRegistration){
 const worker=reg.installing||reg.waiting||reg.active
 if(!worker)throw Error('Installer unavailable')
 if(worker.state==='activated')return worker
 return await new Promise<ServiceWorker>((resolve,reject)=>{
  const finish=()=>{
    if(worker.state==='activated'){clear();resolve(worker)}
    else if(worker.state==='redundant'){ clear();reject(Error('Installer changed')) }
  }
  const timer=window.setTimeout(()=>{clear();reject(Error('Installer timed out'))},30000)
  const clear=()=>{clearTimeout(timer);worker.removeEventListener('statechange',finish)}
  worker.addEventListener('statechange',finish)
  finish()
 })
}

async function keepGame() {
  const reg=await navigator.serviceWorker.register('/night-worker.js',{scope:'/',updateViaCache:'none'})
  const worker=await activeWorker(reg)
  return new Promise<boolean>(resolve=>{
    const channel=new MessageChannel(),status=new MessageChannel()
    let timer=0
    const finish=(result:boolean)=>{
      clearTimeout(timer)
      channel.port1.close()
      status.port1.close()
      resolve(result)
    }
    const extend=()=>{
      clearTimeout(timer)
      timer=window.setTimeout(()=>finish(false),120000)
    }
    extend()
    status.port1.onmessage=({data})=>{
      extend()
      if(data.verifying)progress('Checking the complete download…')
      else if(data.total>0)progress('Saving '+size(data.loaded)+' of '+size(data.total)+'…')
    }
    channel.port1.onmessage=e=>finish(e.data===true)
    try {worker.postMessage('keep-solo',[channel.port2,status.port2])}
    catch {finish(false)}
  })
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
  const link=document.querySelector<HTMLAnchorElement>('.fileGame')
  const version=currentRevision()
  void version.then(meta=>{
    if(link && meta)link.textContent='Download solo game · '+size(meta.bytes)
  })
  if (!store) return
  const note = document.getElementById('cacheNote')!
  const instructions=note.textContent?.replace('Saved in this browser. ','')??''
  let touched=writing
  if(writing){
    store.disabled=true
    store.textContent='Saving game…'
    progress('Downloading the full solo game. Stay online for this step.')
  }
  void Promise.all([installedRevision(),version]).then(([have,meta])=>{
    if(!store.isConnected||touched)return
    const newer=!!(have&&meta&&have!==meta.sha256)
    if(meta)showRevision(newer)
    store.textContent=have?(newer?'Update offline copy':'Refresh offline copy'):'Save on this device'
    note.textContent=(newer?'A new version is available. ':have?
      (meta?'Your offline game is up to date. ':'Saved in this browser. '):'')+instructions
  })
  store.onclick=async()=>{
    if(writing||store.disabled)return
    touched=writing=true
    store.disabled=true
    store.textContent='Saving game…'
    progress('Downloading the full solo game. Stay online for this step.')
    let success=false
    try {success=await keepGame()} catch {}
    writing=false
    const current=document.getElementById('cacheGame') as HTMLButtonElement|null
    if(success){
      try {localStorage.setItem('kvs.offline','1')} catch{}
      showRevision(false)
      progress('Ready. Reopen this site offline to play solo. '+instructions)
      if(current){current.textContent='✓ Game saved'; current.disabled=true}
    }else{
      if(current){current.textContent='Try again';current.disabled=false}
      progress(await installedRevision() ?
        'Update interrupted. Your previous offline copy is still available.' :
        'Could not save. Check your connection and storage, or use the download below.')
    }
  }
}
