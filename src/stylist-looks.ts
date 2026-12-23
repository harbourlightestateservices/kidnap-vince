import { decodeStyle, encodeStyle, styleOptions, type StyleField } from '../shared/style'

// Career history stays on this device. Only the bounded wardrobe key goes to
// the room. Never filter other players' rewards against the viewer's profile.
export const rewards = [
  { field: 'neck', index: 5, patches: 1 },
  { field: 'footwear', index: 6, patches: 4 },
  { field: 'jacket', index: 6, patches: 8 },
] as const

export function availableStyle(code: string | undefined, count: number) {
  const look = decodeStyle(code)
  for (const { field, index, patches } of rewards)
    if (count < patches && look[field] === index) look[field] = 0
  return encodeStyle(look)
}

export function shuffled(count: number, random = Math.random) {
  const pick = (...values: number[]) => values[Math.floor(random() * values.length)]
  const roll = (field: StyleField) => {
    const locked = rewards.find((r) => r.field === field && count < r.patches)
    return Math.floor(random() * (locked?.index ?? styleOptions[field].length))
  }
  const hair = roll('hair'),
    hat = pick(1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9),
    jacket = roll('jacket'),
    tattoo = pick(0, 0, 1, 2, 3, 4),
    shirt = 1 + Math.floor(random() * (styleOptions.shirt.length - 1))
  return encodeStyle({
    skin: roll('skin'),
    eyes: roll('eyes'),
    cut: hat === 1 ? roll('cut') : 0,
    hair,
    beard: roll('beard'),
    whiskers: pick(hair, hair, hair, 0),
    hat,
    hatColor: pick(shirt, 1, 2, 8),
    glasses: pick(0, 1, 1, 2, 3, 4, 5, 6),
    ears: pick(0, 0, 1, 2, 3, 4),
    metal: roll('metal'),
    wrist: roll('wrist'),
    shirt,
    print: roll('print'),
    pants: pick(1, 1, 6, 8, 11, 12, 15),
    shoes: pick(1, 2, shirt),
    jacket,
    jacketColor: jacket ? pick(0, 1, 1, 2, 6, 8, 11, 12, 15) : 0,
    legs: roll('legs'),
    footwear: roll('footwear'),
    neck: roll('neck'),
    build: roll('build'),
    fit: roll('fit'),
    tattoo,
    ink: tattoo ? roll('ink') : 0,
    expression: roll('expression'),
    idle: roll('idle'),
    walk: roll('walk'),
    trim: pick(0, 0, 1, 2, 5, 13),
  })
}
