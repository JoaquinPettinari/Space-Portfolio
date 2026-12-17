import { useTexture } from '@react-three/drei'
import { SRGBColorSpace } from 'three'

// Four rails in one draw. Coordinates are millimetres relative to SCREEN_UI.
// The two long strips and the rotated side strip share a 384 × 64 SVG atlas.
const rails = [
  [-183, 124, 183, 104, 0, 0, 384, 20],
  [-183, -104, 183, -124, 0, 22, 384, 42],
  [-187, 104, -173, -104, 88, 45, 296, 59],
  [173, 104, 187, -104, 88, 45, 296, 59],
]
const positions: number[] = []
const uvs: number[] = []
const indices: number[] = []
rails.forEach(([l, t, r, b, u, v, s, w], i) => {
  const start = i * 4
  positions.push(l, t, 0, l, b, 0, r, b, 0, r, t, 0)
  const corners = i < 2 ? [u, v, u, w, s, w, s, v] : [u, v, s, v, s, w, u, w]
  uvs.push(...corners.map((value, j) => (j % 2 ? 1 - value / 64 : value / 384)))
  indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
})
const vertices = new Float32Array(positions)
const coordinates = new Float32Array(uvs)
const faces = new Uint16Array(indices)

export function TabletTrim() {
  const map = useTexture(
    '/textures/cruz-del-sur/tablet-trim.svg',
    (texture) => {
      if (!Array.isArray(texture)) texture.colorSpace = SRGBColorSpace
    },
  )
  return (
    <mesh position={[0, 0, -0.0014]} scale={0.001} raycast={() => {}}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[vertices, 3]} />
        <bufferAttribute attach="attributes-uv" args={[coordinates, 2]} />
        <bufferAttribute attach="index" args={[faces, 1]} />
      </bufferGeometry>
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  )
}
