import { expect, it } from 'vitest'
import { Euler, Quaternion, Vector3 } from 'three'
import { TouchInput, touchWalkingFov } from './touchInput'
import { calculateMovement, WALK_SPEED } from './movement'

it('maps the stick to walking speed, ignoring small movements and clamping diagonals', () => {
  const pad = new TouchInput()
  const move = () =>
    calculateMovement(
      new Vector3(),
      new Vector3(0, 0, -1),
      new Set(),
      true,
      pad,
    )
  pad.setStick(0.01, -0.08)
  expect(move().length()).toBe(0)
  pad.setStick(0, -0.55)
  expect(move().z).toBeCloseTo(-WALK_SPEED / 2)
  pad.setStick(2, -2)
  expect(move().length()).toBeCloseTo(WALK_SPEED)
  expect(move().x).toBeCloseTo(-move().z)
  pad.requestJump()
  expect(pad.takeJump()).toBe(true)
  expect(pad.takeJump()).toBe(false)
  pad.requestJump()
  pad.clear()
  expect(pad.takeJump()).toBe(false)
  expect(move().length()).toBe(0)
})
it('applies swipe distances once per frame, without roll or flipping at the poles', () => {
  const pad = new TouchInput()
  const rotation = new Quaternion()
  const angles = new Euler()
  pad.look(40, -10)
  pad.look(60, -40)
  pad.applyLook(rotation, angles)
  expect(angles.y).toBeCloseTo(-0.6)
  expect(angles.x).toBeCloseTo(0.3)
  const saved = rotation.clone()
  pad.applyLook(rotation, angles)
  expect(rotation.equals(saved)).toBe(true)
  pad.look(0, 5000)
  pad.applyLook(rotation, angles)
  expect(angles.x).toBeCloseTo(-Math.PI / 2 + 0.1)
  expect(angles.z).toBeCloseTo(0)
  pad.look(100, 0)
  pad.clear()
  pad.applyLook(rotation, angles)
  expect(angles.y).toBeCloseTo(-0.6)
})
it('widens portrait views within bounds without changing landscape', () => {
  expect(touchWalkingFov(390 / 844)).toBe(90)
  expect(touchWalkingFov(844 / 390)).toBe(65)
  const fov = touchWalkingFov(0.6)
  expect(
    (Math.atan(Math.tan((fov * Math.PI) / 360) * 0.6) * 360) / Math.PI,
  ).toBeCloseTo(50)
})
