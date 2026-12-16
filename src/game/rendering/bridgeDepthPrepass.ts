import { Mesh, type Object3D } from 'three'
import { installOpaqueDepthProxy } from './opaqueDepthProxy'

// Measured at the table: these opaque batches shade pixels later covered by
// their own trim, the display surface or ceiling inserts. Keep exact geometry.
const measuredBatches = new Set([
  'REFINED_bridge_tactical_BRIDGE_V15_Metal001',
  'REFINED_bridge_tactical_BRIDGE_V15_Graphite001',
  'APPROVED_CEILING_7',
])

/** Install before lighting shader hooks; never duplicate an existing depth pass. */
export function installBridgeDepthPrepass(root: Object3D) {
  const meshes: Mesh[] = []
  root.traverse((object) => {
    if (
      object instanceof Mesh &&
      measuredBatches.has(object.name) &&
      !object.children.some((child) =>
        child.name.endsWith(':opaque-depth-proxy'),
      )
    )
      meshes.push(object)
  })
  const cleanup = meshes.map(installOpaqueDepthProxy)
  return () => cleanup.forEach((dispose) => dispose())
}
