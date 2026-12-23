import { boardNames } from '../../shared/festival/tabletop-rules'
import { keys as gameKeys } from '../bindings'
import { goalLine, guideMove, publicMove } from './tabletop-guide'
import { layout, tableMessage } from './tabletop-hud'
import type { TableCursor } from './tabletop-input'
import type { Frame, Spot } from './tabletop-room'

// Native controls give dense roads and tiny rafts a full-size alternative.
// They use exactly the same cursor and serial checks as the canvas.
export class TableControls {
  private group = document.createElement('div')
  private status = document.createElement('div')
  private buttons: HTMLButtonElement[]
  private frame!: Frame
  private spots: Spot[] = []
  private pending?: number
  private serial = -1
  private signature = ''

  constructor(
    private cursor: TableCursor,
    canvas: HTMLCanvasElement,
  ) {
    this.group.setAttribute('role', 'group')
    this.group.setAttribute('aria-label', 'Board game moves')
    this.group.style.cssText =
      'position:absolute;z-index:1;grid-template-columns:minmax(44px,1fr) minmax(44px,1.5fr) minmax(44px,1fr);gap:5px'
    this.status.dataset.boardStatus = ''
    this.status.setAttribute('role', 'status')
    this.status.setAttribute('aria-atomic', 'true')
    this.status.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'
    this.buttons = ['KeyQ', 'Enter', 'KeyE'].map((key) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.style.cssText =
        'min-width:44px;min-height:44px;padding:0;touch-action:none;box-shadow:0 2px #061421aa;border-radius:12px;border:1px solid #9abcbf;transform:none;background:#102638;color:#fff7de;font:900 18px "Barlow Condensed",sans-serif'
      const activate = () => {
        const preview = key === 'Enter' && this.cursor.selected < 0
        this.cursor.key(this.frame, this.spots, preview ? 'KeyE' : key)
      }
      b.onpointerdown = (e) => {
        if (e.button !== 0 || this.pending !== undefined || this.cursor.held) return
        this.pending = e.pointerId
        b.setPointerCapture(e.pointerId)
      }
      b.onpointerup = (e) => {
        if (this.pending !== e.pointerId) return
        this.pending = undefined
        const box = b.getBoundingClientRect()
        if (
          e.clientX >= box.left &&
          e.clientX <= box.right &&
          e.clientY >= box.top &&
          e.clientY <= box.bottom
        )
          activate()
      }
      b.onpointercancel = b.onlostpointercapture = (e) => {
        if (e.pointerId === this.pending) this.pending = undefined
      }
      b.onkeydown = (e) => {
        if (e.repeat && (e.key === 'Enter' || e.code === 'Space')) e.preventDefault()
      }
      b.onclick = (e) => {
        // Pointer activation already happened on release. Keep native
        // keyboard and assistive technology activation.
        if (!e.detail) activate()
      }
      this.group.append(b)
      return b
    })
    canvas.parentElement?.append(this.group, this.status)
  }

  cancel() {
    this.pending = undefined
  }
  get held() {
    return this.pending !== undefined
  }

  update(f: Frame, spots: Spot[]) {
    this.frame = f
    this.spots = spots
    const d = f.event.data
    const { selected, held } = this.cursor
    const invalid = this.cursor.invalid(f)
    const live = this.cursor.active(f)
    if (!live || d.serial !== this.serial || held) this.cancel()
    this.serial = d.serial
    const signature = [
      f.w,
      f.h,
      f.touch,
      gameKeys.revision,
      d.phase,
      d.serial,
      d.votes[f.me],
      selected,
      held,
      invalid,
      live,
      d.order,
    ].join('|')
    if (signature === this.signature) return
    this.cancel()
    this.signature = signature
    const { x, y, w, h } = layout(f).buttons
    this.group.style.display = live || (d.phase === 'vote' && f.me >= 0) ? 'grid' : 'none'
    this.group.style.width = w + 'px'
    this.group.style.height = h + 'px'
    this.group.style.left = x - w / 2 + 'px'
    this.group.style.bottom = f.h - y - h / 2 + 'px'
    for (const button of this.buttons) button.disabled = !live || held
    const [back, play, next] = this.buttons
    const hints = w >= 210 && !f.touch
    back.textContent = hints ? gameKeys.prompt('◀ Q') : '◀'
    next.textContent = hints ? gameKeys.prompt('E ▶') : '▶'
    back.setAttribute('aria-label', 'Previous legal move')
    next.setAttribute('aria-label', 'Next legal move')
    back.setAttribute('aria-keyshortcuts', gameKeys.label('KeyQ'))
    next.setAttribute('aria-keyshortcuts', gameKeys.label('KeyE'))
    play.setAttribute('aria-keyshortcuts', 'Enter')
    const board = d.board
    const move = guideMove(d, selected)
    const target = move ? [move.location, move.title].filter(Boolean).join(', ') : boardNames[selected]
    const verb = board?.kind === 'Match Catch' ? 'Flip' : !board && d.order.length > 1 ? 'Vote' : 'Play'
    play.textContent = target ? verb : w < 192 ? 'View' : 'Preview'
    play.style.background = target ? '#ffce45' : '#5cf0c9'
    play.style.color = '#102437'
    play.setAttribute('aria-label', target ? verb + ' ' + target : 'Preview first legal move')
    if (!board) {
      const vote = boardNames[d.votes[f.me]]
      this.status.textContent = target
        ? verb + ' ' + target
        : vote
          ? 'Voted for ' + vote
          : 'Pick a game. ' + boardNames.map((title, k) => k + 1 + ' ' + title).join('. ')
      return
    }
    const message = tableMessage(f, selected, held, invalid)
    const goal = live && !move ? goalLine(d, f.me) : ''
    const played = !move && publicMove(d)
    if (played && board.kind === 'Match Catch') {
      this.status.textContent = [message.title, played, d.phase === 'show' && message.tip]
        .filter(Boolean)
        .join('. ')
      return
    }
    this.status.textContent = [
      board.kind,
      move?.location,
      message.title,
      played,
      message.tip,
      message.sub,
      goal,
    ]
      .filter(Boolean)
      .join('. ')
  }

  dispose() {
    this.group.remove()
    this.status.remove()
  }
}
