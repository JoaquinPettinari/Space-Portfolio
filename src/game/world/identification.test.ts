import { expect, it } from 'vitest'
import {
  advanceIdentification,
  cardClipTime,
  identificationReach,
  IDENTIFICATION_DURATION,
  WITHDRAWAL_START,
  IDENTIFICATION_CONTACT_TIME,
  IDENTIFICATION_SCAN_TIME,
} from './identification'
import gestureTiming from './gestureTiming.json'

it('reaches contact before scanning even when a frame stalls', () => {
  const contact = advanceIdentification(0.4, 100, false)
  expect(contact).toBe(IDENTIFICATION_CONTACT_TIME)
  expect(contact).toBeLessThan(IDENTIFICATION_SCAN_TIME)
  expect(identificationReach(contact)).toBe(1)
  const scan = advanceIdentification(contact, 100, false)
  expect(scan).toBe(IDENTIFICATION_SCAN_TIME)
  expect(identificationReach(scan)).toBe(1)
  const release = advanceIdentification(scan, 100, false)
  expect(release).toBe(WITHDRAWAL_START)
  expect(advanceIdentification(release, 100, false)).toBe(
    IDENTIFICATION_DURATION,
  )
})

it('freezes every phase while paused without consuming a pending action', () => {
  for (const elapsed of [
    0,
    0.4,
    IDENTIFICATION_CONTACT_TIME,
    IDENTIFICATION_SCAN_TIME,
    1,
  ])
    expect(advanceIdentification(elapsed, 10, true)).toBe(elapsed)
  expect(advanceIdentification(0.4, -1, false)).toBe(0.4)
})

it('finishes after holding and withdrawing across ordinary frame rates', () => {
  for (const fps of [5, 30, 60, 144]) {
    let elapsed = 0
    let contactSeen = false
    for (let frame = 0; frame < fps * 4; frame++) {
      elapsed = advanceIdentification(elapsed, 1 / fps, false)
      if (elapsed === IDENTIFICATION_CONTACT_TIME) contactSeen = true
      if (elapsed >= IDENTIFICATION_SCAN_TIME) expect(contactSeen).toBe(true)
    }
    expect(elapsed).toBe(IDENTIFICATION_DURATION)
  }
  expect(identificationReach(WITHDRAWAL_START)).toBe(1)
  const halfway = (WITHDRAWAL_START + IDENTIFICATION_DURATION) / 2
  expect(identificationReach(halfway)).toBeCloseTo(0.5)
})

it('keeps the card flush while reading and uses the original withdrawal speed', () => {
  expect(cardClipTime(0.2, false)).toBe(0.2)
  for (
    let time = IDENTIFICATION_CONTACT_TIME;
    time < WITHDRAWAL_START;
    time += 0.01
  ) {
    expect(identificationReach(time)).toBe(1)
    const clipTime = cardClipTime(time, false)
    expect(clipTime).toBeGreaterThanOrEqual(IDENTIFICATION_CONTACT_TIME)
    expect(clipTime).toBeLessThanOrEqual(gestureTiming.card.holdUntil)
    expect(clipTime).toBeGreaterThan(cardClipTime(time - 0.01, false))
  }
  expect(cardClipTime(IDENTIFICATION_SCAN_TIME, false)).toBe(
    IDENTIFICATION_SCAN_TIME,
  )
  expect(cardClipTime(WITHDRAWAL_START, false)).toBeCloseTo(
    gestureTiming.card.holdUntil,
  )
  expect(cardClipTime(WITHDRAWAL_START + 0.1, false)).toBeCloseTo(
    gestureTiming.card.holdUntil + 0.1,
  )
  expect(cardClipTime(IDENTIFICATION_DURATION, false)).toBeCloseTo(
    gestureTiming.card.duration,
  )
})

it('keeps a static contact pose throughout reduced motion', () => {
  for (const time of [
    0,
    IDENTIFICATION_SCAN_TIME,
    WITHDRAWAL_START,
    IDENTIFICATION_DURATION,
  ])
    expect(cardClipTime(time, true)).toBe(IDENTIFICATION_CONTACT_TIME)
})

it('reports bounded semantic progress through reach, hold and withdrawal', () => {
  expect(identificationReach(0)).toBe(0)
  expect(identificationReach(IDENTIFICATION_CONTACT_TIME)).toBe(1)
  expect(identificationReach(IDENTIFICATION_DURATION)).toBe(0)
  for (let time = -0.1; time <= IDENTIFICATION_DURATION + 0.1; time += 0.01) {
    expect(identificationReach(time)).toBeGreaterThanOrEqual(0)
    expect(identificationReach(time)).toBeLessThanOrEqual(1)
  }
})
