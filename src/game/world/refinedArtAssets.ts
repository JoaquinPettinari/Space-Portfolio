import { PlaneGeometry } from 'three'

export const REFINED_BRIDGE_ASSET = '/models/cruz-del-sur-clean-bridge.glb'
export const REFINED_ARRIVAL_ASSET =
  '/models/cruz-del-sur-reference-arrival.glb'
export const REFINED_DETAILS_ASSET =
  '/models/cruz-del-sur-reference-details-galley-ready.glb'
export const CONSOLE_ATLAS = '/textures/cruz-del-sur/monitor-panels.webp'
export const TACTICAL_SURFACE = '/textures/cruz-del-sur/tactical-surface.webp'

export type ConsoleKind = 'personal' | 'arcade' | 'computer' | 'communications'
const displayTiles: Record<ConsoleKind, readonly [number, number]> = {
  personal: [0, 0],
  arcade: [1, 0],
  computer: [0, 1],
  communications: [1, 1],
}

/** UVs select one panel while all terminals share a single GPU texture. */
export function createConsoleScreenGeometry(
  kind: ConsoleKind,
  width: number,
  height: number,
) {
  // The inner lip rises from the glass to clear the Blender shell. The rim
  // uses the outer 32 pixels of each 768 × 512 panel, in the same draw.
  const side = kind === 'personal' || kind === 'arcade'
  const dx = width / 2
  const dy = height / 2
  const xs = [-dx - 0.064, -dx - 0.009, -dx, dx, dx + 0.009, dx + 0.064]
  const ys = [
    dy + (side ? 0.105 : 0.064),
    dy + 0.009,
    dy,
    -dy,
    -dy - 0.009,
    -dy - (side ? 0.078 : 0.064),
  ]
  const u = [0, 29, 32, 736, 739, 768]
  const v = [512, 483, 480, 32, 29, 0]
  const geometry = new PlaneGeometry(width, height, 5, 5)
  const { position, uv } = geometry.attributes
  const [x, y] = displayTiles[kind]
  for (let i = 0; i < uv.count; i++) {
    const col = i % 6
    const row = Math.floor(i / 6)
    const rim = col < 2 || col > 3 || row < 2 || row > 3
    position.setXYZ(i, xs[col], ys[row], rim ? (side ? 0.034 : 0.019) : 0)
    uv.setXY(i, (u[col] / 768 + x) / 2, (v[row] / 512 + y) / 2)
  }
  return geometry
}
