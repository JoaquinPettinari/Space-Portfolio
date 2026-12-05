import type { StaticPanel } from './StaticPanels'

/** Align the relay face (authored Z=2.015) with the adjacent cabinet at Z=1.3. */
export const RELAY_MOUNT_OFFSET_Z = -0.7

/** Solid returns join the forward mounting wall to the existing pressure wall. */
export const RELAY_MOUNT_RETURNS: readonly StaticPanel[] = [
  { at: [-3.43, 1.675, 1.89], size: [0.04, 3.35, 0.79] },
  { at: [-1.87, 1.675, 1.89], size: [0.04, 3.35, 0.79] },
  { at: [-2.65, 0.025, 1.89], size: [1.6, 0.05, 0.79] },
  { at: [-2.65, 3.325, 1.89], size: [1.6, 0.05, 0.79] },
].map((panel) => ({
  at: panel.at as [number, number, number],
  size: panel.size as [number, number, number],
  color: '#242b2e',
  metalness: 0.45,
  roughness: 0.56,
}))
