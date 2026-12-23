// Cosmetic patches are local achievements. Only these public design IDs
// travel to the rest of the room, never the player's history.
export const patches = [
  ['first', 'Still standing', 'See a scored night through to the morning report.', 1, 'sun', '#ffcc4a'],
  [
    'safe',
    'Cat burglar',
    'Make it to bed without getting busted, after at least one raid.',
    1,
    'moon',
    '#56e0cc',
  ],
  ['streak', 'Repeat offender', 'Win back-to-back events on the same night.', 1, 'flag', '#ff9371'],
  ['home', 'Party of six', 'Get all six friends home together.', 1, 'heart', '#ff9bac'],
  ['gold', 'Golden hour', 'Earn gold at five different optional stops.', 5, 'star', '#ffdd58'],
  ['rescue', 'Spare key', 'Help break a friend out of jail.', 1, 'key', '#97d8ff'],
  ['drive', 'No dents', 'Earn five clean 150 m driving bonuses.', 5, 'wheel', '#9de88a'],
  ['revive', 'Second wind', 'Revive a pedestrian.', 1, 'pulse', '#fd9aa7'],
  ['call', 'Sweet talker', 'Finish three successful calls home.', 3, 'phone', '#7ce0ee'],
  ['album', 'Paparazzi', 'Take all three wedding photos yourself in one night.', 1, 'lens', '#efa5fc'],
  ['city', 'Knows everybody', 'Finish five jobs or favours.', 5, 'hand', '#ffa95c'],
  [
    'slip',
    'Catch and release',
    'Break free of SWAT and make it home on the same night.',
    1,
    'bolt',
    '#86f3ab',
  ],
  ['cash', 'Cab fare', 'Finish with $110 including bank savings.', 110, 'diamond', '#89e2d0'],
  ['length', 'Sunrise club', 'Make it home after all 11 competitions.', 1, 'crown', '#f9986e'],
  ['cast', 'Six lives', 'Reach the morning report as every character.', 6, 'mask', '#aca8ff'],
  [
    'circuit',
    'Clean sweep',
    'Win at each of the 11 competitions across any number of nights.',
    11,
    'cup',
    '#ffe28f',
  ],
] as const
export type PatchId = (typeof patches)[number][0]
export function patchFor(id?: unknown) {
  return patches.find((row) => row[0] === id)
}
