// This suite only uses a fake microphone and the local test server.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const url=new URL(process.env.BASE||'http://127.0.0.1:4765/')
assert.equal(url.hostname,'127.0.0.1')
const browser=await chromium.launch({
  executablePath:process.env.CHROME_EXE || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling','--disable-renderer-backgrounding'],
})
const errors=[]
const folder='.tmp/voice'
await mkdir(folder,{recursive:true})
const act=(p,id)=>p.click('[data-act="'+id+'"]')
async function open(code=''){
  const p=await browser.newPage({viewport:code?{width:375,height:667}:{width:1200,height:740},hasTouch:!!code,isMobile:!!code})
  p.setDefaultTimeout(50000)
  await p.addInitScript(()=>{
    localStorage.setItem('kvs.settings', JSON.stringify({low:true,music:0,voices:0}))
    const media=navigator.mediaDevices
    const gum=media.getUserMedia.bind(media)
    window.requested=0
    media.getUserMedia=async opts=>{
      window.requested++
      window.testMic=await gum(opts)
      return window.testMic
    }
    window.connections=[]
    const RTC=window.RTCPeerConnection
    window.RTCPeerConnection=class extends RTC {
      constructor(config){
        super({...config,iceServers:[]})
        connections.push(this)
      }
    }
  })
  p.on('pageerror',e=>{if(!e.stack?.includes('/@vite/client'))errors.push(e.message)})
  await p.goto(url.href+(code?'?room='+code:''),{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>document.body.dataset.models==='6')
  if(!code)await p.click('[data-go=host]')
  await p.fill('#nick',code?'Riley':'Jess')
  await act(p,'enter')
  await p.waitForSelector('#roomcode')
  assert.equal(await p.evaluate(()=>window.requested),0)
  return p
}
try {
  const a=await open()
  const b=await open(await a.textContent('#roomcode'))
  for(const p of [a,b]){
    await p.locator('[data-act=crewRoom]').click({timeout:6500})
    assert.equal(await p.evaluate(()=>window.requested),0)
    await p.click('[data-mic=join]')
    await p.waitForSelector('[data-mic=mute]')
  }
  for(const p of [a,b]){
    await p.waitForFunction(()=>window.connections.some(pc=>pc.connectionState==='connected'&&pc.getReceivers().some(r=>r.track.kind==='audio'&&!r.track.muted)))
    await p.waitForFunction(async()=>{
      const stats=await connections.at(-1).getStats()
      return [...stats.values()].some(row=>row.type==='inbound-rtp'&&row.bytesReceived>0)
    })
    await p.screenshot({path:folder+'/'+(p===a?'host':'guest')+'.jpg'})
    await p.click('[data-mic=mute]')
    assert.equal(await p.evaluate(()=>testMic.getAudioTracks()[0].enabled),false)
    await p.click('[data-mic=unmute]')
    assert.equal(await p.evaluate(()=>testMic.getAudioTracks()[0].enabled),true)
  }
  await b.click('[data-mic=off]')
  assert.equal(await b.evaluate(()=>testMic.active),false)
  await a.click('[data-manage=lock]')
  await b.waitForSelector('[data-doors=locked]')
  await a.click('[data-handoff=Dominic]')
  await a.click('[data-confirm=handoff]')
  await b.waitForSelector('[data-remove=Brandon]')
  await b.click('[data-remove=Brandon]')
  await b.click('[data-confirm=remove]')
  await a.waitForFunction(()=>!testMic.active)
  await a.waitForSelector('[data-go=host]')
  assert.deepEqual(errors,[])
  console.log('Private rooms, real WebRTC audio packets both ways on fake inputs, mute, disconnect, lock, handoff and removal passed')
} catch(err){
  for (const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries()){
    console.log('Page',i,await p.evaluate(()=>[document.body.innerText.slice(-440),window.connections?.map(c=>[c.connectionState,c.signalingState])]).catch(()=>'?'))
    await p.screenshot({path:folder+'/fail-'+i+'.jpg',timeout:8000}).catch(()=>{})
  }
  console.log(errors)
  throw err
} finally {await browser.close()}
