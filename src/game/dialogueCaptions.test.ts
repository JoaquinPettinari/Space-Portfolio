import { expect, it } from 'vitest'
import { dialogueManifest } from './dialogueManifest'
import { dialogueCueIndex, getDialogueCues } from './dialogueCaptions'

it('preserves approved wording and capitalizes each fragment across readable, ordered cues', () => {
  for (const line of Object.values(dialogueManifest)) {
    const cues = getDialogueCues(line)
    expect(
      cues
        .map((cue) => cue.text)
        .join(' ')
        .toLowerCase(),
    ).toBe(line.caption.toLowerCase())
    for (const cue of cues) {
      const firstLetter = cue.text.match(/\p{L}/u)![0]
      expect(firstLetter).toBe(firstLetter.toLocaleUpperCase())
    }
    expect(cues[0].startMs).toBe(0)
    expect(cues.every((cue) => cue.text.length <= 76)).toBe(true)
    expect(cues.at(-1)!.startMs).toBeLessThan(line.durationMs)
    for (let index = 0; index < cues.length; index++) {
      expect(dialogueCueIndex(cues, cues[index].startMs)).toBe(index)
    }
  }
})
