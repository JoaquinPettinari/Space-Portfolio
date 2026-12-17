import { advanceContactGesture, smoothGesture } from './physicalPress'
import gestureTiming from './gestureTiming.json'

export type IdentityPhase = 'idle' | 'presenting' | 'scanning' | 'verified'
export const IDENTIFICATION_CONTACT_TIME = gestureTiming.card.contact
export const IDENTIFICATION_SCAN_TIME = gestureTiming.card.action

// Extend only the settling phase, preserving approach, scan and withdrawal.
const EXTRA_HOLD = 0.28
export const WITHDRAWAL_START = gestureTiming.card.holdUntil + EXTRA_HOLD
export const IDENTIFICATION_DURATION = gestureTiming.card.duration + EXTRA_HOLD
const readerTiming = {
  ...gestureTiming.card,
  duration: IDENTIFICATION_DURATION,
}
export const CARD_READER_SURFACE_Z = 0.157

export function advanceIdentification(
  elapsed: number,
  delta: number,
  paused: boolean,
) {
  if (paused) return elapsed
  const next = advanceContactGesture(elapsed, delta, readerTiming)
  if (elapsed < WITHDRAWAL_START && next > WITHDRAWAL_START)
    return WITHDRAWAL_START
  return next
}

export function cardClipTime(elapsed: number, reducedMotion: boolean) {
  if (reducedMotion) return IDENTIFICATION_CONTACT_TIME
  if (elapsed >= WITHDRAWAL_START) return elapsed - EXTRA_HOLD
  if (elapsed <= IDENTIFICATION_SCAN_TIME) return elapsed
  const progress =
    (elapsed - IDENTIFICATION_SCAN_TIME) /
    (WITHDRAWAL_START - IDENTIFICATION_SCAN_TIME)
  return (
    IDENTIFICATION_SCAN_TIME +
    progress * (gestureTiming.card.holdUntil - IDENTIFICATION_SCAN_TIME)
  )
}

/** Blend the wrist arc out completely before touching the reader. */
export function identificationReach(elapsed: number) {
  const linear =
    elapsed < IDENTIFICATION_CONTACT_TIME
      ? Math.max(0, elapsed / IDENTIFICATION_CONTACT_TIME)
      : elapsed < WITHDRAWAL_START
        ? 1
        : Math.max(
            0,
            (IDENTIFICATION_DURATION - elapsed) /
              (IDENTIFICATION_DURATION - WITHDRAWAL_START),
          )
  return smoothGesture(linear)
}
