import { BOW_EDGES, SIDE_WINDOW, roofHeight, segmentPose } from './bridgeLayout'
import type { StaticPanel } from './StaticPanels'
import { WARM_PRACTICAL_COLOR } from './warmPracticals'

export const BRIDGE_WALL_PANELS: StaticPanel[] = []
const add = (
  at: StaticPanel['at'],
  size: StaticPanel['size'],
  color = '#252b31',
  glow = false,
  yaw = 0,
) => BRIDGE_WALL_PANELS.push({ at, size, color, glow, yaw })
for (const [a, b] of BOW_EDGES) {
  const edge = segmentPose(a, b),
    left = roofHeight(a[1]),
    right = roofHeight(b[1])
  const place = (
    x: number,
    y: number,
    z: number,
    size: StaticPanel['size'],
    color?: string,
    glow = false,
  ) =>
    add(
      [
        edge.x + Math.cos(edge.yaw) * x + Math.sin(edge.yaw) * z,
        y,
        edge.z - Math.sin(edge.yaw) * x + Math.cos(edge.yaw) * z,
      ],
      size,
      color,
      glow,
      edge.yaw,
    )
  for (const end of [-1, 1])
    place(
      end * (edge.length / 2 - 0.055),
      (0.8 + (end < 0 ? left : right)) / 2,
      0,
      [0.11, (end < 0 ? left : right) - 0.8, 0.22],
    )
  place(0, 0.82, 0.11, [edge.length - 0.2, 0.025, 0.025], '#e8ad70', true)
}
for (const side of [-1, 1]) {
  {
    const { bottom, top, divisions } = SIDE_WINDOW
    const start = divisions[0],
      end = divisions[divisions.length - 1]
    add([side * 4.8, 2.05, (end + 5.1) / 2], [0.2, 2.5, 5.1 - end], '#242d34')
    add(
      [side * 4.8, (0.8 + bottom) / 2, (start + end) / 2],
      [0.2, bottom - 0.8, end - start],
    )
    add(
      [side * 4.8, (top + 3.3) / 2, (start + end) / 2],
      [0.2, 3.3 - top, end - start],
    )
    const frame = (y: number, z: number, height: number, length: number) => {
      // Recessed seal, structural rail and satin face form a stepped profile.
      add(
        [side * 4.78, y, z],
        [0.08, height + 0.035, length + 0.035],
        '#111c24',
      )
      add([side * 4.72, y, z], [0.18, height, length])
      BRIDGE_WALL_PANELS.push({
        at: [side * 4.617, y, z],
        size: [
          0.026,
          Math.max(0.032, height - 0.04),
          Math.max(0.032, length - 0.04),
        ],
        color: '#59636a',
        metalness: 0.65,
        roughness: 0.4,
      })
    }
    for (const z of divisions) {
      frame((bottom + top) / 2, z, top - bottom, 0.075)
      for (const y of [bottom, top]) {
        // Small joint covers hide the meeting of the horizontal and vertical rails.
        add([side * 4.59, y, z], [0.035, 0.105, 0.105])
        add([side * 4.568, y, z], [0.009, 0.025, 0.025], '#111c24')
      }
      for (const y of [bottom + 0.09, top - 0.09]) {
        add([side * 4.595, y, z], [0.018, 0.032, 0.032], '#111c24')
      }
    }
    for (const y of [bottom, top])
      frame(y, (start + end) / 2, 0.075, end - start)
    divisions.slice(0, -1).forEach((from, index) => {
      const to = divisions[index + 1],
        center = (from + to) / 2
      // A shallow service sill ties each pane into the cabinetry below it.
      add([side * 4.62, bottom - 0.07, center], [0.29, 0.055, to - from - 0.12])
      add(
        [side * 4.468, bottom - 0.07, center],
        [0.012, 0.018, to - from - 0.18],
        '#111c24',
      )
      for (const end of [-1, 1]) {
        const z = center + (end * (to - from - 0.3)) / 2
        // Recessed service marks stay below the glass and away from screen focus.
        for (const offset of [-0.035, 0, 0.035])
          add(
            [side * 4.459, bottom - 0.07, z + offset],
            [0.008, 0.012, 0.014],
            '#59636a',
          )
      }
      // Shielded warm diffusers stay above and below the monitor sightline.
      for (const y of [bottom + 0.055, top - 0.055]) {
        add(
          [side * 4.65, y, center],
          [0.07, 0.045, to - from - 0.16],
          '#111c24',
        )
        add(
          [side * 4.609, y, center],
          [0.012, 0.014, to - from - 0.22],
          WARM_PRACTICAL_COLOR,
          true,
        )
      }
    })
  }
  // The new window rail replaces the old duplicate upright at Z=1.2.
  add([side * 4.66, 2.2, 4.45], [0.08, 2.3, 0.1])
  add([side * 4.66, 3.28, 2.65], [0.07, 0.045, 4.1], '#ffd09a', true)
  for (const z of [0.65, 1.7, 2.75, 3.8, 4.85]) {
    if (z < SIDE_WINDOW.divisions[3]) continue
    add([side * 4.685, 1.94, z], [0.025, 2.06, 0.97], '#303b43')
    add([side * 4.663, 2.86, z], [0.016, 0.018, 0.75], '#111c24')
    add([side * 4.66, 1.02, z], [0.02, 0.018, 0.74], '#111c24')
  }
  // The port expedition display replaces these old side-wall accents.
  if (side > 0) {
    for (let i = 0; i < 7; i++)
      add(
        [side * 4.65, 1.25 + i * 0.052, 4.68],
        [0.025, 0.019, 0.58],
        '#111c24',
      )
    add([side * 4.652, 2.48, 4.68], [0.025, 0.026, 0.42], '#e8ad70', true)
  }
}
