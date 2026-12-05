import { useInteriorFixture } from './useInteriorFixture'
import { StaticPanels, type StaticPanel } from './StaticPanels'
import { WARM_PRACTICAL_COLOR } from './warmPracticals'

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
  for (const z of [0.6, -0.5, -1.6, -2.7, -3.8, -4.9]) {
    panels.push({
      at: [side * 1.85, 0.018, z],
      size: [0.085, 0.024, 0.86],
      color: '#172126',
    })
    panels.push({
      at: [side * 1.85, 0.034, z],
      size: [0.025, 0.012, 0.73],
      color: WARM_PRACTICAL_COLOR,
      glow: true,
    })
  }
}

/** Approved Blender ceiling in world coordinates; static finishes share batches. */
export function BridgeArchitecturalFinish() {
  const { model } = useInteriorFixture(
    '/models/cruz-del-sur-sculpted-ceiling.glb',
  )
  return (
    <group name="bridge-approved-architectural-finish">
      <primitive object={model.root} dispose={null} />
      <StaticPanels panels={panels} />
    </group>
  )
}
