// @vitest-environment node
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Raycaster,
  Texture,
  Vector3,
} from 'three'
import { expect, it } from 'vitest'
import { loadPanoramicBay } from '../../test/loadPanoramicBay'
import { batchPanoramicPassage } from './batchPanoramicPassage'
import { BAY_CENTERS, BAY_DEPTH } from './passageLayout'

it('the actual shared passage asset leaves side and roof views behind transparent glass', async () => {
  const scene = await loadPanoramicBay()
  try {
    for (const [origin, direction] of [
      [new Vector3(0, 0.5, 0), new Vector3(-1, 0, 0)],
      [new Vector3(0, 1.7, 0), new Vector3(1, 0, 0)],
      [new Vector3(0, 2.7, 0), new Vector3(-1, 0, 0)],
      [new Vector3(0.75, 1.7, 0), new Vector3(0, 1, 0)],
    ]) {
      const first = new Raycaster(origin, direction, 0, 4).intersectObjects(
        scene.children,
        true,
      )[0]
      expect(first?.object).toBeInstanceOf(Mesh)
      if (!(first.object instanceof Mesh)) throw new Error('Missing glass mesh')
      expect(first.object.name).toContain('GLASS')
      const materials = Array.isArray(first.object.material)
        ? first.object.material
        : [first.object.material]
      expect(materials.every((material) => material.transparent)).toBe(true)
      expect(materials.every((material) => material.opacity <= 0.15)).toBe(true)
      expect(materials.every((material) => material.side === DoubleSide)).toBe(
        true,
      )
    }
  } finally {
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.geometry.dispose()
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material]
      materials.forEach((material) => material.dispose())
    })
  }
})

it('keeps solid backing under the grilles and reflects only on the owned deck material', async () => {
  const source = await loadPanoramicBay()
  const passage = batchPanoramicPassage(source, BAY_CENTERS)
  passage.root.updateMatrixWorld(true)
  const reflection = new Texture()
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 0.15)
  const probe = (x: number, z: number) => {
    down.ray.origin.set(x, 0.1, z)
    return down.intersectObject(passage.root)[0]
  }
  try {
    for (const z of BAY_CENTERS) {
      const hatch = z + BAY_DEPTH / 4
      expect(probe(0, hatch).point.y).toBeCloseTo(0, 4)
      for (const side of [-1, 1]) {
        expect(probe(side * 1.057, hatch).point.y).toBeCloseTo(-0.002, 4)
        expect(probe(side * 1.077, hatch + 0.021).point.y).toBeCloseTo(
          -0.031,
          4,
        )
        expect(probe(side * 1.496, hatch).object.name).toContain('Cyan')
        expect(probe(side * 1.496, z + 0.917).object.name).toContain('Amber')
      }
      expect(probe(0, z - BAY_DEPTH / 2).point.y).toBeGreaterThan(-0.04)
    }
    const hatch = probe(0, BAY_CENTERS[1] + BAY_DEPTH / 4).object
    if (
      !(hatch instanceof Mesh) ||
      !(hatch.material instanceof MeshStandardMaterial)
    )
      throw new Error('Missing deck finish')
    expect(hatch.material.emissiveMap).toBeInstanceOf(Texture)
    expect(hatch.geometry.hasAttribute('uv')).toBe(true)
    passage.setReflection(reflection)
    expect(hatch.material.envMap).toBe(reflection)
    source.traverse((node) => {
      if (node instanceof Mesh)
        expect(node.material.envMap).not.toBe(reflection)
    })
    passage.setReflection(null)
    expect(hatch.material.envMap).toBeNull()
  } finally {
    passage.dispose()
    reflection.dispose()
  }
})

it('keeps the view clear above the wing and the hull behind the tinted panes', async () => {
  const source = await loadPanoramicBay()
  const passage = batchPanoramicPassage(source, BAY_CENTERS)
  passage.root.updateMatrixWorld(true)
  try {
    for (const z of BAY_CENTERS) {
      for (const side of [-1, 1]) {
        const sightline = (slope: number) =>
          new Raycaster(
            new Vector3(0, 1.7, z + 0.18),
            new Vector3(side, slope, 0).normalize(),
            0,
            6,
          ).intersectObject(passage.root)
        const clear = sightline(0)
        expect(clear).toHaveLength(1)
        const pane = clear[0].object
        if (
          !(pane instanceof Mesh) ||
          !(pane.material instanceof MeshBasicMaterial)
        )
          throw new Error('Missing passage glass')
        expect(pane.material.transparent).toBe(true)
        expect(pane.material.depthWrite).toBe(false)
        expect(pane.material.forceSinglePass).toBe(true)
        expect(pane.material.vertexColors).toBe(true)
        const color = pane.geometry.getAttribute('color')
        expect(color.itemSize).toBe(4)
        const opacityAt = ({
          face,
          barycoord,
          object,
        }: (typeof clear)[number]) => {
          if (!face || !barycoord || object !== pane)
            throw new Error('Expected a glazing triangle')
          return (
            pane.material.opacity *
            (color.getW(face.a) * barycoord.x +
              color.getW(face.b) * barycoord.y +
              color.getW(face.c) * barycoord.z)
          )
        }
        expect(opacityAt(clear[0])).toBeLessThan(0.03)
        expect(opacityAt(sightline(0.26)[0])).toBeGreaterThan(0.08)
        for (const slope of [-0.32, -0.65]) {
          const [first, second] = sightline(slope)
          expect(first.object).toBe(pane)
          expect(second.object.name).toContain('Orbital cladding')
          expect(second.distance).toBeGreaterThan(first.distance)
        }
      }
    }
  } finally {
    passage.dispose()
  }
})
