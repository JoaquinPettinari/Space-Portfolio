import { useReducedMotionRef } from '../useReducedMotionRef'
import { useEffect, useEffectEvent, useRef, type RefObject } from 'react'
import { touchWalkingFov, type TouchInput } from './touchInput'
import { useFrame, useThree } from '@react-three/fiber'
import {
  CapsuleCollider,
  RigidBody,
  useBeforePhysicsStep,
  useRapier,
  type RapierRigidBody,
} from '@react-three/rapier'
import { Group, PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { calculateMovement, MOVEMENT_KEYS } from './movement'
import {
  JumpInput,
  JUMP_SPEED,
  PLAYER_CAPSULE_HALF_HEIGHT,
  PLAYER_CAPSULE_RADIUS,
  PLAYER_EYE_OFFSET,
  PLAYER_SPAWN_POSITION,
} from './jump'
import {
  setStationFocus,
  stationView,
  type StationMode,
} from '../interaction/station'

export function Player({
  touchInput,
  active,
  mode,
  transitioning,
  onRest,
}: {
  touchInput?: RefObject<TouchInput>
  active: boolean
  mode: StationMode
  transitioning: boolean
  onRest: (from: Vector3) => void
}) {
  const body = useRef<RapierRigidBody>(null)
  const anchor = useRef<Group>(null)
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const size = useThree((state) => state.size)
  const keys = useRef(new Set<string>())
  const jump = useRef(new JumpInput())
  const { world, rapier } = useRapier()
  const groundRay = useRef(
    new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }),
  )
  const pose = useRef({
    previousMode: 'walking' as StationMode,
    returnRotation: new Quaternion(),
    startPosition: new Vector3(),
    startFov: 65,
    startRotation: new Quaternion(),
    endRotation: new Quaternion(),
    destination: new Vector3(),
    elapsed: 0,
  })
  const reducedMotion = useReducedMotionRef()
  const vectors = useRef({
    forward: new Vector3(),
    move: new Vector3(),
  })

  const down = useEffectEvent((event: KeyboardEvent) => {
    // Native capture can precede React's active commit. Preserve that first
    // key press; physics still waits for active before applying its velocity.
    if (
      document.pointerLockElement !== canvas ||
      mode !== 'walking' ||
      transitioning
    )
      return
    if (event.code === 'Space') {
      event.preventDefault()
      jump.current.press(event.repeat)
    } else if (MOVEMENT_KEYS.has(event.code)) {
      event.preventDefault()
      keys.current.add(event.code)
    }
  })

  useEffect(() => {
    if (mode !== 'walking' || transitioning) {
      keys.current.clear()
      jump.current.clear()
    }
  }, [mode, transitioning])

  useEffect(() => {
    const clear = () => {
      keys.current.clear()
      jump.current.clear()
    }
    const changedLock = () => {
      if (document.pointerLockElement !== canvas) clear()
    }
    const changedVisibility = () => {
      if (document.hidden) clear()
    }
    const up = (event: KeyboardEvent) => {
      keys.current.delete(event.code)
      if (event.code === 'Space') jump.current.release()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', changedVisibility)
    document.addEventListener('pointerlockchange', changedLock)
    return () => {
      clear()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', changedVisibility)
      document.removeEventListener('pointerlockchange', changedLock)
    }
  }, [canvas])

  useBeforePhysicsStep(() => {
    if (!body.current) return
    const { forward, move } = vectors.current
    // Proyectamos la mirada sobre el piso: mirar arriba no permite volar.
    camera.getWorldDirection(forward)
    forward.y = 0
    forward.normalize()
    const stick = touchInput?.current
    calculateMovement(
      move,
      forward,
      keys.current,
      active && mode === 'walking' && !transitioning,
      stick,
    )
    let verticalSpeed = body.current.linvel().y
    const requested = jump.current.takeRequest() || stick?.takeJump()
    if (
      requested &&
      active &&
      mode === 'walking' &&
      !transitioning &&
      verticalSpeed <= 0.1
    ) {
      const position = body.current.translation()
      const ray = groundRay.current
      ray.origin.x = position.x
      ray.origin.y = position.y
      ray.origin.z = position.z
      // Exclude our capsule; a wall or ceiling is not a supporting surface.
      const support = world.castRayAndGetNormal(
        ray,
        PLAYER_CAPSULE_HALF_HEIGHT + PLAYER_CAPSULE_RADIUS + 0.04,
        true,
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        body.current,
      )
      if (support && support.normal.y > 0.6) verticalSpeed = JUMP_SPEED
    }
    body.current.setLinvel({ x: move.x, y: verticalSpeed, z: move.z }, true)
  })

  const walkingFov = touchInput
    ? touchWalkingFov(size.width / Math.max(1, size.height))
    : 65
  useFrame(({ camera }, delta) => {
    if (!anchor.current) return
    const state = pose.current
    const aspect = size.width / Math.max(1, size.height)
    const perspective = camera instanceof PerspectiveCamera ? camera : null
    const fov = touchInput
      ? mode === 'walking'
        ? walkingFov
        : 65
      : (perspective?.getEffectiveFOV() ?? 65)
    if (mode !== state.previousMode) {
      if (state.previousMode === 'walking')
        state.returnRotation.copy(camera.quaternion)
      state.startPosition.copy(camera.position)
      state.startFov = perspective?.fov ?? 65
      state.startRotation.copy(camera.quaternion)
      if (mode === 'walking') {
        state.endRotation.copy(state.returnRotation)
      } else {
        const view = stationView(mode)
        setStationFocus(camera.position, mode, aspect, fov)
        const lookAt = view.lookAt
        camera.lookAt(lookAt[0], lookAt[1], lookAt[2])
        state.endRotation.copy(camera.quaternion)
        camera.position.copy(state.startPosition)
        camera.quaternion.copy(state.startRotation)
      }
      state.elapsed = 0
      state.previousMode = mode
    }
    if (mode === 'walking') anchor.current.getWorldPosition(state.destination)
    else setStationFocus(state.destination, mode, aspect, fov)
    if (transitioning) state.elapsed += delta
    const t =
      !transitioning || reducedMotion.current
        ? 1
        : Math.min(state.elapsed / 0.65, 1)
    const eased = t * t * (3 - 2 * t)
    if (touchInput && perspective) {
      const lens =
        t === 1 ? fov : state.startFov + (fov - state.startFov) * eased
      if (perspective.fov !== lens) {
        perspective.fov = lens
        perspective.updateProjectionMatrix()
      }
    }
    if (transitioning) {
      camera.position.lerpVectors(state.startPosition, state.destination, eased)
      camera.quaternion.slerpQuaternions(
        state.startRotation,
        state.endRotation,
        eased,
      )
      if (t === 1) onRest(state.startPosition)
      return
    }
    // Rapier interpolates the rendered transform before this callback.
    // Following raw translation() instead would move the camera in 60 Hz steps.
    camera.position.copy(state.destination)
  }, -0.5)

  return (
    <RigidBody
      ref={body}
      position={[...PLAYER_SPAWN_POSITION]}
      colliders={false}
      lockRotations
      ccd
      canSleep={false}
    >
      {/* A 1.9 m capsule keeps the 1.7 m eye position inside its collision volume. */}
      <CapsuleCollider
        args={[PLAYER_CAPSULE_HALF_HEIGHT, PLAYER_CAPSULE_RADIUS]}
        friction={0}
        restitution={0}
      />
      <group ref={anchor} position={[0, PLAYER_EYE_OFFSET, 0]} />
    </RigidBody>
  )
}
