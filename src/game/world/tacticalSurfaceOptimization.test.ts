// @vitest-environment node
import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { optimizeTacticalSurface } from '../../../scripts/assets/optimizeTacticalSurface'

it('removes redundant planar subdivisions without changing bounds or the source', async () => {
  const source = new BoxGeometry(2, 3, 4, 8, 8, 8)
  source.computeBoundingBox()
  const positions = source.getAttribute('position').array.slice()
  const indices = source.index!.array.slice()
  const result = await optimizeTacticalSurface(source)
  const material = new MeshBasicMaterial()
  try {
    // A strict zero-error threshold may conservatively retain some coplanar
    // subdivisions. Require reduction and unchanged visible face intersections.
    expect(result.index!.count).toBeLessThan(source.index!.count)
    expect(result.getAttribute('position').count).toBeLessThan(
      positions.length / 3,
    )
    for (const axis of [
      new Vector3(1, 0, 0),
      new Vector3(0, 1, 0),
      new Vector3(0, 0, 1),
    ]) {
      for (const sign of [-1, 1]) {
        const origin = axis.clone().multiplyScalar(sign * 5)
        const ray = new Raycaster(origin, origin.clone().normalize().negate())
        const before = ray.intersectObject(new Mesh(source, material))[0]
        const after = ray.intersectObject(new Mesh(result, material))[0]
        expect(before).toBeDefined()
        expect(after).toBeDefined()
        expect(after.distance).toBeCloseTo(before.distance, 6)
      }
    }
    expect(result.boundingBox!.equals(source.boundingBox!)).toBe(true)
    expect(source.getAttribute('position').array).toEqual(positions)
    expect(source.index!.array).toEqual(indices)
    expect(result).not.toBe(source)
  } finally {
    source.dispose()
    result.dispose()
    material.dispose()
  }
})
