import { useMemo, useRef } from 'react'
import { ShaderMaterial } from 'three'
import { useFrame } from '@react-three/fiber'
import { useReducedMotionRef } from '../useReducedMotionRef'
import { skipExteriorRaycast } from './spaceScenery'
import { advanceExteriorTime } from './asterionMotion'

/** One draw: nearby particles reveal forward travel while the distant sky stays fixed. */
export function CruiseStars({ paused }: { paused: boolean }) {
  const reduced = useReducedMotionRef()
  const elapsed = useRef(0)
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  const positions = useMemo(() => {
    const values = new Float32Array(420 * 3)
    let seed = 2718
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 420; i++) {
      const angle = random() * Math.PI * 2
      const radius = 38 + random() * 180
      values.set(
        [
          Math.cos(angle) * radius,
          Math.sin(angle) * radius,
          random() * 440 - 220,
        ],
        i * 3,
      )
    }
    return values
  }, [])
  useFrame((_, delta) => {
    elapsed.current = advanceExteriorTime(
      elapsed.current,
      delta,
      paused || reduced.current || document.hidden,
    )
    if (material.current) material.current.uniforms.time.value = elapsed.current
  })
  return (
    <points
      name="cruise-star-parallax"
      frustumCulled={false}
      raycast={skipExteriorRaycast}
    >
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        toneMapped={false}
        vertexShader={`
        uniform float time;
        varying float fade;
        void main() {
          vec3 p = position;
          p.z = mod(p.z + time * 6.0 + 220.0, 440.0) - 220.0;
          fade = 1.0 - smoothstep(180.0, 220.0, abs(p.z));
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = clamp(150.0 / max(1.0, -view.z), 0.8, 2.4);
        }`}
        fragmentShader={`
        varying float fade;
        void main() {
          float core = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(0.68, 0.84, 1.0, core * fade * 0.7);
          #include <colorspace_fragment>
        }`}
      />
    </points>
  )
}
