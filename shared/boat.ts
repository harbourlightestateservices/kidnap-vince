// Local coordinates relative to the casting rail. Positive z is the open sea.
export const transom = -7.12
export const bow = 3.08
export const berth = -7.07
export const offshore = 68.9
// Shared between the harbour scenery and watercraft collision checks.
export const lightX = -11.2
export const breakwaterX = (j: number) => 23 + j * 6
export const breakwaterZ = (j: number) => 32 + Math.cos(j) * 4
export const launchZ = bow + 1.96
export const clearCast = (z: number) => Math.max(bow + 0.47, z)

// Resolve the nearest face of the expanded hull. Striking a side used to
// teleport a returning jet ski to the bow and leave it pointing into the rail.
export function deflectCharter(v: { x: number; z: number; speed: number }, x: number, z: number) {
  const dx = v.x - x,
    dz = v.z - z
  if (Math.abs(dx) >= 4.12 || dz >= bow + 1.1 || dz <= transom - 1.1) return
  const front = bow + 1.1 - dz,
    back = dz - transom + 1.1,
    side = 4.12 - Math.abs(dx)
  if (side <= Math.min(front, back)) v.x = x + Math.sign(dx || 1) * 4.12
  else v.z = z + (front <= back ? bow + 1.1 : transom - 1.1)
  v.speed *= 0.32
}
