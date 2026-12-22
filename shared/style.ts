// One base-36 digit per cosmetic choice. Order and option indices are part of the
// room protocol and saved looks. The empty string always restores the sculpt.
const dye = [
  'Original',
  'Jet',
  'Espresso',
  'Chestnut',
  'Copper',
  'Honey',
  'Silver',
  'Snow',
  'Rose',
  'Plum',
  'Lagoon',
]
const fabric = [
  'Original',
  'Midnight',
  'Cloud',
  'Cherry',
  'Tangerine',
  'Sun',
  'Pine',
  'Turquoise',
  'Ocean',
  'Iris',
  'Bubblegum',
  'Wine',
  'Sand',
]
export const styleOptions = {
  skin: ['Original', 'Porcelain', 'Peach', 'Warm', 'Tan', 'Bronze', 'Chestnut', 'Umber', 'Deep'],
  eyes: ['Original', 'Brown', 'Hazel', 'Amber', 'Green', 'Aqua', 'Blue', 'Grey', 'Violet'],
  cut: ['Original', 'Shaved', 'Buzz', 'Quiff', 'Curls', 'Mohawk'],
  hair: dye,
  beard: ['Original', 'Clean', 'Stubble', 'Moustache', 'Goatee', 'Full beard'],
  whiskers: dye,
  hat: ['Original', 'None', 'Cap', 'Backwards', 'Toque', 'Bucket', 'Trilby'],
  hatColor: fabric,
  glasses: ['Original', 'None', 'Readers', 'Sunset', 'Aviators', 'Wraps'],
  ears: ['Original', 'Studs', 'Hoops', 'Headphones'],
  wrist: ['None', 'Watch', 'Cuff', 'Sweatbands'],
  metal: ['Gold', 'Silver', 'Onyx', 'Rose gold', 'Blue steel'],
  shirt: fabric,
  print: ['Original', 'Stripes', 'Rugby', 'Check', 'Diagonal', 'Split'],
  pants: fabric,
  shoes: fabric,
} as const
export type StyleField = keyof typeof styleOptions
export type PersonalStyle = Record<StyleField, number>
export const styleFields = Object.keys(styleOptions) as StyleField[]

export function normalizeStyle(value: unknown): string {
  if (typeof value !== 'string' || value.length !== styleFields.length || !/^[0-9a-z]+$/.test(value))
    return ''
  if (!styleFields.every((key, index) => parseInt(value[index], 36) < styleOptions[key].length)) return ''
  return /^0+$/.test(value) ? '' : value
}

export function decodeStyle(value?: string): PersonalStyle {
  const code = normalizeStyle(value)
  const style = {} as PersonalStyle
  styleFields.forEach((key, index) => {
    style[key] = code ? parseInt(code[index], 36) : 0
  })
  return style
}

export function encodeStyle(style: Partial<PersonalStyle>): string {
  return normalizeStyle(styleFields.map((key) => (style[key] ?? 0).toString(36)).join(''))
}
