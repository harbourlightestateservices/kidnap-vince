// Embedded browsers can block access to the Storage object itself.
// Input, settings and solo play still work for this visit.
export function preference(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {}
}

export function lookSensitivity() {
  const value = Number(preference('kvs.sensitivity') || '1')
  return Number.isFinite(value) && value > 0 && value <= 5 ? value : 1
}
