import {keyGroups,keys,persistKeys} from './bindings'
import './key-editor.css'

export function editorMarkup() {
  return `<div class="dimmer"><section class="sheet modal keyEditor" role="dialog" aria-modal="true" aria-labelledby="keyTitle">
    <div class="space"><h2 id="keyTitle">Keyboard</h2><button class="yellow" data-act="backSettings">Done</button></div>
    <p id="keyMessage" role="status">Choose a control and press a key. Using a key twice swaps the controls.</p>
    <div class="bindingsList">
    ${keyGroups.map(([title,group])=>`<h3>${title}</h3><div class="bindingGroup">${Object.entries(group).map(([code,label])=>
      `<button data-bind="${code}" aria-pressed="false"><span>${label}</span><kbd>${keys.label(code)}</kbd></button>`).join('')}</div>`).join('')}
    <p>The arrow keys still move you. Bag slots use 1–4. Press Esc to cancel an edit.</p>
    </div>
    <button data-act="resetBindings" class="blue">Restore default keys</button>
  </section></div>`
}

function message(text:string) {
  const output=document.getElementById('keyMessage')
  if(output)output.textContent=text
}
function selection(next?:HTMLButtonElement) {
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-bind]')) {
    button.setAttribute('aria-pressed',String(button===next))
    button.querySelector('kbd')!.textContent=button===next?'…':keys.label(button.dataset.bind!)
  }
}
export function editKeys(button:HTMLButtonElement) {
  if (button.dataset.act==='resetBindings') {
    keys.reset()
    persistKeys()
    selection()
    message('Default keyboard controls restored.')
    return true
  }
  if (!button.dataset.bind) return false
  selection(button)
  message('Press a letter, Space, Shift or a punctuation key. Esc cancels.')
  return true
}

export function keyboardEditor(overlay:HTMLElement,back:()=>void) {
  window.addEventListener('keydown',event=>{
    if(!overlay.querySelector('.keyEditor')) return
    const current=overlay.querySelector<HTMLElement>('[data-bind][aria-pressed=true]')
    if(!current && event.key!=='Escape')return
    if(event.key==='Tab') {
      selection()
      message('Choose a control to edit.')
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if(event.repeat)return
    if(!current)return back()
    if(event.key==='Escape'){
      selection()
      message('Key left unchanged.')
      return
    }
    const code=event.code==='ShiftRight'?'ShiftLeft':event.code
    const action=current.dataset.bind!
    const other=keys.action(code)
    if(event.ctrlKey||event.metaKey||event.altKey||!keys.rebind(action,code)){
      message('That key is reserved. Try a letter, Space, Shift or punctuation.')
      return
    }
    selection()
    persistKeys()
    const swap=other!==action && overlay.querySelector('[data-bind="'+other+'"] span')?.textContent
    message(current.querySelector('span')!.textContent+' · '+keys.label(action)+
      (swap?'   /   '+swap+' · '+keys.label(other):''))
  },true)
}
