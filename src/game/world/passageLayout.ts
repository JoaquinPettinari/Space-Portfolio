import { ENTRY_OFFSET } from './bridgeLayout'
import {
  TRANSITION_CENTER,
  TRANSITION_END,
  TRANSITION_START,
} from './bridgePlacement'
import type { StaticPanel } from './StaticPanels'

export const PANORAMIC_BAY_ASSET = '/models/cruz-del-sur-panoramic-bay.glb'

export const PASSAGE_START = 5.1
export const PASSAGE_DEPTH = ENTRY_OFFSET + 0.1
export const PASSAGE_CENTER = PASSAGE_START + PASSAGE_DEPTH / 2
export const BAY_DEPTH = PASSAGE_DEPTH / 3
export const BAY_CENTERS = Array.from(
  { length: 3 },
  (_, i) => PASSAGE_START + (i + 0.5) * BAY_DEPTH,
)
export const PASSAGE_PROFILE = [
  [1.65, 0.1],
  [2.05, 0.85],
  [2.05, 2.4],
  [1.65, 3.2],
] as const
export const COLLAR_DEPTH = 0.12
export const COLLAR_OPENING = { width: 2.68, height: 2.5 } as const
export const COLLAR_CENTERS = [
  PASSAGE_START + COLLAR_DEPTH / 2,
  PASSAGE_START + PASSAGE_DEPTH - COLLAR_DEPTH / 2,
]

export const PASSAGE_WALLS = [-1, 1].flatMap((side) =>
  PASSAGE_PROFILE.slice(1).map((point, i) => {
    const a = PASSAGE_PROFILE[i]
    const dx = side * (point[0] - a[0])
    const dy = point[1] - a[1]
    return {
      position: [
        (side * (a[0] + point[0])) / 2,
        (a[1] + point[1]) / 2,
        PASSAGE_CENTER,
      ] as [number, number, number],
      rotation: [0, 0, -Math.atan2(dx, dy)] as [number, number, number],
      halfLength: Math.hypot(dx, dy) / 2,
    }
  }),
)

// Three convex sections leave an unobstructed opening matching both existing frames.
export const COLLAR_POLYGONS: [number, number][][] = [
  ...[-1, 1].map((side) =>
    [
      [1.34, 0],
      [1.65, 0],
      [2.05, 0.85],
      [2.05, 2.4],
      [1.65, 3.2],
      [1.34, 3.2],
    ].map(([x, y]) => [side * x, y] as [number, number]),
  ),
  [
    [-1.34, 2.5],
    [1.34, 2.5],
    [1.34, 3.2],
    [-1.34, 3.2],
  ],
]

// The display cabinets stop short of the roof and deck. Seat the returns
// behind the existing fascia, overlapping the outer shell at both ends.
const returnDepth = TRANSITION_END - TRANSITION_START + 0.08
const backPlate = '#383c40'
const strip = '#ffc384'
export const PASSAGE_FINISHES: StaticPanel[] = [
  // Underlap both deck plates, including the corners outside the door sill.
  {
    at: [0, -0.082, TRANSITION_START - 0.04],
    size: [3.94, 0.06, 0.32],
    color: backPlate,
  },
  ...[-1, 1].flatMap((side): StaticPanel[] => [
    {
      at: [side * 1.73, 3.11, TRANSITION_CENTER],
      size: [0.56, 0.14, returnDepth],
      color: backPlate,
    },
    {
      at: [side * 1.94, 1.51, TRANSITION_CENTER],
      size: [0.075, 3.12, returnDepth],
      color: backPlate,
    },
    {
      at: [side * 1.73, -0.063, TRANSITION_CENTER],
      size: [0.56, 0.11, returnDepth],
      color: backPlate,
    },
    // The fixed arch faces the passage, clear of the leaf travel behind it.
    {
      at: [side * 1.515, 1.32, 10.875],
      size: [0.244, 2.64, 0.155],
      color: backPlate,
    },
    {
      at: [side * 1.51, 1.7, 10.788],
      size: [0.035, 0.57, 0.022],
      color: strip,
      glow: true,
    },
    {
      at: [side * 1.51, 0.39, 10.788],
      size: [0.035, 0.29, 0.022],
      color: strip,
      glow: true,
    },
  ]),
  { at: [0, 2.733, 10.861], size: [3.26, 0.36, 0.165], color: backPlate },
  {
    at: [0, 2.691, 10.77],
    size: [1.19, 0.034, 0.024],
    color: strip,
    glow: true,
  },
]
