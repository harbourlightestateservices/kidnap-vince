// Reorder the bytes of a dense GLB accessor into one plane per byte of
// each vertex. Adjacent vertex differences compress well, including indices.
// No quantization or remapping. Vertex IDs also drive wardrobe and expressions.
function planes(bytes, decode) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (bytes.length < 28 || header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(8, true) !== bytes.length) throw Error('Incomplete crew model')
  const metadata = header.getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + metadata)))
  const out = new Uint8Array(bytes)
  for (const view of doc.bufferViews) {
    const index = doc.bufferViews.indexOf(view)
    const a = doc.accessors.find(entry => entry.bufferView === index)
    if (!a || view.byteStride || a.byteOffset || a.sparse || a.count < 128) continue
    const n = a.count
    const from = 28 + metadata + (view.byteOffset || 0)
    const width = view.byteLength / n
    if (width !== 2 && width !== 12) continue
    if (from < 28 || from + view.byteLength > bytes.length) throw Error('Invalid crew model')
    for (let k = 0; k < width; k++) {
      let last = 0, x = from + k, y = from + k * n
      const end = y + n
      if (decode) {
        for (; y < end; y++, x += width) last = out[x] = (last + bytes[y]) & 255
      } else {
        for (; y < end; y++, x += width) {
          out[y] = bytes[x] - last
          last = bytes[x]
        }
      }
    }
  }
  return out
}
export const prepareCastFile = bytes => planes(bytes, false)
export const restoreCastFile = bytes => planes(bytes, true)
