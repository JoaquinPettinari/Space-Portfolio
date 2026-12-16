import { BridgeArchitecturalFinish } from './BridgeArchitecturalFinish'
import { isWarmPractical, warmPractical } from './warmPracticals'
import { Bvh, useGLTF } from '@react-three/drei'
import { CuboidCollider } from '@react-three/rapier'
import { TRANSITION_CENTER } from './bridgePlacement'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { Mesh, MeshStandardMaterial } from 'three'
import { StaticPanels } from './StaticPanels'
import { trimTransitionBackPanels } from './transitionLayout'
import { BridgeEnclosure } from './BridgeEnclosure'
import { installOpaqueDepthProxy } from '../rendering/opaqueDepthProxy'

// Keep the starboard closure. The port display has its own authored back:
// the old full-height panel behind it is no longer part of this corner.
const backPanels = trimTransitionBackPanels([
  {
    at: [3.07, 1.65, 2.13],
    size: [3.46, 3.3, 0.06] as const,
    color: '#272b2f',
    metalness: 0.35,
    roughness: 0.65,
  },
])

/** Static Blender architecture. Screen hit targets and physics remain independent. */
export function BridgeInterior() {
  const { scene } = useGLTF('/models/cruz-del-sur-clean-bridge-relay-ready.glb')
  const { root, finishes } = useMemo(() => {
    const root = scene.clone(true)
    // The replacement deck keeps the cutouts for the original grille slats.
    root
      .getObjectByName(
        'REFINED_bridge_static_CDS_DETAIL_Graphite_deck_-_restrained_foot_traffic',
      )
      ?.removeFromParent()
    const finishes = new Map<MeshStandardMaterial, MeshStandardMaterial>()
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const originals = Array.isArray(object.material)
        ? object.material
        : [object.material]
      const updated = originals.map((material) => {
        if (!(material instanceof MeshStandardMaterial)) return material
        const lamp = isWarmPractical(material)
        const metal = material.name.startsWith('BRIDGE V15 Metal.')
        const graphite = material.name.startsWith('BRIDGE V15 Graphite.')
        if (!lamp && !metal && !graphite) return material
        let finish = finishes.get(material)
        if (!finish) {
          finish = material.clone()
          if (lamp) warmPractical(finish)
          else {
            finish.emissive.set(metal ? '#292723' : '#14191f')
          }
          finishes.set(material, finish)
        }
        return finish
      })
      object.material = Array.isArray(object.material) ? updated : updated[0]
    })
    return { root, finishes }
  }, [scene])
  useLayoutEffect(() => {
    const meshes: Mesh[] = []
    root.traverse((object) => {
      if (
        object instanceof Mesh &&
        object.name.startsWith('REFINED_bridge_static_')
      )
        meshes.push(object)
    })
    const dispose = meshes.map(installOpaqueDepthProxy)
    return () => dispose.forEach((cleanup) => cleanup())
  }, [root])
  useEffect(
    () => () => finishes.forEach((material) => material.dispose()),
    [finishes],
  )
  return (
    <>
      <BridgeEnclosure />
      <BridgeArchitecturalFinish />
      <StaticPanels panels={backPanels} />
      {/* Spatial index accelerates exact triangle hits without changing the mesh. */}
      <Bvh indirect>
        <primitive object={root} dispose={null} />
      </Bvh>
      {[-1, 1].map((side) => (
        <CuboidCollider
          key={side}
          position={[side * 1.7, 1.65, TRANSITION_CENTER]}
          args={[0.2, 1.65, 1.5]}
        />
      ))}
      {/* The new central pilasters project beyond the recessed shelf collider. */}
      {[-1, 1].map((side) => (
        <CuboidCollider
          key={`pilaster-${side}`}
          position={[side * 1.57, 1.25, TRANSITION_CENTER]}
          args={[0.23, 1.25, 0.125]}
        />
      ))}
      <CuboidCollider
        position={[0, 3.115, TRANSITION_CENTER]}
        args={[1.5, 0.075, 1.5]}
      />
    </>
  )
}
