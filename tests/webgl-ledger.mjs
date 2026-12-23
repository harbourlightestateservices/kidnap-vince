// Debug aid for the marathon. Store creation sites, never scene nodes or
// GPU objects. Run with LEDGER=1 LOSE=0 to inspect warmed-up lap deltas.
export async function startLedger(page) {
  await page.evaluate(() => {
    const proto = Object.getPrototypeOf(Object.getPrototypeOf(window.stageTest.scene))
    const events = Object.getPrototypeOf(proto)
    if (!proto.add || !events.addEventListener) throw Error('Unexpected Three.js inheritance')
    const add = proto.add,
      listen = events.addEventListener
    const made = new WeakMap(),
      live = new Map()
    let lap = 0,
      id = 0
    window.ledger = {
      start(n, k) {
        lap = n
        id = k
      },
      report() {
        const out = {}
        for (const [key, item] of live) {
          const tag = item.lap + '/' + item.stage + '/' + item.origin
          const row = (out[tag] ||= {
            count: 0,
            bytes: 0,
            kind: item.kind,
            stage: item.stage,
            lap: item.lap,
            origin: item.origin,
          })
          row.count++
          row.bytes += item.bytes
        }
        return Object.values(out).sort((a, b) => b.bytes - a.bytes)
      },
    }
    const capture = (item) => {
      if (!item || made.has(item)) return
      const stack = new Error().stack
        .split('\n')
        .filter((l) => l.includes('/src/'))
        .slice(0, 4)
      const source = stack.map((l) => l.slice(l.indexOf('/src/') + 5).replace(/\?t=\d+/g, '')).join(' ← ')
      made.set(item, source)
    }
    proto.add = function (...objects) {
      for (const obj of objects) {
        if (!obj?.geometry) continue
        capture(obj.geometry)
        capture(obj.material?.map)
      }
      return add.apply(this, objects)
    }
    events.addEventListener = function (name, fn) {
      if (name === 'dispose' && (this.isBufferGeometry || this.isTexture)) {
        const key = (this.isTexture ? 'T' : 'G') + this.id
        if (!live.has(key)) {
          const kind = this.isTexture ? 'Texture' : this.type
          const bytes = this.isTexture
            ? (this.image?.width || 0) * (this.image?.height || 0) * 4
            : Object.values(this.attributes).reduce(
                (n, q) => n + (q?.array?.byteLength || 0),
                this.index?.array?.byteLength || 0,
              )
          live.set(key, {
            kind,
            lap,
            stage: id,
            origin: kind + ' ' + (made.get(this) || '(unknown origin)'),
            bytes,
          })
          listen.call(this, 'dispose', () => live.delete(key))
        }
      }
      return listen.call(this, name, fn)
    }
  })
}
