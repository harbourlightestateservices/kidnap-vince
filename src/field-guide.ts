import { place } from '../shared/city'
import { type RoomState } from '../shared/data'
import { keys, type Bindings } from './bindings'

// Only authored prompts and scores go into the guide. It works on a player's
// projected view so it can't reveal other hands, hiding places or routes.
type Tip = string | [touch: string, keyboard: string]
const topic = (id: string, title: string, ...tips: Tip[]) => ({ id, title, tips })
const route: Tip = [
  'Tap the map, choose a place and set GPS. At the wheel, hold GPS to follow the line.',
  'Press M, choose a place and set GPS. Hold E at the wheel to follow the line.',
]
const start: Tip = [
  'Tap Get out near your stop. Walk up to the door and tap Enter.',
  'Press X near your stop. Walk to the entrance and press E.',
]
const answer: Tip = ['Tap Phone to answer within three seconds.', 'Press P to answer within three seconds.']
const ring: Tip = [
  'Tap the timing button when the hand enters the mint stripe. The next swing reverses.',
  'Press E or Space when the hand enters the mint stripe. The next swing reverses.',
]
const pack: Tip = [
  'Tap Pack to use supplies or trade with someone nearby. Tap the meters for a breakdown.',
  'Press I for supplies or a trade. Use 1 to 4 for a bag slot. Click the meters for a breakdown.',
]
const course: Record<number, [string, Tip, ...Tip[]]> = {
  0: [
    'race',
    [
      'Hold Go on green. Steer through each gate, then skim the gold pads on the straights.',
      'Hold W on green. Steer with A / D and cross each gate. Look for gold pads on the straights.',
    ],
    'Follow another kart down a straight. Pull out to the side with the gas down when the boost is ready.',
  ],
  2: [
    'laser',
    [
      'Drag to aim and hold Tag. Duck behind hard cover while a rival has a shield.',
      'Aim with the mouse and hold E to tag. Use walls to break sight while a rival has a shield.',
    ],
    'Mint pads widen your shot. Amber pads fire faster. The mint sight means you have a clear shot.',
  ],
  4: [
    'axes',
    [
      'Plant your feet, drag to aim and tap Throw. Violet pins are optional bonuses.',
      'Stand still and aim with the mouse. Click or press E to throw. Try violet pins for bonus points.',
    ],
    'Follow the gold ring on moving boards. The pins appear on throws 3, 6 and 9. The last three throws score double.',
  ],
  6: [
    'fishing',
    [
      'Board at the stern. Face the sea, slide to pick a lure, then cast. Let go before the line snaps.',
      'Board at the stern. Aim offshore. Pick a lure with A / D. Cast with E and release before the line snaps.',
    ],
  ],
  8: [
    'bull',
    [
      'Steer against the tilt. Grip through a kick, then release so you can recover.',
      'Use A / D to stay level and W / S to meet kicks. Hold E to grip, release to recover.',
    ],
  ],
  10: [
    'poker',
    'Check for free, call to match a bet or fold to save your chips. The biggest stack wins.',
    [
      'Hold your cards to see your best five. Tap a rival to see how they bet.',
      'Hold H for your best five. Press T to check how each rival bets.',
    ],
  ],
  11: [
    'pottery',
    [
      'Drag the clay to each dot and hold steady. Stamp on the star for a faster wheel.',
      'Use A / D to match the clay to each dot. Hit Space on the star for a faster wheel.',
    ],
    [
      'Centre two bands to unlock Quick Fire. Bank the pot early if time is short.',
      'Centre two bands, then press E to bank the pot early with Quick Fire. You give up the star.',
    ],
  ],
  12: ['brawl', 'Fight near the middle. Save your second jump for when you get knocked off the edge.'],
  13: [
    'golf',
    [
      'Tap the flag to aim. Slide the power bar and tap Putt. For a fine adjustment, slide up before moving sideways.',
      'Aim with A / D, set power with W / S and putt with Space. Hold Shift for fine adjustments. Press Q to face the flag.',
    ],
  ],
  14: [
    'dive',
    [
      'Tap to jump. Use the stick to steer and Roll to dodge. Hold Brake to reduce wind drift.',
      'Jump with Space, steer with WASD and hit Space again to roll. Hold E to brake in the wind.',
    ],
    'The gold dot is you. Aim inside storm rings. The cross warns you will hit something if you stay on that line.',
  ],
  15: ['bumper', 'Line up nose-first. Brace as another kart closes in, then turn back for a clean hit.'],
}
const tools: Record<string, ReturnType<typeof topic>> = {
  travel: topic(
    'travel',
    'Finding your way',
    route,
    start,
    [
      'Drag on the right to look around. Push the left stick to its edge to sprint. Hold Aim to face your goal.',
      'Use WASD to move, Shift to sprint, Q to look at the goal and Space to jump.',
    ],
    [
      'Brake to a stop and hold Brake for three seconds to repair a damaged ride.',
      'Hold Space at a standstill for three seconds to repair the ride.',
    ],
  ),
  heat: topic(
    'heat',
    'Staying out of trouble',
    'Group Sus is shared. Crashes and reports attract SWAT. Your own visibility controls how easily they can spot you.',
    'Time adds pressure. Beer slows the climb, but your steering and timing suffer. Seven beers cause a blackout.',
    'Two waters offset one beer. Six offset one mushroom. A sober pill clears both.',
    'Search closets and dumpsters for supplies. Giving up a flashy prize can make hiding easier.',
  ),
  phone: topic(
    'phone',
    'Checking in',
    [
      'Tap Phone and send an update before the stars fill.',
      'Press P and send an update before the stars fill.',
    ],
    'A text gives you a minute. Miss it and the next call rings for three seconds. Cameron and Grant can get warnings about a friend.',
    'Clear answers earn trust. If you slip, try the next line. The ring gets harder when you whisper or slur.',
    'If your partner sets out to find you, get flowers or chocolate ready. Phone sounds can give away your hiding spot.',
  ),
  crew: topic(
    'crew',
    'Money and supplies',
    pack,
    'Earn cash at events, on jobs or by searching hiding spots. A trusted partner may help if you run short.',
    'Side trips are optional. Invite a few friends or go alone. Everyone available joins the main competitions.',
    'Offer supplies from your pack for cash or as a gift. Stay close while the other player decides.',
  ),
}
export function guideFor(s: RoomState | null, i: number) {
  const w = s?.world
  if (!s || !w || s.phase !== 'WORLD')
    return topic(
      'start',
      'How to play',
      'Find Vince, win prizes in town and get into bed quietly. Finish three, six or eleven events in any order.',
      'Choose How to play at the title screen for a guided practice run. Solo play saves on the street.',
    )
  const me = s.players[i],
    p = w.people[i]
  if (!me || !p)
    return topic(
      'watch',
      'Watching the crew',
      'Choose a camera in the spectator bar. Your camera is yours alone.',
      'In private rooms you can cheer on a player.',
    )
  if (me.caught || me.passed)
    return me.sentHome || me.passed
      ? topic(
          'finished',
          'Back home',
          'You can follow the rest of the crew as they finish the night.',
          'Look for the awards and final standings after the last player finishes.',
        )
      : topic(
          'caught',
          'Waiting for a rescue',
          'Free players can find the jail on the map. They need the key to open your cell. Rattle pipes to help, then tell everyone when to duck.',
          'Follow a friend’s camera or take over a stand-in if there is a free seat.',
        )
  if (p.ring)
    return topic(
      'ring',
      p.ring.kind === 'swat' ? 'Break free' : 'Time the next move',
      ring,
      'Look at the next target before you tap again. Intoxication makes the timing less forgiving.',
    )
  if (w.raid) {
    if (w.raid.pursuit?.kind === 'road')
      return topic(
        'road',
        'Lose the tail',
        'Turn out of sight, then follow a side street. Look for a marked alley or garage entrance.',
        'Hold the gap while the search winds down. Another sighting can put SWAT back on your trail.',
      )
    if (w.raid.pursuit?.kind === 'sea')
      return topic(
        'sea',
        'Get clear on the water',
        'Get onto a jet ski and steer away from the patrol boat.',
        'Keep moving until you build a safe gap. Watch both the water ahead and the minimap.',
      )
    return topic(
      'hide',
      'Break line of sight',
      'Look for marked cover on the map. Turn a corner before you hide so nobody sees you enter.',
      ['Tap Hide beside a closet, dumpster or other cover.', 'Press E beside cover when Hide appears.'],
      'Stay quiet. Footsteps and a ringing phone can bring a search right to you.',
    )
  }
  const incident = w.incident?.phase
  if (incident === 'revive')
    return topic(
      'revive',
      'Help the pedestrian',
      'Get out and start helping within ten seconds. A successful rescue cuts Group Sus in half.',
      ring,
    )
  if (incident === 'wrestle')
    return topic(
      'wrestle',
      'Stop the call',
      'The driver has five seconds. Get close to start. If a friend is already there, hold Help to widen their target.',
      ring,
    )
  if (incident === 'body')
    return topic(
      'body',
      'Finish the street encounter',
      'Use the marked dumpster. While anyone is carrying, the crew is at maximum visibility.',
      'Look for passing witnesses. A report brings SWAT straight away.',
    )
  if (w.jail)
    return topic(
      'jail',
      'Open the cell',
      'Page the guards or crouch at the entrance for the doughnut cap. A driver can wait in the teal bay.',
      [
        'Stand beside the key and tap the gold action. With the key, do the same at the cell.',
        'Move beside the key and press E. Bring the key to the cell and press E again.',
      ],
      'Captives can rattle pipes and call for everyone to duck after the cell opens. If spotted, you’re caught with no escape ring.',
    )
  if (p.phone?.state === 'call' || p.phone?.state === 'talking')
    return topic(
      'call',
      'Make a clear reply',
      ...(p.phone.state === 'call' ? [answer] : []),
      ring,
      'Missed a line? A clear follow-up can ease the worry.',
    )
  if (p.phone?.state === 'seeking')
    return topic(
      'gift',
      'Meet your partner',
      'Find a florist or chocolate shop on the map. You can also ask a nearby player for a gift.',
      'When your partner arrives, hand over the gift before you get taken home.',
    )
  if (w.step === 'hunt' || w.step === 'meet') {
    if (i === 5)
      return topic(
        'escape',
        'Keep the crew guessing',
        w.step==='hunt'
          ? ['Collect all three marked items before a car parks. Tap Rush in the chase for extra speed.', 'Walk up to each marked item and press E before a car parks. All three earn a Rush. Use B in the chase.']
          : 'Move around corners and avoid getting surrounded.',
        ring,
        'A clean escape earns a burst. Extra hands and repeated catches narrow the timing window.',
      )
    if (w.step === 'meet')
      return topic(
        'grab',
        'Catch up to Vince',
        [
          'Hold Aim while you run, then hold Grab at close range.',
          'Hold Q to track Vince. Run up and hold E to grab.',
        ],
        'More hands make the escape harder. Stay close and help a teammate hold on.',
      )
    return topic(
      'hunt',
      'Find Vince',
      [
        'Hold GPS to follow the gold marker or steer and press Go yourself.',
        'Hold E for GPS or drive with WASD. Keep the gold marker in view.',
      ],
      start,
      'Run up and hold Grab. A second player can help keep hold of him.',
    )
  }
  if (w.step === 'house')
    return topic(
      'home',
      'Get into bed quietly',
      'Follow your own route from the front door. Complete the marked tasks before heading to bed.',
      [
        'Use Tiptoe near sleepers and stop if the wake meter climbs.',
        'Hold Space to tiptoe. Stop if the wake meter climbs.',
      ],
      'Stop by the paw on the map. A calm pet lowers both wake meters once. Rush past and it may make noise.',
      'Watch for toys and creaky boards. Drinks and mushrooms narrow the green zone. Either sleeper waking ends your run.',
    )
  if (w.step === 'prizes' || w.step === 'places')
    return topic(
      'prize',
      'Pick a prize',
      'The winner goes first. Follow the queue and choose within five seconds on your turn.',
      'A timeout picks for you. Check the visibility preview before you swap gear.',
    )
  if (w.step === 'return')
    return topic(
      'regroup',
      'Back to your ride',
      'Follow the street marker out of the venue. When a player drives, the stand-ins board automatically.',
      ['Move beside a free seat and tap Get in.', 'Move beside a free seat and press X.'],
    )
  if (w.step === 'grid' || w.step === 'race' || w.step === 'activity') {
    const [id, tip, ...tips] = course[w.stop] ?? []
    const q = place(w.stop)
    if (q)
      return topic(
        id || 'activity',
        q.game,
        q.note,
        tip || 'Watch the score target and the clock. Open the question mark by the title for controls.',
        ...tips,
        ...(q.kind === 'sport' || q.kind === 'break' ? ['First clear or first gold refunds the Group Sus clock during play. Below 30 risks +3.'] : []),
      )
  }
  if (w.city && w.city.done.length >= w.city.target)
    return topic(
      'returnHome',
      'Head for home',
      'You have enough events. Look for home on the map, then follow your own door marker.',
      route,
    )
  return topic(
    'tour',
    'Pick your next event',
    w.city
      ? `${Math.max(0, w.city.target - w.city.done.length)} competitions left. Choose any unplayed event. Sports and breaks are optional.`
      : 'Take the crew to the next stop.',
    route,
    'Approach the door on foot or arrive in a ride. No parking box needed.',
  )
}

