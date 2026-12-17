import {
  TERMINAL_SCREENS,
  SCREEN_POSITION,
  COMMUNICATIONS_POSITION,
  PERSONAL_POSITION,
  CREW_ACCESS_POSITION,
  COFFEE_POSITION,
  TABLE_POSITION,
} from '../interaction/station'
import { PLAYER_SPAWN_POSITION } from '../player/jump'
import { BRIDGE_OUTLINE, BOW_EDGES, CONSOLE_PATH } from '../world/bridgeLayout'
import type { ObjectiveId } from '../missions'
import {
  ARRIVAL_DEPTH,
  ARRIVAL_ORIGIN_Z,
  ARRIVAL_PLAN_SCALE,
  arrivalSurface,
} from '../world/arrivalRoomLayout'
import { ENTRY_DOCKING_DEPTH } from '../world/entryLayout'
import {
  BRIDGE_OFFSET_Z,
  TRANSITION_START,
  TRANSITION_END,
} from '../world/bridgePlacement'

const arrivalOutline: [number, number][] = [
  [4.2, ARRIVAL_ORIGIN_Z],
  [4.2, ENTRY_DOCKING_DEPTH],
  ...Array.from({ length: 13 }, (_, i): [number, number] => {
    const depth = ARRIVAL_DEPTH * (1 - i / 12)
    return [
      arrivalSurface(-2.8, 0, depth / ARRIVAL_PLAN_SCALE)[0] *
        ARRIVAL_PLAN_SCALE,
      ARRIVAL_ORIGIN_Z + depth,
    ]
  }),
]

type Destination = ObjectiveId | 'relay'
const locations: Record<Destination, readonly [number, number]> = {
  relay: [
    TERMINAL_SCREENS.relay.position[0],
    TERMINAL_SCREENS.relay.position[2],
  ],
  lighting: [0, 14.2],
  tablet: [PLAYER_SPAWN_POSITION[0], PLAYER_SPAWN_POSITION[2]],
  crew: [CREW_ACCESS_POSITION[0], CREW_ACCESS_POSITION[2]],
  tactical: [TABLE_POSITION[0], TABLE_POSITION[2]],
  archives: [SCREEN_POSITION[0], SCREEN_POSITION[2]],
  uplink: [COMMUNICATIONS_POSITION[0], COMMUNICATIONS_POSITION[2]],
  dossier: [PERSONAL_POSITION[0], PERSONAL_POSITION[2]],
}
// Place labels outside the plan so the marker never covers the station name.
const labels = [
  ['ARCHIVE', locations.archives, 'left', 58],
  ['COMMS', locations.uplink, 'right', 58],
  ['TABLE', locations.tactical, 'left', 126],
  ['PERSONAL', locations.dossier, 'right', 142],
  ['RELAY', locations.relay, 'left', 202],
  ['COFFEE', [COFFEE_POSITION[0], COFFEE_POSITION[2]], 'right', 212],
  ['PASSAGE', [0, 8.2], 'left', 310],
  ['CREW', locations.crew, 'right', 390],
  ['ARRIVAL', [0, 13.7], 'left', 424],
] as const
const scale = 18
const x = (v: number) => 200 + v * scale,
  z = (v: number) => 170 + v * scale
const path = (points: readonly (readonly [number, number])[]) =>
  points.map((p, i) => `${i ? 'L' : 'M'}${x(p[0])} ${z(p[1])}`).join(' ')
const bridgePath = (points: readonly (readonly [number, number])[]) =>
  path(points.map(([x, z]) => [x, z + BRIDGE_OFFSET_Z]))
