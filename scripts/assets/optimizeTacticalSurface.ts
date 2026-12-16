import { BufferAttribute, BufferGeometry } from 'three'
import { MeshoptSimplifier } from 'meshoptimizer'

/** Offline only: weld identical positions and collapse zero-error surface edges.
 * The display has no normals/UVs; its separately exported contour stays intact. */
export async function optimizeTacticalSurface(source: BufferGeometry) {
  await MeshoptSimplifier.ready
  const positions = source.getAttribute('position')
  const indices = source.getIndex()
  if (!(positions.array instanceof Float32Array) || !indices)
    throw new Error('Expected indexed Float32 tactical surface')
  const welded = MeshoptSimplifier.generatePositionRemap(positions.array, 3)
  const input = Uint32Array.from(indices.array, (index) => welded[index])
  const [simplified, error] = MeshoptSimplifier.simplify(
    input,
    positions.array,
    3,
    0,
    0,
  )
  if (error !== 0)
    throw new Error('Tactical surface exceeded zero-error budget')
  // compactMesh remaps indices in place; unused vertices never reach the GPU.
  const [remap, count] = MeshoptSimplifier.compactMesh(simplified)
  const compact = new Float32Array(count * 3)
  for (let index = 0; index < remap.length; index++) {
    const destination = remap[index]
    if (destination === 0xffffffff) continue
    compact.set(
      positions.array.subarray(index * 3, index * 3 + 3),
      destination * 3,
    )
  }
  const surface = new BufferGeometry()
  surface.setAttribute('position', new BufferAttribute(compact, 3))
  surface.setIndex(new BufferAttribute(simplified, 1))
  surface.computeBoundingBox()
  surface.computeBoundingSphere()
  return surface
}
