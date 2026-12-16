import { createTacticalShipModel } from '../../scripts/assets/tacticalShipGeometry'
import { loadTacticalSource } from '../../scripts/assets/tacticalSources'
import { encodeTacticalGlb } from '../../scripts/assets/tacticalGlb'
import {
  assembleCurrentShip,
  CABIN_MASTER_ASSET,
  CABIN_MASTER_LEAVES_ASSET,
} from '../../src/game/world/cabinMaster'
import { UNIFIED_ENVELOPE_ASSET } from '../../src/game/world/unifiedShipAssets'

/** Rebuild the pre-optimization miniature without changing the production asset. */
export async function tacticalReference() {
  const sources = await Promise.all(
    [UNIFIED_ENVELOPE_ASSET, CABIN_MASTER_ASSET, CABIN_MASTER_LEAVES_ASSET].map(
      (path) =>
        loadTacticalSource(new URL('../../public' + path, import.meta.url)),
    ),
  )
  const original = createTacticalShipModel(
    assembleCurrentShip(sources[0].scene, sources[1].scene, sources[2].scene),
  )
  try {
    return encodeTacticalGlb(original.surface, original.edges, {})
  } finally {
    original.dispose()
  }
}
