import { Bone, Euler, MathUtils, Vector3, type Camera, Quaternion } from 'three'
import type { createHandInteraction } from './handInteractionModel'

// Behind the near plane and below the eye: the sleeve continues into the body.
const BODY_OFFSET = [0.18, -0.5, 0.08] as const

/** Move only the sleeve's end bone; the authored wrist/finger chain stays fixed. */
export function positionRadioSleeveEnd(
  end: Bone,
  camera: Camera,
  scratch: Vector3,
) {
  if (!end.parent) throw new Error('Radio sleeve end needs its forearm parent')
  camera.localToWorld(scratch.set(...BODY_OFFSET))
  end.parent.worldToLocal(scratch)
  end.position.copy(scratch)
  end.updateWorldMatrix(false, true)
}

/** The key and skin are siblings. Pivot only the skin, so the plunger always
 * travels straight back even when the player reaches across the radio. */
export function createRadioReach(
  model: ReturnType<typeof createHandInteraction>,
) {
  const {
    scene,
    anchors: { button: key },
  } = model
  const skin = scene.getObjectByName('RADIO_SKIN_CORRECTION')
  const end = scene.getObjectByName('RADIO_SLEEVE_END')
  const arm = end?.parent
  const wrist = arm?.children.find(
    (child) => child instanceof Bone && /^wrist(?:_|$)/.test(child.name),
  )
  if (!skin?.parent || !(end instanceof Bone) || !arm || !wrist || !key)
    throw new Error('Missing radio reach anchors')

  const frame = skin.parent
  const offset = skin.position.clone()
  // The rig origin coincides with the contact in the pressing pose.
  const restWrist = arm.position.clone().add(offset)
  const restYaw = Math.atan2(restWrist.x, restWrist.z)
  const restPitch = Math.atan2(
    restWrist.y,
    Math.hypot(restWrist.x, restWrist.z),
  )
  const pivot = new Vector3()
  const shoulder = new Vector3()
  const rotation = new Euler(0, 0, 0, 'YXZ')

  const armPose = arm.quaternion.clone()
  const wristPose = wrist.quaternion.clone()
  const hinge = new Vector3()
  const turn = new Quaternion()

  return (camera: Camera, time: number) => {
    // The mixer skips constant tracks and repeated samples (reduced motion).
    // Always start from the unmodified pose, never last frame's correction.
    arm.quaternion.copy(armPose)
    wrist.quaternion.copy(wristPose)
    model.sample('radio_press', time)
    armPose.copy(arm.quaternion)
    wristPose.copy(wrist.quaternion)

    frame.worldToLocal(key.getWorldPosition(pivot))
    camera.localToWorld(shoulder.set(...BODY_OFFSET))
    frame.worldToLocal(shoulder).sub(pivot)

    const yaw = Math.atan2(shoulder.x, Math.max(0.05, shoulder.z))
    const pitch = Math.atan2(shoulder.y, Math.hypot(shoulder.x, shoulder.z))
    const swivel = MathUtils.clamp((yaw - restYaw) * 0.92, -0.96, 0.55)
    // Approaching from the right, turn the little-finger edge down below
    // the other keys. Lift the knuckles slightly to clear the countertop.
    const bank = MathUtils.clamp((swivel - 0.13) / 0.42, 0, 1)
    rotation.set(
      MathUtils.lerp(
        MathUtils.clamp(restPitch - pitch, -0.18, 0.12),
        -0.185,
        bank,
      ),
      swivel,
      -0.59 * bank,
    )
    skin.quaternion.setFromEuler(rotation)
    skin.position
      .copy(offset)
      .sub(pivot)
      .applyQuaternion(skin.quaternion)
      .add(pivot)

    // Let the cuff take the remaining turn at the common wrist pivot.
    // Undo it on the hand so the articulated fingertip stays on the key.
    hinge.set(0, 1, 0).applyQuaternion(armPose)
    const armYaw = Math.atan2(hinge.x, hinge.z)
    const bend = MathUtils.clamp(yaw - rotation.y - armYaw, -0.29, 0.46)
    hinge.set(0, 1, 0).applyQuaternion(turn.copy(armPose).invert())
    turn.setFromAxisAngle(hinge, bend)
    arm.quaternion.multiply(turn)
    wrist.quaternion.premultiply(turn.invert())
    positionRadioSleeveEnd(end, camera, shoulder)
  }
}
