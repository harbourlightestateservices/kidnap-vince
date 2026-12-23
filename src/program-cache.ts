interface Program {
  getUniforms():unknown
  getAttributes():unknown
}
function idle(f:()=>void) {
  if (typeof requestIdleCallback==='function') requestIdleCallback(f,{timeout:130})
  else window.setTimeout(f,18)
}

// Three can defer uniform and attribute discovery until the very first
// rendered frame, even after an asynchronous compile completes. Finish just
// each new batch in spare time. Never reuse a program after context loss.
export function finishPrograms<T extends Program>(
  prior: Set<T>, live: ()=> T[], schedule: (fn:()=>void)=>void = idle,
  now: ()=>number = ()=>performance.now(), done?: ()=>void,
) {
  const pending=live().filter(p=>!prior.has(p))
  let i=0
  function tick() {
    const current=live()
    if (!current.length) return done?.()
    const start=now()
    while(i<pending.length && now()-start<3) {
      const p=pending[i++]
      if (!current.includes(p)) continue
      p.getUniforms()
      p.getAttributes()
    }
    if (i<pending.length) schedule(tick)
    else done?.()
  }
  if (pending.length) schedule(tick)
  else done?.()
}
