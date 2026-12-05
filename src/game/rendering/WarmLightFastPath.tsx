import { useLayoutEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { optimizeZeroContributionLights } from './zeroContributionLights'
import { installStaticAreaDiffuse } from './staticAreaDiffuse'

/** Mount inside the world's Suspense boundary: all materials exist at this
 * commit, and their final shader hooks are installed before the first frame. */
export function ZeroContributionLights() {
  const scene = useThree((state) => state.scene)
  const renderer = useThree((state) => state.gl)
  useLayoutEffect(() => {
    const restore = optimizeZeroContributionLights(scene)
    const diffuse = installStaticAreaDiffuse(scene, renderer)
    return () => {
      diffuse.cleanup()
      restore()
    }
  }, [scene, renderer])
  return null
}
