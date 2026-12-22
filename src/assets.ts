// The standalone download carries its own data URLs. Keep ordinary web
// assets independently cacheable, especially the six character models.
declare global {
  interface Window {
    __nightPack?: Record<string, string>
  }
}
export const portable = typeof window !== 'undefined' && !!window.__nightPack
export function asset(path: string) {
  return portable ? (window.__nightPack?.[path] ?? path) : path
}
