// Keep focus in whichever sheet is actually visible. The roster and controls
// underneath it can be replaced by network snapshots while a dialog is open.
export function handleDialogs(overlay:HTMLElement,under:HTMLElement){
  let restore:HTMLElement|null=null
  let action=''
  let active:HTMLElement|null=null
  const targets=()=>active ? [...active.querySelectorAll<HTMLElement>(
    'a[href], summary, input:enabled, select:enabled, textarea:enabled, button:enabled, [tabindex]:not([tabindex="-1"])',
  )].filter(el=>el.getClientRects().length&&!el.closest('[hidden],[inert]')) : []
  const sync=()=>{
    const modal=overlay.querySelector<HTMLElement>('[role=dialog],.sheet,.photoView')
    if(active===modal)return
    if(!modal) {
      under.inert=false
      const el=restore?.isConnected?restore:action?under.querySelector<HTMLElement>('[data-act="'+action+'"]'):null
      el?.focus({preventScroll:true})
      active=restore=null
      action=''
      return
    }
    if(!active) {
      const previous=document.activeElement
      restore=previous instanceof HTMLElement && !overlay.contains(previous) ? previous : null
      // Keyboard navigation returns to its launcher. A click on an in-game
      // toolbar should return Space / Enter to the rider, shooter or driver.
      if (restore?.closest('#fp, #festival') && !restore.matches(':focus-visible')) restore=null
      action=restore?.dataset.act || ''
      under.inert=true
    }
    active=modal
    modal.setAttribute('role','dialog')
    modal.setAttribute('aria-modal','true')
    if(!modal.hasAttribute('aria-label')&&!modal.hasAttribute('aria-labelledby'))
      modal.setAttribute('aria-label',modal.querySelector('h2,h3')?.textContent||'Game options')
    if(!modal.contains(document.activeElement)){
      modal.tabIndex=-1
      ;(modal.querySelector<HTMLElement>('[autofocus]')||targets()[0]||modal).focus({preventScroll:true})
    }
  }
  new MutationObserver(sync).observe(overlay,{childList:true})
  document.addEventListener('keydown',event=>{
    if(event.key!=='Tab'||!active)return
    const list=targets(),index=list.indexOf(document.activeElement as HTMLElement)
    if(index<0 || (event.shiftKey ? index===0 : index===list.length-1)){
      event.preventDefault()
      ;((event.shiftKey?list.at(-1):list[0])||active).focus()
    }
  })
}
