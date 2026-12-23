import * as T from 'three'

// The street layout is identical year round. Retain only the colour ranges
// for the grass, treetops and three types of leaves after geometry is merged.
const swatches = [
  [0x658259, 0xa09756, 0xd6e5e3],
  [0x45755a, 0x45755a, 0xe4ded0],
  [0x446345, 0xc48a3a, 0xb1c4ba],
  [0x739043, 0xb04c28, 0xb1c4ba],
  [0x55805a, 0xad7339, 0xb1c4ba],
].map((row) => row.map((code) => new T.Color(code)))
type Span = { slot: number; start: number; end: number }
const shade = (season: number) => (season === 1 || season === 2 ? season : 0)
export class StreetSeason {
  private readonly parts = new WeakMap<T.Mesh, number>()
  private readonly batches = new Map<T.BufferAttribute, Span[]>()
  readonly turf: T.MeshStandardMaterial

  constructor(private season: number) {
    this.turf = new T.MeshStandardMaterial({ color: swatches[0][shade(season)] })
  }
  mark(mesh: T.Mesh, slot: number) {
    this.parts.set(mesh, slot)
  }
  paint = (mesh: T.Mesh, colors: T.BufferAttribute, start: number, count: number) => {
    const slot = this.parts.get(mesh)
    if (slot === undefined) return
    let list = this.batches.get(colors)
    if (!list) this.batches.set(colors, (list = []))
    list.push({ slot, start, end: start + count })
  }
  change(season: number) {
    const next = shade(season)
    if (next === shade(this.season)) return
    this.season = season
    this.turf.color.copy(swatches[0][next])
    for (const [attribute, ranges] of this.batches) {
      for (const { slot, start, end } of ranges) {
        const { r, g, b } = swatches[slot][next]
        for (let i = start; i < end; i++) attribute.setXYZ(i, r, g, b)
      }
      attribute.needsUpdate = true
    }
  }
}
