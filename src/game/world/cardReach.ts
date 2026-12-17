import {
  Bone,
  MathUtils,
  Matrix4,
  Quaternion,
  Vector3,
  type Camera,
  type Group,
} from 'three'
import {
  CREW_ACCESS_POSITION,
  CREW_ACCESS_ROTATION,
} from '../interaction/station'
import {
  CARD_READER_SURFACE_Z,
  cardClipTime,
  identificationReach,
} from './identification'
import type { createHandInteraction } from './handInteractionModel'

export const READER_Y = -0.48

/** Horizontal bearing at the moment the visitor leaves walking mode. */
export function readerApproach(from: Vector3) {
  const dx = from.x - CREW_ACCESS_POSITION[0]
  const dz = from.z - CREW_ACCESS_POSITION[2]
  const c = Math.cos(CREW_ACCESS_ROTATION)
  const s = Math.sin(CREW_ACCESS_ROTATION)
  const lateral = dx * c - dz * s
  const depth = dx * s + dz * c - CARD_READER_SURFACE_Z
  return Math.atan2(lateral, Math.max(0.2, depth))
}

export function createCardReach(
  model: ReturnType<typeof createHandInteraction>,
) {
  const end = model.scene.getObjectByName('CARD_SLEEVE_END')
  const arm = end?.parent
  const wrist = arm?.children.find(
    (child) => child instanceof Bone && /^wrist(?:_|$)/.test(child.name),
  )
  if (!(end instanceof Bone) || !arm || !wrist)
    throw new Error('Missing credential arm bones')

  // Midpoint of the opposing pads on the bottom right of the 86 × 54 mm card.
  // The glove rotates in the card plane, independently of the reader contact.
  const pinch = new Vector3(0.026, -0.019, 0)
  const normal = new Vector3(0, 0, 1)
  const turn = new Quaternion()
  const inverse = new Quaternion()
  const armPosition = arm.position.clone()
  const armPose = arm.quaternion.clone()
  const wristPose = wrist.quaternion.clone()
  const sleeveLength = end.position.y
  const clip = new Matrix4()

  return (
    hand: Group,
    camera: Camera,
    bearing: number,
    elapsed: number,
    reduced: boolean,
  ) => {
    const reach = reduced ? 1 : identificationReach(elapsed)
    const away = 1 - reach
    const side = Math.sin(bearing)
    // Blend the approach out completely before the card touches the reader.
    hand.position.set(
      (0.085 + 0.29 * side) * away,
      READER_Y - 0.22 * away,
      CARD_READER_SURFACE_Z,
    )
    hand.rotation.z = (-0.24 + 0.18 * side) * away

    // Paused mixer samples can reuse their last values. Always start unsteered.
    arm.position.copy(armPosition)
    arm.quaternion.copy(armPose)
    wrist.quaternion.copy(wristPose)
    model.sample('card_present', cardClipTime(elapsed, reduced))
    armPosition.copy(arm.position)
    armPose.copy(arm.quaternion)
    wristPose.copy(wrist.quaternion)

    // A right-handed pinch has more room to swing under the card than over it.
    const roll = MathUtils.clamp(bearing * 1.18, -1.24, 0.42)
    const bend = MathUtils.clamp(bearing * 0.26, -0.31, 0.14)
    turn.setFromAxisAngle(normal, roll)
    arm.position.sub(pinch).applyQuaternion(turn).add(pinch)
    arm.quaternion.premultiply(turn.setFromAxisAngle(normal, roll + bend))
    // Counter the extra forearm bend on the wrist, preserving the pinch.
    wrist.quaternion.premultiply(
      turn
        .setFromAxisAngle(normal, -bend)
        .premultiply(inverse.copy(armPose).invert())
        .multiply(armPose),
    )

    // Extend just the sleeve below the viewport. In clip space y + w = 0
    // at the bottom edge, and the forearm's local +Y runs towards the elbow.
    arm.updateWorldMatrix(true, false)
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(arm.matrixWorld)
    const e = clip.elements
    const drop = -(e[5] + e[7])
    const length = (e[13] + e[15] + 0.14) / Math.max(0.2, drop)
    end.position.y = MathUtils.clamp(length, sleeveLength, 2.5)
    return reach
  }
}
