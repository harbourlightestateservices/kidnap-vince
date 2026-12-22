// The coastal district numbers are part of the saved route format.
export const coast = [36, 247, 433, 611, 818, 1004, 1219, 1399, 1597, 1808]
export const marketZ = -149,
  heightsZ = -267
export const civicZ = -389,
  ridgeZ = -511,
  passZ = -643,
  summitZ = -779
export const streets = [marketZ, heightsZ, civicZ, ridgeZ, passZ, summitZ]
export const roadNames = [
  'Saltbox Quay',
  'Market Street',
  'Crown Avenue',
  'Civic Parade',
  'Terminal Way',
  'Timber Pass',
  'Summit Drive',
]
export const crossNames = [
  'Pilot Rd',
  'Signal St',
  'Lockup Rd',
  'Harbour Rd',
  'Crown St',
  'Bell St',
  'Gull Rd',
  'Beacon St',
  'Spruce Rd',
  'East Point',
]
export const nearestRow = (z: number) => streets.reduce((a, b) => (Math.abs(z - b) < Math.abs(z - a) ? b : a))
export const rise = (z: number) => {
  const ramp = (near: number, far: number, h: number) => {
    const t = Math.max(0, Math.min(1, (near - 15 - z) / (near - far - 30)))
    return h * t * t * (3 - 2 * t)
  }
  return ramp(ridgeZ, passZ, 28) + ramp(passZ, summitZ, 32)
}
export const slope = (z: number) => Math.atan((rise(z + 0.1) - rise(z - 0.1)) * 5)

export const crossRoads = [111, 282, 468, 646, 853, 1039, 1254, 1434, 1632, 1773]
export const west = 92,
  east = 1795
export const cityEnd = coast[9] + 23
// Six competitions followed by six optional refreshment venues. All are
// set back at least a bus length from a crosswalk or parking entrance.
export const inland = [
  [361, heightsZ],
  [561, marketZ],
  [169, marketZ],
  [1130, heightsZ],
  [1703, heightsZ],
  [939, marketZ],
  [219, heightsZ],
  [738, marketZ],
  [1364, heightsZ],
  [1549, marketZ],
  [760, heightsZ],
  [1169, marketZ],
] as const
export const crossDistance = (x: number) => {
  let d = Infinity
  for (const c of crossRoads) d = Math.min(d, Math.abs(c - x))
  return d
}
export const nearestCross = (x: number) =>
  crossRoads.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))
export const laneHalf = 6.95
export const verge = 11.35
export const crossWidth = 6.8
export function onGrid(x: number, z: number, margin = 0) {
  if (x < west - margin || x > east + margin || z < summitZ - laneHalf - margin) return false
  return (
    Math.abs(z - nearestRow(z)) <= laneHalf + margin || (z < -31 && crossDistance(x) <= crossWidth + margin)
  )
}

// The alleys face the avenue. Reserve the same 43 metres on the pavement,
// in collision checks and in the street renderer.
export const serviceYards = [
  [226, 332, 508, 681, 896, 1088, 1310, 1512, 1704],
  [165, 315, 557, 803, 982, 1192, 1397, 1516, 1738],
  [169, 337, 511, 694, 903, 1101, 1356, 1536, 1722],
  [154, 355, 572, 767, 995, 1160, 1337, 1499, 1601],
  [216, 525, 776, 920, 1144, 1358, 1507, 1709],
  [167, 356, 539, 794, 971, 1192, 1390, 1531, 1712],
].flatMap((xs, j) => xs.map((x) => ({ x, road: streets[j] })))
export const atYard = (x: number, road: number, extra = 0) =>
  serviceYards.some((a) => a.road === road && Math.abs(a.x - x) < 21.5 + extra)

// Gaps in the seafront rail lead onto the surfing and wakeboarding piers.
export const pierXs = [712, 1323] as const
