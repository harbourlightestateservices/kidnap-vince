import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { streetScripts, phoneScripts, phoneTrack } from '../shared/voiceClips'
import { partnerPitches, crewPitches } from '../shared/dialogue'
import { stories } from '../shared/stories'
it('has a matching playable clip for every named person, clue, reaction and phone part', () => {
  const clips = new Set(streetScripts.values())
  expect(clips.size).toEqual(streetScripts.size)
  for (const story of stories)
    for (const clue of story.clues)
      expect(streetScripts.has(story.hook + ' ' + story.ask + ' ' + clue)).toBe(true)
  for (const key of phoneScripts)
    for (let slot = 0; slot < 6; slot++)
      for (let seed = 0; seed < 6; seed++) clips.add(phoneTrack(key, slot, seed))
  for (const id of clips) {
    const bytes = readFileSync('public/voices/' + id + '.mp3')
    expect(bytes.length, id).toBeGreaterThan(900)
    expect(bytes.includes(Buffer.from('ID3')) || bytes[0] === 255, id).toBe(true)
  }
  expect(clips.size).toBeGreaterThan(140)
  expect(
    new Set([0, 1, 2, 5].map((i) => phoneTrack('okay', i, 8) + partnerPitches[i === 5 ? 3 : i])).size,
  ).toBe(4)
  expect(new Set(crewPitches.map((v, i) => phoneTrack('good', i, 11) + v)).size).toBe(6)
})
