import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import {
  createRelayCableGeometry,
  matchesRelaySocket,
  relayCableAnchor,
  relayPlugPosition,
  updateRelayCable,
  writeRelaySeatPosition,
  RELAY_SEAT_DURATION,
  writeRelayDragPosition,
  RELAY_DRAG_Z,
} from './relayCableGeometry'

describe('physical relay leads', () => {
  it('constrains dragging without reversing the cable through its source and keeps all sockets reachable', () => {
    const output = new Vector3()
    const offset = new Vector3(0.01, -0.02, 0)
    for (const channel of ['power', 'signal', 'sync'] as const) {
      const anchor = relayCableAnchor(channel)
      writeRelayDragPosition(output, new Vector3(100, 100, 100), offset, anchor)
      expect(output.x + 0.046 * 0.7).toBeLessThan(anchor.x)
      expect(output.y).toBe(1.79)
      expect(output.z).toBe(RELAY_DRAG_Z - 0.025)
      writeRelayDragPosition(
        output,
        new Vector3(-100, -100, -100),
        offset,
        anchor,
      )
      expect(output.x).toBe(-2.95)
      expect(output.y).toBe(1.33)
      const socket = relayPlugPosition(channel)
      writeRelayDragPosition(output, socket.clone().sub(offset), offset, anchor)
      expect(matchesRelaySocket(output, socket)).toBe(true)
    }
  })

  it('parks every unplugged connector beside its source rather than across the cavity', () => {
    for (const channel of ['power', 'signal', 'sync'] as const) {
      const parked = relayPlugPosition(channel, true)
      const anchor = relayCableAnchor(channel)
      expect(parked.distanceTo(anchor)).toBeLessThan(0.06)
      expect(parked.distanceTo(relayPlugPosition(channel))).toBeGreaterThan(0.3)
    }
  })

  it('accepts a corresponding socket but rejects a neighboring row and the parked position', () => {
    const power = relayPlugPosition('power')
    expect(
      matchesRelaySocket(power.clone().add(new Vector3(0.02, 0.02, 0)), power),
    ).toBe(true)
    expect(matchesRelaySocket(relayPlugPosition('signal'), power)).toBe(false)
    expect(matchesRelaySocket(relayPlugPosition('power', true), power)).toBe(
      false,
    )
  })

  it('keeps buffers and attaches both ends while extending without invalid geometry', () => {
    const geometry = createRelayCableGeometry()
    const anchor = relayCableAnchor('power')
    const plug = relayPlugPosition('power')
    const positions = geometry.getAttribute('position')
    const originalBuffer = positions.array
    updateRelayCable(geometry, anchor, relayPlugPosition('power', true))
    updateRelayCable(geometry, anchor, plug)
    expect(geometry.getAttribute('position').array).toBe(originalBuffer)
    expect(Array.from(positions.array).every(Number.isFinite)).toBe(true)
    // Opposite radial samples average to the centerline at each endpoint.
    const start = new Vector3()
      .fromBufferAttribute(positions, 0)
      .add(new Vector3().fromBufferAttribute(positions, 4))
      .multiplyScalar(0.5)
    const end = new Vector3()
      .fromBufferAttribute(positions, 216)
      .add(new Vector3().fromBufferAttribute(positions, 220))
      .multiplyScalar(0.5)
    expect(start.distanceTo(anchor)).toBeLessThan(0.000001)
    expect(
      end.distanceTo(plug.clone().add(new Vector3(0.046 * 0.7, 0, 0))),
    ).toBeLessThan(0.000001)
    geometry.dispose()
  })

  it('leaves connector ends horizontal even while a lifted cable crosses rows', () => {
    const geometry = createRelayCableGeometry()
    const anchor = relayCableAnchor('power')
    const plug = relayPlugPosition('signal').add(new Vector3(0, 0, -0.025))
    updateRelayCable(geometry, anchor, plug)
    const normals = geometry.getAttribute('normal')
    expect(normals.getX(0)).toBeCloseTo(0)
    expect(normals.getX(216)).toBeCloseTo(0)
    const positions = geometry.getAttribute('position')
    const end = new Vector3()
      .fromBufferAttribute(positions, 216)
      .add(new Vector3().fromBufferAttribute(positions, 220))
      .multiplyScalar(0.5)
    expect(end.z).toBeCloseTo(plug.z)
    expect(Array.from(normals.array).every(Number.isFinite)).toBe(true)
    geometry.dispose()
  })

  it('aligns before insertion and reports completion only when fully seated', () => {
    const start = relayPlugPosition('power', true)
    const socket = relayPlugPosition('power')
    const output = new Vector3()
    expect(writeRelaySeatPosition(output, start, socket, 0, false)).toBe(false)
    expect(output.equals(start)).toBe(true)
    expect(writeRelaySeatPosition(output, start, socket, 0.12, false)).toBe(
      false,
    )
    expect(output.x).toBeCloseTo(socket.x + 0.022)
    expect(output.y).toBe(socket.y)
    expect(output.z).toBeCloseTo(socket.z - 0.018)
    expect(
      writeRelaySeatPosition(output, start, socket, RELAY_SEAT_DURATION, false),
    ).toBe(true)
    expect(output.equals(socket)).toBe(true)
    expect(writeRelaySeatPosition(output, start, socket, 0, true)).toBe(true)
    expect(output.equals(socket)).toBe(true)
  })
})
