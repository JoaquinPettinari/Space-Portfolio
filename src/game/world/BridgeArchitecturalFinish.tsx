import { useInteriorFixture } from './useInteriorFixture'
import { StaticPanels, type StaticPanel } from './StaticPanels'

const panels: StaticPanel[] = []
for (const side of [-1, 1]) {
  // Close the gap left between the replacement arch clearance and the rear wall.
  panels.push({
    at: [side * 2.5, 1.65, 2.22],
    size: [0.8, 3.3, 0.12],
    color: '#30383d',
    roughness: 0.48,
    metalness: 0.55,
  })
  panels.push({
    at: [side * 2.5, 0.13, 2.13],
    size: [0.8, 0.14, 0.08],
    color: '#192329',
  })
}

/** Blender fixtures in world coordinates share the cabin reflection. */
export function BridgeArchitecturalFinish() {
  const { model } = useInteriorFixture(
    '/models/cruz-del-sur-sculpted-ceiling.glb',
  )
  const { model: deck } = useInteriorFixture(
    '/models/cruz-del-sur-bridge-deck.glb',
  )
  const { model: instruments } = useInteriorFixture(
    '/models/cruz-del-sur-bridge-instruments.glb',
  )
  return (
    <group name="bridge-approved-architectural-finish">
      <primitive object={model.root} dispose={null} />
      <primitive object={deck.root} dispose={null} />
      <primitive object={instruments.root} dispose={null} />
      <StaticPanels panels={panels} />
    </group>
  )
}