export function guideSheet(s: RoomState | null, i: number, touch: boolean, map: Bindings = keys) {
  const current = guideFor(s, i)
  const live = s?.phase === 'WORLD'
  const status = live ? (s.solo ? 'Paused' : 'Room keeps moving') : 'How to play'
  const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const list = (page: ReturnType<typeof topic>) =>
    page.tips
      .map((line) => {
        const copy = typeof line === 'string' ? line : touch ? line[0] : map.prompt(line[1])
        return '<li>' + esc(copy) + '</li>'
      })
      .join('')
  return `<div class="dimmer">
 <section class="sheet modal handbook" role="dialog" aria-labelledby="fieldTitle" aria-modal="true">
  <div class="guideHeading"><small class="${live && !s?.solo ? 'online' : ''}">${status}</small><h2 id="fieldTitle">${esc(current.title)}</h2></div>
  <div class="fieldScroll" tabindex="0" aria-label="Current objective and related topics">
   <ol class="fieldSteps">${list(current)}</ol>
   <div class="topics">${Object.values(tools)
     .map((page) => `<details><summary>${page.title}</summary><ul>${list(page)}</ul></details>`)
     .join('')}</div>
  </div>
  <button class="yellow wide" data-act="close">${live ? 'Back to the game' : 'Done'}</button>
 </section></div>`
}
