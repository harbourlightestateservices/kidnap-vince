// Short, captioned turns. Keys also identify bundled audio clips.
export const dialogue = {
  okay: 'Hey, are you okay?',
  friends: 'Still with the guys?',
  safe: 'Are you somewhere safe?',
  whisper: 'Why are you whispering?',
  strange: 'You sound a little off.',
  ride: 'Do you have a ride?',
  promise: 'Promise you’ll check in?',
  worried: 'Wait, what? I’m worried.',
  scared: 'Please, just tell me you’re safe.',
  relieved: 'Okay. Love you!',
  looking: 'I’m coming to find you.',
  found: 'There you are!',
  thanks: 'For me? Oh, thank you!',
  home: 'That’s it. We’re going home.',
  warn: 'Call her back! Right now!',
  fine: 'Yeah, I’m fine, love.',
  guys: 'Yeah, we’re all here.',
  quiet: 'I’m somewhere quiet.',
  good: 'I’m safe. I promise.',
  lift: 'Yeah, I’ve got a ride.',
  later: 'I’ll call you soon.',
  stumble: 'I’m fine! I mean… um…',
  wrong: 'What police? I mean… hi.',
  mumble: 'I, uh… I forget.',
} as const
export type Line = keyof typeof dialogue
export const answers = {
  okay: 'fine',
  friends: 'guys',
  safe: 'good',
  whisper: 'quiet',
  strange: 'fine',
  ride: 'lift',
  promise: 'later',
  worried: 'good',
  scared: 'good',
} as const
export type Question = keyof typeof answers
export const crewPitches = [0.88, 0.935, 0.98, 1.02, 1.065, 1.115]
export const partnerPitches = [0.92, 0.98, 1.04, 1.1]
export function voicePitch(i: number, seed: number, female: boolean) {
  const rates = female ? partnerPitches : crewPitches
  // Only Brandon, Dominic, Brody and Vince have partners.
  const slot = female && i === 5 ? 3 : i
  return rates[(slot + Math.abs(seed)) % rates.length]
}

export function phoneRate(line: Line,i:number,seed:number,female:boolean,soft:boolean){
  const pitch=voicePitch(i,seed,female)
  // A forwarded warning only remains in the receiver's ear for 1.9 s.
  if(line==='warn')return Math.max(1.02,pitch)
  if(line==='worried'||line==='scared'||line==='looking')return pitch*1.055
  return pitch*(soft ? .965 : 1)
}
