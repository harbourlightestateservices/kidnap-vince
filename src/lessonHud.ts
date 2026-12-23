import {keys as gameKeys} from './bindings'
import type { RoomState } from '../shared/data'
import { sound } from './audio'
import './lesson.css'

const cards = [
  [
    'Find Vince',
    'Hold the gold GPS button. Drive to the plaza, then let the van pull in.',
    'Hold E for GPS or drive with WASD. Follow the gold marker to the plaza.',
    '#use',
  ],
  [
    'Step outside',
    'Tap Get out. You can hop back in beside a free seat.',
    'Press X to get out. Use X again beside a free seat to hop in.',
    '#rideToggle, #use',
  ],
  [
    'Catch Vince',
    'Push the stick forward and hold Grab when close. Others can help.',
    'Walk forward with W. Hold E up close. Teammates can help.',
    '#use',
  ],
  [
    'Plan your night',
    'Tap the map, pick any event and set the route. Breaks are optional.',
    'Press M, pick any event and set the route. Breaks are optional.',
    '#map',
  ],
  [
    'Start an event',
    'Tap Enter nearby. No parking needed. Winners pick prizes first.',
    'Press E nearby. No parking needed. Winners pick prizes first.',
    '#use',
  ],
  [
    'Shop with cash',
    'Enter the pharmacy, tap Shop at the counter and buy Cold water.',
    'Press E to enter the pharmacy, E to shop, then 1 to buy Cold water.',
    '#use',
  ],
  [
    'Use your pack',
    'Open Pack and tap Cold water. It helps you sober up.',
    'Press I to open Pack, then 1 to use Cold water and sober up.',
    '#pack,[data-role^="bag:"]',
  ],
  [
    'Check in',
    'Open Phone and send a text. Stay in touch to earn trust.',
    'Press P and choose a reply. Stay in touch to earn trust.',
    '#checkin,[data-phone^="text"]',
  ],
  [
    'Search the bin',
    'Tap Search by this dumpster. You can find cash and rare supplies.',
    'Press R near a dumpster or closet to find cash and rare supplies.',
    '#searchSpot',
  ],
  [
    'Hide from SWAT',
    'Tap Hide. Stay inside and quiet. Loud calls give you away.',
    'Press E to hide. Stay inside and quiet. Loud calls give you away.',
    '#use',
  ],
  [
    'Break free',
    'Tap when the hand enters green. Missed it? Try again.',
    'Press Space as the hand enters green. The ring repeats until you hit it.',
    '[data-role="timing"]',
  ],
]
let key = ''
export function lessonOverlay(s: RoomState | null) {
  const f = document.getElementById('fp'),
    lesson = s?.lesson
  if (!lesson || !f) {
    document.getElementById('lesson')?.remove()
    document.body.classList.remove('learning')
    key = ''
    return
  }
  document.body.classList.add('learning')
  const touch = f.classList.contains('touch')
  const current = lesson.instance + '-' + touch + '-' + gameKeys.revision
  if (current === key && document.getElementById('lesson')) return
  if (key && key.split('-')[0] !== String(lesson.instance)) sound('hit')
  key = current
  document.getElementById('lesson')?.remove()
  f.querySelectorAll('.practiceTarget').forEach((el) => el.classList.remove('practiceTarget'))
  const root = document.createElement('aside')
  root.id = 'lesson'
  root.setAttribute('aria-live', 'polite')
  root.dataset.page = String(lesson.page)
  const item = cards[lesson.page]
  const button = (v: string, label: string, t = label) =>
    '<button data-lesson="' + v + '" aria-label="' + t + '">' + label + '</button>'
  if (item) {
    root.innerHTML =
      '<div><b>Practice · ' +
      (lesson.page + 1) +
      ' / ' +
      cards.length +
      '</b>' +
      button('done', '×', 'Exit practice') +
      '</div>' +
      '<strong>' +
      item[0] +
      '</strong><p>' +
      (touch ? item[1] : gameKeys.prompt(item[2])) +
      '</p><div class="lessonBtns">' +
      button('retry', '↻', 'Restart this step') +
      (lesson.page ? button('previous', '‹', 'Previous step') : '') +
      button('skip', 'Skip ›', 'Skip this step') +
      '</div>'
    for (const el of f.querySelectorAll(item[3])) el.classList.add('practiceTarget')
  } else {
    root.classList.add('completed')
    root.innerHTML =
      '<section><small>Practice complete</small><h2>One last thing</h2>' +
      '<p>Everyone shares <b>Group Sus</b>. It rises every three seconds when sober. Your own visibility affects how quickly SWAT spots you.</p>' +
      '<p>Pick 3, 6 or all 11 events. Get busted? A friend can try a jailbreak. Finish the night at your own house and sneak into bed quietly.</p>' +
      '<div>' +
      button('play', 'Play solo') +
      button('done', 'Main menu') +
      '</div></section>'
  }
  f.appendChild(root)
}
