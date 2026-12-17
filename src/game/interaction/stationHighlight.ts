import type { ObjectiveId } from '../missions'
import type { TerminalKind } from './station'

const destinations: Record<ObjectiveId, TerminalKind | null> = {
  lighting: null,
  tablet: null,
  crew: 'crew',
  tactical: 'tactical',
  archives: 'computer',
  uplink: 'communications',
  dossier: 'personal',
}

export function objectiveStation(
  objective: ObjectiveId | undefined,
  relayReady = true,
) {
  if (objective === 'uplink' && !relayReady) return 'relay'
  return objective ? destinations[objective] : null
}

export function highlightOpacity(
  hovered: boolean,
  reduced: boolean,
  seconds: number,
) {
  // One smooth pulse every 1.6 s. Keep a faint locator at the trough.
  if (hovered || reduced) return 1
  return 0.57 + 0.43 * Math.cos((seconds * 2 * Math.PI) / 1.6)
}
