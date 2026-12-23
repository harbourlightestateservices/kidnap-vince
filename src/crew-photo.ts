import * as T from 'three'

const width = 1248,
  height = 644
// One fixed lens for photos. A portrait phone's letterboxed wedding shot
// otherwise shrinks to fewer than 150 pixels and cuts off the outer feet.
export function crewCamera() {
  const cam = new T.PerspectiveCamera(32, width / height, 0.035, 78)
  cam.position.set(0, 1.16, 4.575)
  cam.lookAt(0, 1.05, 0)
  cam.updateMatrixWorld()
  return cam
}

export function crewPhoto(
  gl: T.WebGLRenderer,
  scene: T.Scene,
  cast: { root: T.Object3D }[],
  before: boolean,
) {
  const previous = gl.getRenderTarget()
  const target = new T.WebGLRenderTarget(width, height, { colorSpace: T.SRGBColorSpace })
  const sky = scene.background
  const fog = scene.fog
  const pose = before ? cast.map(({ root }) => ({ at: root.position.clone(), yaw: root.rotation.y })) : []
  try {
    if (before) {
      scene.background = new T.Color(0x9bd7ed)
      const lineup = [2, 3, 5, 1, 0, 4]
      cast.forEach(({ root }, i) => {
        const x = (lineup.indexOf(i) - 2.5) * 0.705
        root.position.set(x, 0, 0.06 - 0.17 * Math.abs(x))
        root.rotation.y = -0.193 * x
      })
    }
    if (fog instanceof T.FogExp2) scene.fog = new T.FogExp2(fog.color, 0.026)
    gl.setRenderTarget(target)
    gl.render(scene, crewCamera())
    const buffer = new Uint8Array(width * height * 4)
    gl.readRenderTargetPixels(target, 0, 0, width, height, buffer)
    if (!buffer[3]) return
    // Convert the bottom-up WebGL framebuffer into a regular image.
    const frame = document.createElement('canvas')
    frame.width = width
    frame.height = height
    const ctx = frame.getContext('2d')!
    const data = ctx.createImageData(width, height)
    for (let i = 0; i < height; i++) {
      const start = (height - 1 - i) * width * 4
      data.data.set(buffer.subarray(start, start + width * 4), i * width * 4)
    }
    ctx.putImageData(data, 0, 0)
    return frame.toDataURL('image/webp', 0.94)
  } catch {
    return
  } finally {
    scene.background = sky
    scene.fog = fog
    pose.forEach(({ at, yaw }, i) => {
      cast[i].root.position.copy(at)
      cast[i].root.rotation.y = yaw
      cast[i].root.updateMatrixWorld()
    })
    gl.setRenderTarget(previous)
    target.dispose()
  }
}
