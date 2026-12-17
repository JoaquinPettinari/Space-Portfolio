import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Group } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import type { Preparation } from '../ui/Loading'

/** Readiness includes committed physics, compiled shaders and an actual draw.
 * App keeps the entire game invisible while the independent video covers it. */
export function InteriorReady({
  active,
  children,
  onReady,
  onPreparation,
}: {
  active: boolean
  children?: ReactNode
  onReady: (ready: boolean) => void
  onPreparation?: (stage: Preparation) => void
}) {
  const { gl, scene, camera } = useThree()
  const { world } = useRapier()
  const warmup = useRef<Group>(null)
  const compiled = useRef(false)
  const drawn = useRef(false)
  const notified = useRef(false)
  const [error, setError] = useState<Error | null>(null)
  useEffect(() => {
    if (!active) return
    let disposed = false
    onPreparation?.('Lighting and displays')
    compiled.current = drawn.current = notified.current = false
    void gl
      .compileAsync(scene, camera)
      .then(() => {
        if (!disposed) compiled.current = true
      })
      .catch((reason: unknown) => {
        if (!disposed)
          setError(
            reason instanceof Error
              ? reason
              : new Error('Interior preparation failed'),
          )
      })
    return () => {
      disposed = true
      onReady(false)
    }
  }, [active, gl, scene, camera, onReady, onPreparation])
  useFrame(() => {
    if (
      !active ||
      !compiled.current ||
      notified.current ||
      !world.bodies.len() ||
      !world.colliders.len()
    )
      return
    if (!drawn.current) {
      // compileAsync visits hidden materials, but first use also initializes
      // vertex buffers, textures and the driver's draw pipeline.
      const group = warmup.current
      if (group) {
        // Keep the meshes in front of the camera so the draw shades pixels.
        group.position.copy(camera.position)
        group.quaternion.copy(camera.quaternion)
        group.translateZ(-1)
        group.visible = true
      }
      try {
        gl.render(scene, camera)
      } finally {
        if (group) group.visible = false
      }
      drawn.current = true
      return
    }
    notified.current = true
    onReady(true)
  })
  if (error) throw error
  return children ? (
    <group ref={warmup} visible={false}>
      {children}
    </group>
  ) : null
}
