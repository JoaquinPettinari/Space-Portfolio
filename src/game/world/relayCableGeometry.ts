import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Vector3,
} from 'three'
import type { RelayChannel } from '../relay'

const ROWS = { power: 1.8, signal: 1.57, sync: 1.34 }
const SEGMENTS = 24
const SIDES = 8
const PLUG_REAR_OFFSET = 0.046 * 0.7
export const RELAY_DRAG_Z = 2.13 - 0.061 * 0.7
export const RELAY_SEAT_DURATION = 0.28

const smoothStep = (t: number) => t * t * (3 - 2 * t)

/** Keep the cable behind its plug and inside the panel while preserving the grab offset. */
export function writeRelayDragPosition(
  output: Vector3,
  point: Vector3,
  gripOffset: Vector3,
  anchor: Vector3,
) {
  output.set(
    Math.max(
      -2.95,
      Math.min(anchor.x - PLUG_REAR_OFFSET - 0.01, point.x + gripOffset.x),
    ),
    Math.max(1.33, Math.min(1.79, point.y + gripOffset.y)),
    RELAY_DRAG_Z - 0.025,
  )
}

/** Align the connector in front of its socket, then push it into the collar. */
export function writeRelaySeatPosition(
  output: Vector3,
  start: Vector3,
  socket: Vector3,
  elapsed: number,
  reducedMotion: boolean,
) {
  if (reducedMotion || elapsed >= RELAY_SEAT_DURATION) {
    output.copy(socket)
    return true
  }
  const alignDuration = 0.12
  if (elapsed < alignDuration) {
    const t = smoothStep(Math.max(0, elapsed / alignDuration))
    output.set(
      start.x + (socket.x + 0.022 - start.x) * t,
      start.y + (socket.y - start.y) * t,
      start.z + (socket.z - 0.018 - start.z) * t,
    )
  } else {
    const t = smoothStep(
      (elapsed - alignDuration) / (RELAY_SEAT_DURATION - alignDuration),
    )
    output.set(socket.x + 0.022 * (1 - t), socket.y, socket.z - 0.018 * (1 - t))
  }
  return false
}

export function relayPlugPosition(channel: RelayChannel, parked = false) {
  return new Vector3(
    -2.65 - (parked ? -0.17 : 0.291) * 0.7,
    0.465 + (ROWS[channel] - (parked ? 0.035 : 0)) * 0.7,
    RELAY_DRAG_Z,
  )
}

export function relayCableAnchor(channel: RelayChannel) {
  return new Vector3(
    -2.65 + 0.245 * 0.7,
    0.465 + ROWS[channel] * 0.7,
    RELAY_DRAG_Z,
  )
}

/** Corresponding socket only; tolerance remains smaller than half the row spacing. */
export function matchesRelaySocket(point: Vector3, socket: Vector3) {
  return (
    Math.abs(point.x - socket.x) < 0.055 && Math.abs(point.y - socket.y) < 0.055
  )
}

export function createRelayCableGeometry() {
  const geometry = new BufferGeometry()
  const size = (SEGMENTS + 1) * (SIDES + 1) * 3
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(size), 3).setUsage(DynamicDrawUsage),
  )
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(size), 3).setUsage(DynamicDrawUsage),
  )
  const indices: number[] = []
  for (let i = 0; i < SEGMENTS; i++) {
    for (let j = 0; j < SIDES; j++) {
      const a = i * (SIDES + 1) + j
      const b = a + SIDES + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  }
  geometry.setIndex(indices)
  return geometry
}

/** Update existing GPU buffers; cable attaches to the rear of the actual imported plug. */
export function updateRelayCable(
  geometry: BufferGeometry,
  anchor: Vector3,
  plug: Vector3,
) {
  const positions = geometry.getAttribute('position') as BufferAttribute
  const normals = geometry.getAttribute('normal') as BufferAttribute
  const dx = plug.x + PLUG_REAR_OFFSET - anchor.x
  const dy = plug.y - anchor.y
  const dz = plug.z - anchor.z
  const sag = Math.min(0.007, Math.hypot(dx, dy) * 0.03)
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS
    const blend = smoothStep(t)
    const tangentY = dy * 6 * t * (1 - t) - sag * 32 * t * (1 - t) * (1 - 2 * t)
    const tangentZ = dz * 6 * t * (1 - t)
    const flatLength = Math.hypot(dx, tangentY)
    const length = Math.hypot(dx, tangentY, tangentZ) || 1
    const nx = flatLength > 0.000001 ? -tangentY / flatLength : 0
    const ny = flatLength > 0.000001 ? dx / flatLength : -1
    const bx = (-tangentZ / length) * ny
    const by = (tangentZ / length) * nx
    const bz =
      flatLength < 0.000001 && Math.abs(tangentZ) < 0.000001
        ? 1
        : (dx * ny - tangentY * nx) / length
    const x = anchor.x + dx * t
    const y = anchor.y + dy * blend - sag * 16 * t * t * (1 - t) * (1 - t)
    const z = anchor.z + dz * blend
    for (let j = 0; j <= SIDES; j++) {
      const angle = (j / SIDES) * Math.PI * 2
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      const index = i * (SIDES + 1) + j
      positions.setXYZ(
        index,
        x + (nx * cos + bx * sin) * 0.0105,
        y + (ny * cos + by * sin) * 0.0105,
        z + bz * sin * 0.0105,
      )
      normals.setXYZ(index, nx * cos + bx * sin, ny * cos + by * sin, bz * sin)
    }
  }
  positions.needsUpdate = true
  normals.needsUpdate = true
}
