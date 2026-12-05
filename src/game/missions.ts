export type ObjectiveId =
  | 'lighting'
  | 'tablet'
  | 'crew'
  | 'tactical'
  | 'archives'
  | 'uplink'
  | 'dossier'
// The existing computer reports its Experience tab as diagnostics.
export type MissionId = ObjectiveId | 'diagnostics'

export const missions: {
  id: ObjectiveId
  title: string
  action: string
  inspectionHint?: string
}[] = [
  {
    id: 'crew',
    inspectionHint:
      'Go to the glowing Crew Access screen. Look at it and press E.',
    title: 'Verify crew identity',
    action:
      'Arrival room → Aim at Crew Access beside the secured bulkhead and press E once. Your full record remains available in the Central Archive.',
  },
  {
    id: 'tactical',
    inspectionHint:
      'Inspect the central tactical table. Look at its glowing rim and press E.',
    title: 'Review tactical diagnostics',
    action:
      'Central tactical table → Press E to inspect the communications relay report.',
  },
  {
    id: 'archives',
    inspectionHint:
      'Review ship archives to identify the cause of the damage. Forward port Central Archive.',
    title: 'Review expedition archives',
    action:
      'Forward port Central Archive → Open a project or review Service Record. Professional information is always available.',
  },
  {
    id: 'uplink',
    inspectionHint:
      'Report the findings to Mission Control. Forward starboard Earth Communications.',
    title: 'Contact Mission Control',
    action:
      'Forward starboard Earth Communications → Send a real message or choose Skip to log a fictional status report without sending email.',
  },
  {
    id: 'dossier',
    inspectionHint:
      'Retrieve the crew dossier from the rear starboard Personal Workstation.',
    title: 'Download crew dossier',
    action:
      'Rear starboard → Personal Workstation · Press E, then open Crew Dossier.pdf or choose Skip dossier. Central Archive also offers the real CV.',
  },
]

export function completeMission(
  completed: ObjectiveId[],
  id: MissionId,
): ObjectiveId[] {
  // A mailto click is not evidence of a successful transmission.
  if (id === 'uplink') return completed
  const objective = id === 'diagnostics' ? 'archives' : id
  return completed.includes(objective) ? completed : [...completed, objective]
}

/** Internal power/tablet activity flags never count as playable objectives. */
export function completedObjectiveCount(completed: readonly ObjectiveId[]) {
  return missions.filter((mission) => completed.includes(mission.id)).length
}

/** The table has just been inspected; direct the visitor to the next station. */
export function getTacticalGuidance(
  completed: readonly ObjectiveId[],
  relayReady = true,
) {
  const next = missions.find(
    (mission) =>
      mission.id !== 'crew' &&
      mission.id !== 'tactical' &&
      !completed.includes(mission.id),
  )
  return withRelayGuidance(next ?? null, relayReady)
}

export function withRelayGuidance(
  objective: (typeof missions)[number] | null,
  relayReady: boolean,
) {
  if (objective?.id !== 'uplink' || relayReady) return objective
  return {
    ...objective,
    title: 'Restore the communications relay',
    inspectionHint:
      'Repair the glowing Relay Patch Panel beside the photograph display, left of the bridge entrance.',
    action:
      'Bridge entrance → Reconnect POWER, SIGNAL and SYNC at the Relay Patch Panel to unlock Earth Communications.',
  }
}