/** Geometric map follows the same metre coordinates as the physical deck. */
export function DeckMap({ selected }: { selected?: Destination }) {
  const point = selected && locations[selected]
  return (
    <svg
      viewBox="-95 -21 590 558"
      role="img"
      aria-label="CRUZ DEL SUR current deck map: faceted bridge, glass passage, Crew Access in the docking arrival room, docking hatch and PAMPA-07 arrival."
    >
      <path
        d={bridgePath(BRIDGE_OUTLINE) + ' Z'}
        fill="#084348"
        stroke="#81d5cf"
        strokeWidth="3"
      />
      <rect
        x={x(-1.4)}
        y={z(5.1)}
        width={2.8 * scale}
        height={6.1 * scale}
        fill="#063337"
        stroke="#ccfffe"
      />
      <path d={path(arrivalOutline) + ' Z'} fill="#063337" stroke="#81d5cf" />
      <rect
        x={x(-1.5)}
        y={z(TRANSITION_START)}
        width={3 * scale}
        height={(TRANSITION_END - TRANSITION_START) * scale}
        fill="#142c2b"
        stroke="#81d5cf"
      />
      {BOW_EDGES.map((edge, i) => (
        <path key={i} d={bridgePath(edge)} stroke="#ccfffe" strokeWidth="5" />
      ))}
      <path
        d={bridgePath(CONSOLE_PATH)}
        fill="none"
        stroke="#21b7bb"
        strokeWidth={1.05 * scale}
      />
      <rect
        x={x(TABLE_POSITION[0] - 1.05)}
        y={z(TABLE_POSITION[2] - 1.35)}
        width={2.1 * scale}
        height={2.7 * scale}
        rx="8"
        fill="#072124"
        stroke="#8bb0c2"
      />
      {(['computer', 'communications'] as const).map((kind) => {
        const { position: p, rotation } = TERMINAL_SCREENS[kind]
        return (
          <rect
            key={kind}
            transform={`rotate(${(-rotation * 180) / Math.PI} ${x(p[0])} ${z(p[2])})`}
            x={x(p[0] - 0.9)}
            y={z(p[2])}
            width={1.8 * scale}
            height="5"
            fill="#b4e9f4"
          />
        )
      })}
      <rect
        x={x(PERSONAL_POSITION[0] - 0.55)}
        y={z(PERSONAL_POSITION[2] - 0.9)}
        width={0.8 * scale}
        height={1.8 * scale}
        fill="#42ebde"
      />
      <rect
        x={x(COFFEE_POSITION[0] - 0.6)}
        y={z(COFFEE_POSITION[2] - 0.4)}
        width={1.2 * scale}
        height={0.8 * scale}
        fill="#ffd384"
      />
      <rect
        x={x(CREW_ACCESS_POSITION[0] - 0.65)}
        y={z(CREW_ACCESS_POSITION[2])}
        width={1.3 * scale}
        height="6"
        fill="#73d5ac"
      />
      <path
        d={path([
          [-1.34, 11.65],
          [1.34, 11.65],
        ])}
        stroke="#73d5ac"
        strokeWidth="5"
      />
      <path
        d={path([
          [-1.2, ENTRY_DOCKING_DEPTH],
          [1.2, ENTRY_DOCKING_DEPTH],
        ])}
        stroke="#b4e9f4"
        strokeWidth="5"
      />
      <g fill="#d8eff6" fontSize="21" textAnchor="middle">
        {labels.map(([name, location, side, top]) => {
          const left = side === 'left'
          const end = left ? 65 : 335
          const active = location === point
          return (
            <g key={name}>
              <path
                d={`M${x(location[0])} ${z(location[1])} L${left ? 79 : 321} ${top} H${end}`}
                fill="none"
                stroke={active ? '#ffb347' : '#5aa6a5'}
                strokeWidth="2"
              />
              <text
                x={end + (left ? -9 : 9)}
                y={top + 7}
                textAnchor={left ? 'end' : 'start'}
                fill={active ? '#ffbd56' : '#d8eff6'}
              >
                {name}
              </text>
            </g>
          )
        })}
        <text x="200" y={z(ENTRY_DOCKING_DEPTH + 1.2)}>
          PAMPA-07
        </text>
        <text x="200" y="5">
          BOW
        </text>
      </g>
      {point && (
        <g className="held-map-target">
          <path
            transform={`translate(${x(point[0])} ${z(point[1])})`}
            d="M0 -16 16 0 0 16 -16 0 Z"
            fill="#ffb347"
            stroke="#39200b"
            strokeWidth="3"
          />
          <circle
            cx={x(point[0])}
            cy={z(point[1])}
            r="23"
            fill="none"
            stroke="#ffb347"
            strokeWidth="3"
            strokeDasharray="5 4"
          />
        </g>
      )}
    </svg>
  )
}
