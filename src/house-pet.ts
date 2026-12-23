import type * as T from 'three'
import { ball, batch, box, group, line, tube } from './art'
import { sofa, pets, type Home, type HousePet } from '../shared/homes'

const chest = 0xffecc5,
  ink = 0x2b1b25
// One model per address. Only the head, eyelids and tail move independently.
export function seatPet(root: T.Group, h: Home, i: number) {
  const { dog, coat, name } = pets[i]
  const perch = group(root, h.side * (sofa.x + 0.085), 0.817, sofa.z)
  perch.name = name
  const size = dog ? 1 : 0.85
  perch.scale.setScalar(size)
  perch.rotation.y = -h.side * 1.89
  const body = group(perch)
  ball(body, coat, 0.1, 0.185, -0.087, 0.395, 0.196, 0.214)
  ball(body, chest, -0.093, 0.157, 0.048, 0.202, 0.132, 0.158)
  for (const d of [-1, 1]) {
    ball(body, coat, -0.14 + d * 0.1, 0.077, 0.135, 0.071, 0.076, 0.163)
    ball(body, chest, -0.14 + d * 0.1, 0.065, 0.26, 0.078, 0.058, 0.082)
  }
  ball(body, coat, 0.337, 0.116, -0.017, 0.14, 0.115, 0.152)
  ball(body, chest, 0.259, 0.06, 0.074, 0.096, 0.057, 0.073)
  tube(body, 0x2e7e78, -0.132, 0.226, 0.047, 0.169, 0.072)
  ball(body, 0xfad17b, -0.137, 0.19, 0.209, 0.039, 0.042, 0.018)
  batch(body)
  const head = group(perch, -0.135, 0.32, 0.097)
  const crown = group(head)
  ball(crown, coat, 0, 0.024, 0, 0.219, 0.194, 0.195)
  const snout = dog ? 0.216 : 0.178
  ball(crown, chest, 0, -0.022, snout - 0.046, 0.135, 0.094, dog ? 0.116 : 0.074)
  ball(crown, chest, 0, 0.064, 0.147, 0.043, 0.137, 0.035)
  for (const d of [-1, 1]) {
    if (dog) {
      ball(crown, 0x543230, d * 0.194, 0.045, -0.007, 0.077, 0.161, 0.097).rotation.z = d * 0.29
      ball(crown, 0xd79463, d * 0.099, 0.12, 0.14, 0.048, 0.02, 0.021).rotation.z = d * 0.11
    } else {
      tube(crown, coat, d * 0.14, 0.183, -0.011, 0.108, 0.201, 0.025).rotation.z = -d * 0.26
      tube(crown, 0xf8ab94, d * 0.143, 0.182, 0.034, 0.075, 0.149, 0.015).rotation.z = -d * 0.26
      for (let k = -1; k < 2; k++) {
        line(
          crown,
          chest,
          [d * 0.074, -0.017 + k * 0.015, 0.23],
          [d * 0.267, -0.006 + k * 0.058, 0.182],
          0.004,
        )
      }
      ball(crown, ink, d * 0.047, 0.159, 0.11, 0.015, 0.05, 0.016).rotation.z = d * -0.43
    }
    ball(crown, chest, d * 0.048, -0.022, snout + 0.03, 0.061, 0.056, 0.046)
  }
  ball(crown, dog ? ink : 0xe3877f, 0, 0.007, snout + 0.077, dog ? 0.05 : 0.028, dog ? 0.033 : 0.02, 0.024)
  batch(crown)
  const eyes = group(head, 0, 0.064, 0.161)
  for (const d of [-1, 1]) {
    ball(eyes, ink, d * 0.098, 0, 0, 0.032, 0.041, 0.03)
    ball(eyes, 0xfff6de, d * 0.097 - 0.008, 0.012, 0.025, 0.011)
  }
  batch(eyes)
  const tail = group(perch, 0.419, 0.108, -0.114)
  for (let j = 0; j <= 7; j++) {
    const a = j * 0.295
    ball(
      tail,
      j >= 5 ? chest : coat,
      Math.sin(a) * 0.162,
      0.007 * j,
      (1 - Math.cos(a)) * 0.155,
      0.062 - j * 0.002,
    )
  }
  batch(tail)
  return (pet: HousePet | undefined, t: number) => {
    perch.visible = !!pet
    if (!pet) return
    const alert = pet.settled ? 0 : Math.min(1, pet.ears * 1.18)
    const breath = Math.sin(t * 0.0029 + i)
    body.scale.y = 1 + breath * 0.023
    head.position.y = 0.294 + 0.133 * alert + breath * 0.007
    head.rotation.x = 0.37 - 0.76 * alert
    head.rotation.y = h.side * (0.13 + 0.35 * alert)
    head.rotation.z = 0.098 + 0.099 * alert
    eyes.scale.y = 0.12 + alert * 0.88
    tail.rotation.z = 0.134 + alert * (0.8 + Math.sin(t * 0.019) * 0.42)
  }
}
