import { RADIO_BUTTONS } from '../radioControls'
import type { CoffeeState } from '../coffee'
import type { StationTarget } from './station'
import type { BulkheadPhase } from '../world/bulkhead'

export function interactionHint(
  target: StationTarget,
  lightsOn: boolean,
  coffee: CoffeeState['phase'],
  bulkhead: BulkheadPhase = 'closed',
) {
  const button = RADIO_BUTTONS.find((entry) => entry.action === target)
  if (button) return 'E ' + button.label
  switch (target) {
    case 'relay':
      return 'E Repair communications relay'
    case 'navigation':
      return 'E Exterior inspection'
    case 'docking':
      return 'E Open docking hatch'
    case 'tactical':
      return 'E Tactical Table'
    case 'crew':
      return 'E Crew Access'
    case 'bulkhead':
      if (bulkhead === 'unlocking') return 'Bulkhead unlocking…'
      if (bulkhead === 'opening') return 'Bulkhead opening…'
      if (bulkhead === 'open') return 'Bulkhead open'
      return 'Use Crew Access to open the bulkhead'
    case 'coffee':
      if (coffee === 'brewing') return 'Coffee brewing…'
      return coffee === 'ready' ? 'E Drink coffee' : 'E Brew coffee'
    case 'lighting':
      return lightsOn ? 'Auxiliary power online' : 'E Restore lighting'
    case 'personal':
      return 'E Personal Workstation'
    case 'arcade':
      return 'E Recreation Terminal'
    case 'communications':
      return 'E Earth Communications'
    case 'computer':
      return 'E Use computer'
    case 'dossier':
      return 'E Download crew dossier (CV / PDF)'
    case null:
      return ''
    default:
      return ''
  }
}
