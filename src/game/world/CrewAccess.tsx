import { useReducedMotionRef } from '../useReducedMotionRef'
import { useMemo, useRef, type RefObject } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type { Group } from 'three'
import { createCardReach, READER_Y } from './cardReach'
import { CrewStandbyScreen } from './CrewStandbyScreen'
import { useHandInteraction } from './useHandInteraction'
import {
  advanceIdentification,
  IDENTIFICATION_DURATION,
  IDENTIFICATION_SCAN_TIME,
  CARD_READER_SURFACE_Z,
} from './identification'

import {
  CREW_ACCESS_POSITION,
  CREW_ACCESS_ROTATION,
} from '../interaction/station'

/** Reader and animation share this terminal's local coordinate system. */
export function CrewAccess({
  touch,
  approach,
  scanning,
  presenting,
  paused,
  verified,
  onComplete,
  onContact,
}: {
  scanning: boolean
  presenting: boolean
  approach: RefObject<number>
  touch: boolean
  paused: boolean
  verified: boolean
  onComplete: () => void
  onContact: () => void
}) {
  const { scene } = useGLTF('/models/cruz-del-sur-crew-access.glb')
  const model = useMemo(() => scene.clone(true), [scene])
  return (
    <group
      position={[...CREW_ACCESS_POSITION]}
      rotation={[0, CREW_ACCESS_ROTATION, 0]}
    >
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.65, 0.55, 0.12]} />
        <CuboidCollider args={[0.25, 0.25, 0.09]} position={[0, 0, -0.21]} />
        <group userData={{ interaction: 'crew' }}>
          <primitive object={model} dispose={null} />
          <CrewStandbyScreen
            touch={touch}
            verified={verified}
            scanning={scanning}
          />
          <mesh
            name="crew-reader-contact-surface"
            position={[0, READER_Y, CARD_READER_SURFACE_Z]}
          >
            <planeGeometry args={[0.3, 0.045]} />
            <meshBasicMaterial
              color={verified ? '#83e5b4' : scanning ? '#54eaff' : '#e4ba74'}
            />
          </mesh>
        </group>
      </RigidBody>
      {(presenting || scanning) && (
        <ReaderGesture
          approach={approach}
          paused={paused}
          onComplete={onComplete}
          onContact={onContact}
        />
      )}
    </group>
  )
}

// Use the actual shared materials, geometry and textures, without starting a scan.
export function PrepareCredential() {
  const { scene } = useHandInteraction('card')
  return <primitive object={scene} dispose={null} />
}

function ReaderGesture({
  approach,
  paused,
  onComplete,
  onContact,
}: {
  approach: RefObject<number>
  paused: boolean
  onComplete: () => void
  onContact: () => void
}) {
  const hand = useRef<Group>(null)
  const model = useHandInteraction('card')
  const sampleReach = useMemo(() => createCardReach(model), [model])
  const elapsed = useRef(0)
  const complete = useRef(false)
  const contacted = useRef(false)
  const reduced = useReducedMotionRef()
  useFrame(({ camera }, delta) => {
    if (
      !hand.current ||
      complete.current ||
      paused ||
      document.hidden ||
      !document.hasFocus()
    )
      return
    elapsed.current = advanceIdentification(elapsed.current, delta, false)
    const reach = sampleReach(
      hand.current,
      camera,
      approach.current,
      elapsed.current,
      reduced.current,
    )
    if (import.meta.env.DEV) {
      hand.current.userData.identificationElapsed = elapsed.current
      hand.current.userData.identificationReach = reach
      hand.current.userData.identificationActionCommitted = contacted.current
    }
    // The card is already flush with the reader before scanning changes the UI.
    if (!contacted.current && elapsed.current >= IDENTIFICATION_SCAN_TIME) {
      contacted.current = true
      if (import.meta.env.DEV)
        hand.current.userData.identificationActionCommitted = true
      onContact()
    }
    if (elapsed.current >= IDENTIFICATION_DURATION) {
      complete.current = true
      onComplete()
    }
  })
  return (
    <group
      ref={hand}
      name="crew-reader-gesture"
      position={[0, READER_Y, CARD_READER_SURFACE_Z]}
    >
      <primitive object={model.scene} dispose={null} />
    </group>
  )
}
