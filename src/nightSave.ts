import type { SaveInfo, Bookmark } from '../server/bookmark'

type LocalSave = SaveInfo & { data: Bookmark }
type RoomSave = SaveInfo & { data: string }
export type RecordOfPlay = (LocalSave | RoomSave) & { savedAt: number; room: string }
const file = (solo: boolean) => 'kvs.night.' + (solo ? 'solo' : 'host')
export function latest(solo: boolean): RecordOfPlay | undefined {
  try {
    const record = JSON.parse(localStorage.getItem(file(solo)) ?? 'null')
    if (
      !record ||
      !Number.isFinite(record.events) ||
      ![3, 6, 11].includes(record.total) ||
      !record.data ||
      typeof record.data !== (solo ? 'object' : 'string') ||
      !Number.isFinite(record.savedAt)
    )
      return
    return record
  } catch {
    return
  }
}
export function storeRun(save: LocalSave | RoomSave, room: string) {
  try {
    localStorage.setItem(
      file(typeof save.data !== 'string'),
      JSON.stringify({ ...save, savedAt: Date.now(), room }),
    )
    return true
  } catch {
    return false
  }
}
export function finishRun(solo: boolean, room: string) {
  if (latest(solo)?.room !== room) return
  try {
    localStorage.removeItem(file(solo))
  } catch {}
}
export function resumeButton(solo: boolean) {
  const save = latest(solo)
  if (!save) return ''
  const label = save.events === save.total ? 'Head home' : save.events + '/' + save.total + ' events'
  const when = new Date(save.savedAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `<button type="button" data-act="resume" class="continueNight">
    <b>Continue · ${label}</b><small>${when} · ${solo ? 'Saved on this device' : 'New private code'}</small></button>`
}
