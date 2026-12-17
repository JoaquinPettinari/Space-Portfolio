import type { Euler, Quaternion } from 'three'

/** Joystick axes are velocities in [-1,1]. Look deltas are CSS pixels
 * accumulated between frames, so swiping does not depend on frame rate. */
export class TouchInput {
  right = 0
  forward = 0
  private dx = 0
  private dy = 0
  private jump = false
  private action: (() => void) | null = null

  bindInteraction(action: (() => void) | null) {
    this.action = action
  }
  interact() {
    this.action?.()
  }
  requestJump() {
    this.jump = true
  }
  takeJump() {
    const jump = this.jump
    this.jump = false
    return jump
  }
  look(dx: number, dy: number) {
    this.dx += dx
    this.dy += dy
  }

  setStick(x: number, y: number) {
    const distance = Math.hypot(x, y)
    // Small dead zone around the center for a resting thumb.
    const ratio =
      distance <= 0.1 ? 0 : Math.min(1, (distance - 0.1) / 0.9) / distance
    this.right = x * ratio
    this.forward = -y * ratio
  }

  clear() {
    this.right = this.forward = this.dx = this.dy = 0
    this.jump = false
  }

  applyLook(rotation: Quaternion, angles: Euler) {
    if (!this.dx && !this.dy) return
    const sensitivity = 0.006
    const limit = Math.PI / 2 - 0.1
    angles.setFromQuaternion(rotation, 'YXZ')
    angles.y -= this.dx * sensitivity
    angles.x = Math.max(
      -limit,
      Math.min(limit, angles.x - this.dy * sensitivity),
    )
    rotation.setFromEuler(angles)
    this.dx = this.dy = 0
  }
}

const halfHorizontal = Math.tan((25 * Math.PI) / 180)
export function touchWalkingFov(aspect: number) {
  // Preserve peripheral landmarks without making portrait lenses excessively wide.
  return Math.max(
    65,
    Math.min(
      90,
      (Math.atan(halfHorizontal / Math.max(0.01, aspect)) * 360) / Math.PI,
    ),
  )
}
