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
  hat: ['Original', 'None', 'Cap', 'Backwards', 'Toque', 'Bucket', 'Trilby', 'Skipper', 'Western'],
  hatColor: fabric,
  glasses: ['Original', 'None', 'Readers', 'Sunset', 'Aviators', 'Wraps'],
  ears: ['Original', 'Studs', 'Hoops', 'Headphones'],
  wrist: ['None', 'Watch', 'Cuff', 'Sweatbands'],
  metal: ['Gold', 'Silver', 'Onyx', 'Rose gold', 'Blue steel'],
  shirt: fabric,
  print: [
    'Original',
    'Stripes',
    'Rugby',
    'Check',
    'Diagonal',
    'Split',
    'Floral',
    'Argyle',
    'Chevron',
    'Pinstripe',
  ],
  pants: fabric,
  shoes: fabric,
  jacket: ['None', 'Varsity', 'Puffer vest', 'Hoodie', 'Blazer'],
  jacketColor: fabric,
  legs: ['Original', 'Track', 'Cargo', 'Turn-ups'],
  footwear: ['Original', 'High-tops', 'Hiking boots', 'Runners'],
  neck: ['None', 'Pendant', 'Bow tie', 'Scarf'],
} as const
export type StyleField = keyof typeof styleOptions
export type PersonalStyle = Record<StyleField, number>
export const styleFields = Object.keys(styleOptions) as StyleField[]
const classicLength = 16

export function normalizeStyle(value: unknown): string {
  if (
    typeof value !== 'string' ||
    (value.length !== classicLength && value.length !== styleFields.length) ||
    !/^[0-9a-z]+$/.test(value)
  )
    return ''
  for (let i = 0; i < value.length; i++)
    if (parseInt(value[i], 36) >= styleOptions[styleFields[i]].length) return ''
  // Keep the original key for a look that uses only the first sixteen fields.
  // Local presets use strict key equality for validation and selection.
  if (/^0+$/.test(value)) return ''
  return /^0*$/.test(value.slice(classicLength)) ? value.slice(0, classicLength) : value
}

export function decodeStyle(value?: string): PersonalStyle {
  const code = normalizeStyle(value)
  const style = {} as PersonalStyle
  styleFields.forEach((key, index) => {
    style[key] = index < code.length ? parseInt(code[index], 36) : 0
  })
  return style
}

export function encodeStyle(style: Partial<PersonalStyle>): string {
  let value = ''
  for (const field of styleFields) {
    const n = style[field] ?? 0
    if (!Number.isInteger(n) || n < 0 || n >= styleOptions[field].length) return ''
    value += n.toString(36)
  }
  return normalizeStyle(value)
}
