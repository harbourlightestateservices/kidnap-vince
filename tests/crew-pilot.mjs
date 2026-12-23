// Shared by full browser and mixed socket/browser nights. Playwright
// serialises this function into a dev page. It cannot access the server.
export async function install(route) {
  const assets = performance.getEntriesByType('resource')
  const lib = (file) => assets.find((a) => a.name.includes(file))?.name ?? file
  const { Controls } = await import(lib('/src/drive.ts'))
  const { Stage } = await import(lib('/src/stage.ts'))
  if (window.glProfiler || window.cityProfiler) {
    for (const [file,classname,methods] of [
      ['actors','Actor',['fit','animate']],
      ['getaway','TrafficView',['update']],
      ['patrol','Patrol',['update']],
      ['fleet','MotorPool',['update']],
      ['first-person-hands','WheelHands',['update']],
      ['world','Simulator',['enter','buildStreets','frame']],
      ['districts','Districts',['update']],
      ['equipment','Equipment',['update']],
      ['party','PartyView',['update']],
      ['drive','Controls',['display','set']],
    ]) {
      const ctor = (await import(lib('/src/'+file+'.ts')))[classname]
      for (const key of methods) {
        const original = ctor.prototype[key]
        if (!original) continue
        ctor.prototype[key] = function(...args) {
          const t = performance.now()
          const result = original.apply(this,args), took = Math.round(performance.now()-t)
          if(took>(window.cityProfiler?14:52))console.debug('Budget:',Math.round(t),'section',classname,key,this.streetSeason,this.active===true,took)
          return result
        }
      }
    }
  }
  const { cityControls, routeWatch } = await import('/tests/city-controls.ts')
  const { WalkBack } = await import('/shared/walkBack.ts')
  const { rideOption } = await import('/shared/fleet.ts')
  const { pizzaRound, slicePrice } = await import('/shared/commerce.ts')
  const { active } = await import('/shared/data.ts')

  const walk = new WalkBack()
  let control,
    stage,
    watch,
    step = '',
    last = performance.now(),
    frames = 0,
    sent = 0,
    stalls = 0,
    seen = 0,
    skipped = 0,
    measured = -1,
    stamped = 0,
    lastSent = 0,
    maxWait = 0
  let lastClock = 0,
    rewind = 0
  const pursuit = [],
    heavy = []
  let mirror = 0,
    gap = 0
  const { Mirror } = await import(lib('/src/mirror.ts'))
  const rear = Mirror.prototype.draw
  Mirror.prototype.draw = function (...args) {
    const start = performance.now()
    const result = rear.apply(this, args)
    mirror += performance.now() - start
    return result
  }
  const previous = Controls.prototype.set,
    draw = Stage.prototype.draw
  Controls.prototype.set = function (state, id) {
    if (state?.world) seen++
    control = this
    return previous.call(this, state, id)
  }
  let lastCamera, firstCity = false, firstSeatError
  const scenes = {}
  let previousScene = ''
  const record = (scene, gap, drawing) => {
    const stat = scenes[scene] ??= {
      frames: 0, switches: 0, internal: 0, draw: 0, opening: 0, over250: 0, over500: 0, ms: 0, max: 0
    }
    stat.frames++
    stat.max = Math.max(stat.max,Math.round(gap))
    if (previousScene !== scene) {
      stat.switches++
      stat.opening = Math.max(stat.opening, Math.round(gap))
    } else {
      stat.ms += Math.round(gap)
      stat.draw = Math.max(stat.draw,Math.round(drawing))
      stat.internal = Math.max(stat.internal, Math.round(gap))
      if (gap >= 250) stat.over250++
      if (gap >= 500) stat.over500++
    }
    previousScene = scene
  }

  Stage.prototype.draw = function (ts) {
    if(stage!==this){
      // Stage.cam is the menu camera. Track the actual submitted view,
      // including the city simulator and the different minigame cameras.
      const render=this.gl.render
      this.gl.render=function(scene, camera){
        if(camera?.isPerspectiveCamera)lastCamera=camera
        return render.call(this,scene,camera)
      }
    }
    stage = this
    if ((window.glProfiler || window.cityProfiler) && !window.profilingDraws) {
      window.profilingDraws = true
      const gl = stage.gl
      for (const fn of ['copyFramebufferToTexture','render','setViewport','setScissor','setScissorTest']){
        const original=gl[fn]
        gl[fn]=function(...args) {
          const start=performance.now()
          const value=original.apply(this,args)
          const dt=performance.now()-start
          if(dt>50)console.debug('Budget:',Math.round(performance.now()),fn,Math.round(dt))
          return value
        }
      }
      const submit = gl.renderBufferDirect
      gl.renderBufferDirect = function (cam, scene, geometry, material, mesh, ...rest) {
        const start = performance.now()
        const out = submit.call(this, cam, scene, geometry, material, mesh, ...rest)
        const dt = performance.now()-start
        if (dt>45) {
          const labels = []
          for (let n=mesh;n;n=n.parent) {
            const match = Object.entries(stage.first||{}).find(([,v])=>v===n||v?.root===n)
            if (match) labels.push(match[0])
            if (n.name) labels.push(n.name)
          }
          console.debug('Budget:', Math.round(performance.now()), 'submit', material.type, labels.join('.'),
            geometry.attributes.position?.count, mesh.type, geometry.type, mesh.count ?? 1,
            mesh.position.toArray().map(Math.round).join('/'), material.color?.getHexString(),
            material.map?.image?.width + 'x' + material.map?.image?.height,
            material.customProgramCacheKey().slice(0,60), Math.round(dt))
        }
        return out
      }
    }
    const start = performance.now()
    mirror = 0
    const result = draw.call(this, ts)
    frames++
    const then = performance.now(),
      delta = then - last
    const w = control?.state?.world
    if (w && control.state.phase === 'WORLD') {
      record([w.step, w.raid?.pursuit?.kind || w.raid?.mode || w.festival?.kind || (w.step==='activity' ? w.stop : '')].join('/'),delta,then-start)
    } else previousScene=''
    if (control?.state?.world && !firstCity && control.state.phase === 'WORLD') {
      firstCity = true
      const { van, people, ride } = control.state.world
      if (!ride && people[control.me].seat >= 0 && stage.first?.active) {
        const drawn = stage.first.vehicle.position
        firstSeatError = Math.hypot(drawn.x - van.x, drawn.z - van.z)
      }
      console.log('First city', control.me, Math.round(start), 'took', Math.round(then-start),
        'ms after', Math.round(start-last), 'ms, programs', stage.gl.info.programs?.length,
        'geo',stage.gl.info.memory.geometries, 'calls',stage.gl.info.render.calls)
    }
    if (control?.state?.world && control.state.world.raid) {
      gap = Math.max(gap, Math.round(delta))
      if (delta > 375) {
        heavy.push([
          Math.round(control.clock()),
          Math.round(delta),
          Math.round(then - start),
          Math.round(mirror),
          control.state.world.step,
          control.state.world.zone,
        ])
      }
    }
    last = then
    return result
  }
  // Use the same send method, clock and input cadence as a held button.
  Controls.prototype.flush = function () {
    const s = this.state
    if (!this.active() || !s?.world) return
    const i = this.me,
      w = s.world,
      p = w.people[i],
      now = this.clock()
    if (w.raid && measured === s.epoch) rewind = Math.max(rewind, lastClock - now)
    lastClock = now
    let pad = cityControls({ s, now }, i, ++this.seq, route)
    if (
      (w.step === 'meet' || w.step === 'return') &&
      !w.chase &&
      !w.raid &&
      !w.incident &&
      p.seat < 0 &&
      !p.ring
    ) {
      const seat = rideOption(w, i)
      if (seat) pad = { seq: this.seq, go: 0, steer: 0, yaw: p.yaw, pitch: 0, use: seat.id }
    }
    if (
      w.step === 'return' &&
      !w.raid &&
      !w.incident &&
      p.kart < 0 &&
      p.seat < 0 &&
      !p.ring &&
      !p.phone?.talk &&
      !['text0', 'answer'].includes(pad.use)
    ) {
      if (!walk.running) walk.start(w, i)
      const u = { seq: this.seq, go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch }
      walk.drive(w, i, u, now)
      if (walk.running) pad = u
    } else walk.cancel()
    if (i === 5 && w.chase && p.ring) pad.use = ''
    const offer = pizzaRound(s, i)
    if (
      offer &&
      !offer.bought &&
      s.sus >= 45 &&
      (s.players[i].cash ?? 0) >= slicePrice &&
      this.seq % 24 === i &&
      (!pad.use || pad.use === 'guide')
    )
      pad.use = offer.id
    watch = routeWatch(w, i, pad, now, watch)
    if (watch && now - watch.at > 24000) {
      console.log('Stall', JSON.stringify(watch))
      stalls++
      watch = undefined
      pad.use = 'reset'
      pad.hold = false
    }
    if (p.seat < 0 && p.kart < 0) {
      this.yaw = pad.yaw
      this.pitch = pad.pitch
    }
    if (!pad.use && (this.seq * 13 + i) % 71 === 0) {
      skipped++
      return
    }
    const wall = performance.now()
    if (lastSent && measured === s.epoch) {
      const between=Math.round(wall - lastSent)
      if(between>750&&between>maxWait)console.log('Input pause',i,w.step,Math.round(wall),Math.round(now),between)
      maxWait = Math.max(maxWait, between)
    }
    lastSent = wall
    measured = s.epoch
    if (w.raid && (wall - stamped > 450 || pad.use?.startsWith('ring:'))) {
      stamped = wall
      const r = w.raid
      pursuit.push([
        Math.round(now),
        Math.round(wall),
        pad.use,
        Math.round(w.van.x),
        Math.round(w.van.z),
        Math.round(w.van.speed),
        r.pursuit?.gap[i],
        Math.round(r.exposure[i]),
        p.ring && [p.ring.turn, p.ring.hits, p.ring.misses, Math.round(p.ring.center - now)],
      ])
    }
    this.send('control', pad)
    sent++
  }

  const tiny = document.createElement('canvas')
  tiny.width = 24
  tiny.height = 17
  const ctx = tiny.getContext('2d', { willReadFrequently: true })
  const count = (canvas) => {
    if (!canvas?.width || !canvas?.height) return -1
    ctx.clearRect(0, 0, 24, 17)
    ctx.drawImage(canvas, 0, 0, 24, 17)
    return new Set(new Uint32Array(ctx.getImageData(0, 0, 24, 17).data.buffer)).size
  }
  // For a measurement pass, do the same visual checks with one GPU read
  // at a time instead of forcing all six contexts to synchronise at once.
  let picture
  const sample=()=>{
    const started=performance.now()
    const colors=count(document.querySelector('#world')), overlay=count(document.querySelector('#festival canvas'))
    picture={colors,overlay,at:performance.now(),readback:Math.round(performance.now()-started)}
    return picture
  }
  // A synchronous getImageData across six independent WebGL contexts can
  // block the shared GPU process. Keep the same 24 by 17 colour check, but
  // let the GPU finish its copy before reading the pixels on the CPU.
  let pending = false, probes = 0
  const probe = () => {
    if (pending || !stage || stage.gl.getRenderTarget()) return
    const gl = stage.gl.getContext()
    const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight
    if (!width || !height || gl.isContextLost()) return
    const start = performance.now()
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf)
    gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height * 4, gl.STREAM_READ)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, 0)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    const issued = performance.now() - start
    pending = true
    const ready = () => {
      const status = gl.clientWaitSync(fence, 0, 0)
      if (status === gl.TIMEOUT_EXPIRED) return setTimeout(ready, 32)
      try {
        if (status === gl.WAIT_FAILED) throw Error('Picture read failed')
        const then = performance.now()
        const pixels = new Uint32Array(width * height)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf)
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
        const ids = new Set()
        for (let y=0; y<17; y++)
          for (let x=0; x<24; x++)
            ids.add(pixels[Math.floor((y+.5)*height/17)*width + Math.floor((x+.5)*width/24)])
        const overlay = count(document.querySelector('#festival canvas'))
        picture = { colors: ids.size, overlay, at: start, readback: Math.round(issued + performance.now()-then) }
        probes++
      } finally {
        gl.deleteSync(fence)
        gl.deleteBuffer(buf)
        pending = false
      }
    }
    setTimeout(ready, 32)
  }
  if(window.imageSlot!==undefined) {
    const schedule=()=>{
      const delay=1500-(Date.now()+1500-window.imageSlot*250)%1500
      setTimeout(()=>{
        if(stage)window.asyncRead ? probe() : sample()
        schedule()
      },delay)
    }
    schedule()
  }
  const classes = new Set(),
    trace = []
  let choice = -1
  setInterval(() => {
    const s = control?.state
    if (!s) return
    const w = s.world
    step = s.phase === 'WORLD' ? w?.step : s.phase
    if (step === 'DRAFT' && choice !== s.epoch) {
      const pick = document.querySelector('.draft.myPick button[data-wear]:not([disabled])')
      if (pick) {
        pick.click()
        choice = s.epoch
      }
    }
    if (w && s.phase === 'WORLD') {
      const key = [w.step, w.stop, w.raid?.mode || '', w.raid?.pursuit?.kind || ''].join('/')
      if (!classes.has(key)) {
        classes.add(key)
        trace.push([Math.round(control.clock()), key, frames, sent])
      }
    }
  }, 130)
  window.reportCrew = () => {
    const s = control?.state
    const w = s?.world
    const i = control?.me,
      q = w?.people[i]
    const cam = lastCamera ?? stage?.cam
    const n = stage?.gl?.info?.render
    const now = control?.clock() ?? 0
    if (!s) return { step: 'Loading', done: [], reconnect: !!document.querySelector('#reconnect button') }
    const stamped = window.asyncRead ? picture ?? {colors: -1, overlay: -1, at: 0, readback: 0} : window.imageSlot===undefined || !picture ? sample() : picture
    return {
      step,
      me: document.getElementById('ui').dataset.me,
      now: Math.round(now),
      stop: w?.stop,
      done: w?.city?.done ?? [],
      raid: w?.raid?.mode ?? '',
      kind: w?.raid?.pursuit?.kind ?? '',
      incident: w?.incident?.kind ?? (w?.incident ? 'active' : ''),
      van: w?.van && [w.van.x, w.van.z, w.van.speed, w.van.yaw].map((v) => Math.round(v * 100) / 100),
      arrived: w?.hunt?.parked,
      left: Math.round((w?.limit - now) / 1000),
      active: i >= 0 && active(s.players[i]),
      score: s.players.map((a) => a.total),
      home: s.players.map((a) => a.passed),
      caught: s.players.map((a) => a.caught),
      seat: q?.seat,
      x: Math.round(q?.x ?? 0),
      z: Math.round(q?.z ?? 0),
      frames,
      firstSeatError,
      scenes,
      hall:stage?.first?.karts?.length ?? 0,
      sent,
      seen,
      skipped,
      stalls,
      age: Math.round(performance.now() - last),
      alive: !stage?.gl.getContext().isContextLost(),
      cam: cam?.position.toArray().map((x) => Math.round(x * 10) / 10),
      probes, colors:stamped.colors, overlay:stamped.overlay, readback:stamped.readback,
      pictureAge:Math.round(performance.now()-stamped.at),
      calls: n?.calls,
      tri: n?.triangles,
      trace: trace.splice(0),
      pursuit: pursuit.splice(0),
      maxWait,
      rewind,
      heavy: heavy.splice(0),
      gap,
      title: document.querySelector('#task')?.textContent,
      notices: document.getElementById('notice')?.textContent?.slice(0, 50),
      recapped: !!document.querySelector('.recap'),
    }
  }
}
