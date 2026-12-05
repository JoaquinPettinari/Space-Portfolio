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
  return hovered || reduced
    ? 1
    : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(seconds * Math.PI))
}
