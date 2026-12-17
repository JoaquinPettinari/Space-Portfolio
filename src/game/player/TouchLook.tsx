import { useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Euler } from 'three'
import type { TouchInput } from './touchInput'

export function TouchLook({
  input,
  enabled,
}: {
  input: RefObject<TouchInput>
  enabled: boolean
}) {
  const angles = useRef(new Euler())
  // Before Rapier projects the camera heading onto the floor.
  useFrame(({ camera }) => {
    if (enabled) input.current.applyLook(camera.quaternion, angles.current)
  }, -2)
  return null
}
