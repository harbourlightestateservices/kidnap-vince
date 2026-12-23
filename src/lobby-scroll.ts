// Slim phones can show the entire roster with no hint of the settings
// underneath it. Keep both destinations reachable from the persistent footer.
let watch: ResizeObserver | undefined

export function moreOptions(ui: HTMLElement) {
  watch?.disconnect()
  watch = undefined
  const pane = ui.querySelector<HTMLElement>('.lobbyScroll')
  const jump = ui.querySelector<HTMLButtonElement>('[data-act=jumpOptions]')
  if (!pane || !jump) return
  const options = pane.querySelector<HTMLElement>('.nightModes, .resumeBrief')
  if (!options) return
  const offset = () => {
    const from = options.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop
    return Math.min(Math.max(from - 3, 0), pane.scrollHeight - pane.clientHeight)
  }
  let target = 0
  const update = () => {
    const back = pane.scrollTop + 2 >= target
    if (jump.dataset.back === String(back)) return
    jump.dataset.back = String(back)
    jump.textContent = back ? 'Crew ↑' : 'Setup ↓'
    jump.setAttribute('aria-label', back ? 'Crew ↑, return to the roster' : 'Setup ↓, show game options')
  }
  const resize = () => {
    target = offset()
    jump.hidden = target < 3
    update()
  }
  jump.onclick = (event) => {
    const back = pane.scrollTop + 2 >= target
    pane.scrollTop = back ? 0 : target
    if (event.detail === 0) {
      const group = back ? pane.querySelector('.crew') : options
      const choice = group?.querySelector<HTMLElement>('button[aria-pressed=true]:enabled,button:enabled')
      choice?.focus({ preventScroll: true })
    }
    update()
  }
  pane.addEventListener('scroll', update, { passive: true })
  if (typeof ResizeObserver !== 'undefined') {
    watch = new ResizeObserver(resize)
    watch.observe(pane)
    for (const row of pane.children) watch.observe(row)
  }
  resize()
}
