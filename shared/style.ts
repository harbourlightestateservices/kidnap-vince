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
  'Caramel',
  'Midnight blue',
  'Seafoam',
  'Cherry red',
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
  'Mint',
  'Lilac',
  'Graphite',
  'Coral',
]
export const styleOptions = {
  skin: ['Original', 'Porcelain', 'Peach', 'Warm', 'Tan', 'Bronze', 'Chestnut', 'Umber', 'Deep'],
  eyes: ['Original', 'Brown', 'Hazel', 'Amber', 'Green', 'Aqua', 'Blue', 'Grey', 'Violet'],
  cut: ['Original', 'Shaved', 'Buzz', 'Quiff', 'Curls', 'Mohawk', 'Side part', 'Top knot', 'Beach waves'],
  hair: dye,
  beard: ['Original', 'Clean', 'Stubble', 'Moustache', 'Goatee', 'Full beard', 'Handlebar', 'Chin strap', 'Van Dyke'],
  whiskers: dye,
  hat: ['Original', 'None', 'Cap', 'Backwards', 'Toque', 'Bucket', 'Trilby', 'Skipper', 'Western', 'Flat cap'],
  hatColor: fabric,
  glasses: ['Original', 'None', 'Readers', 'Sunset', 'Aviators', 'Wraps', 'Cat eye'],
  ears: ['Original', 'Studs', 'Hoops', 'Headphones', 'Drops'],
  wrist: ['None', 'Watch', 'Cuff', 'Sweatbands', 'Beads'],
  metal: ['Gold', 'Silver', 'Onyx', 'Rose gold', 'Blue steel', 'Copper', 'Jade'],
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
  jacket: ['None', 'Varsity', 'Puffer vest', 'Hoodie', 'Blazer', 'Raincoat', 'Headliner'],
  jacketColor: fabric,
  legs: ['Original', 'Track', 'Cargo', 'Turn-ups'],
  footwear: ['Original', 'High-tops', 'Hiking boots', 'Runners', 'Deck shoes', 'Brogues', 'Two-tone'],
  neck: ['None', 'Pendant', 'Bow tie', 'Scarf', 'Chain', 'Ship wheel'],
  build: ['Original', 'Lean', 'Athletic', 'Stocky'],
  fit: ['Original', 'Tailored', 'Relaxed', 'Oversized'],
  tattoo: ['None', 'Twin bands', 'Breakers', 'Compass', 'Rope'],
  ink: ['Blue-black', 'Teal', 'Oxblood', 'Indigo', 'Ivory'],
  expression: ['Original', 'Grin', 'Determined', 'Surprised', 'Smirk'],
  idle: ['Original', 'Easygoing', 'On guard', 'Groove'],
  walk: ['Original', 'Stroll', 'March', 'Strut'],
  trim: fabric,
} as const
export type StyleField = keyof typeof styleOptions
export type PersonalStyle = Record<StyleField, number>
export const styleFields = Object.keys(styleOptions) as StyleField[]
const classicLength = 16
const layeredLength = 21

export function normalizeStyle(value: unknown): string {
  if (
    typeof value !== 'string' ||
    (value.length !== classicLength && value.length !== layeredLength && value.length !== styleFields.length) ||
    !/^[0-9a-z]+$/.test(value)
  )
    return ''
  for (let i = 0; i < value.length; i++)
    if (parseInt(value[i], 36) >= styleOptions[styleFields[i]].length) return ''
  // Saved presets compare keys exactly. Only store the newest fields if used.
  if (/^0+$/.test(value)) return ''
  if (/^0*$/.test(value.slice(classicLength))) return value.slice(0, classicLength)
  return /^0*$/.test(value.slice(layeredLength)) ? value.slice(0, layeredLength) : value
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
