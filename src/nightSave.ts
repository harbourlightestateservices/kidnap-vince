import { readable, type SaveInfo, type Bookmark } from '../server/bookmark'

type LocalSave = SaveInfo & { data: Bookmark }
type RoomSave = SaveInfo & { data: string }
export type RecordOfPlay = (LocalSave | RoomSave) & { savedAt: number; room: string }
const file = (solo: boolean) => 'kvs.night.' + (solo ? 'solo' : 'host')
function intact(record: RecordOfPlay, solo: boolean) {
  if (!record || !Number.isInteger(record.events) || record.events < 0 ||
      ![3, 6, 11].includes(record.total) || record.events > record.total ||
      !Number.isFinite(record.savedAt) || typeof record.room !== 'string') return false
  if (!solo) return typeof record.data === 'string' && /^[a-zA-Z0-9_-]{60,48000}$/.test(record.data)
  return typeof record.data === 'object' && readable(record.data) &&
    record.data.state.world!.city!.done.length === record.events &&
    record.data.state.world!.city!.target === record.total
}
function fromDisk(solo: boolean, previous=false): RecordOfPlay | undefined {
  try {
    const record=JSON.parse(localStorage.getItem(file(solo)+(previous?'.previous':''))??'null')
    if(intact(record,solo))return record
  } catch {}
}
export function latest(solo: boolean) {
  return fromDisk(solo) ?? fromDisk(solo,true)
}
// Only the room server can verify a signed save. If it rejects a body
// which parsed locally, never silently switch to a different game.
export function previousHosted(current: RecordOfPlay) {
  const backup = fromDisk(false, true)
  if (backup && typeof backup.data === 'string' && typeof current.data === 'string' &&
      backup.room === current.room && backup.total === current.total &&
      backup.savedAt <= current.savedAt && backup.data !== current.data) return backup
}
export function recoveredHosted(rejected: RecordOfPlay, backup: RecordOfPlay) {
  // The server accepted the older record. Keep it as the primary so the
  // next autosave cannot rotate the rejected body over the valid backup.
  try {
    if (fromDisk(false)?.data === rejected.data && previousHosted(rejected)?.data === backup.data)
      localStorage.setItem(file(false), JSON.stringify(backup))
  } catch {}
}
export function storeRun(save: LocalSave | RoomSave, room: string) {
  try {
    const next = { ...save, savedAt: Date.now(), room }
    const solo = typeof save.data !== 'string'
    if(!intact(next,solo))return false
    const slot=file(solo)
    const before=fromDisk(solo)
    const update=JSON.stringify(next)
    // Each write is atomic. A failed first write still leaves the good
    // primary in place. Never replace a backup with an unreadable record.
    if(before){
      try {localStorage.setItem(slot+'.previous', JSON.stringify(before))} catch {}
    }
    try {
      localStorage.setItem(slot,update)
    } catch {
      // A freshly copied backup can consume the last few bytes of quota.
      // Only discard an exact duplicate of a still-readable primary.
      if (!before || localStorage.getItem(slot) !== JSON.stringify(before) ||
          localStorage.getItem(slot + '.previous') !== JSON.stringify(before)) return false
      localStorage.removeItem(slot + '.previous')
      localStorage.setItem(slot,update)
    }
    return true
  } catch {
    return false
  }
}
export function finishRun(solo: boolean, room: string) {
  if (latest(solo)?.room !== room) return
  try {
    localStorage.removeItem(file(solo)+'.previous')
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
