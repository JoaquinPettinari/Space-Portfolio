import { Group, Mesh, BoxGeometry, MeshStandardMaterial, Texture } from 'three'
import { expect, it, vi } from 'vitest'
import { prepareTransitionModel } from './transitionModel'

it('reuses the framed photo texture and fades its shelf lighting with cabin power', () => {
  const map = new Texture()
  const original = new MeshStandardMaterial({
    name: 'TRANSITION_PBR_SHELVES_Personal_photograph_2',
    map,
  })
  const geometry = new BoxGeometry()
  const model = prepareTransitionModel(new Mesh(geometry, original))
  const finish = (model.root as Mesh<BoxGeometry, MeshStandardMaterial>)
    .material
  expect(finish.emissiveMap).toBe(map)
  expect(original.emissiveMap).toBeNull()
  model.setPower(0)
  expect(finish.emissiveIntensity).toBe(0)
  model.setPower(1)
  expect(finish.emissiveIntensity).toBeGreaterThan(0)
  model.dispose()
  map.dispose()
  original.dispose()
  geometry.dispose()
})

it('keeps the baked bridge lighting and metal finish when power is restored', () => {
  const map = new Texture()
  const material = new MeshStandardMaterial({
    name: 'CEILING_RUNTIME CEILING FINISH / Brushed edge alloy',
    emissiveMap: map,
    emissive: 0xeeeeee,
    emissiveIntensity: 1.2,
    roughness: 0.34,
  })
  const geometry = new BoxGeometry()
  const model = prepareTransitionModel(new Mesh(geometry, material))
  const finish = (model.root as Mesh<BoxGeometry, MeshStandardMaterial>)
    .material
  expect(finish.emissiveMap).toBe(map)
  expect(finish.roughness).toBe(material.roughness)
  expect(finish.emissive.equals(material.emissive)).toBe(true)
  model.setPower(0.25)
  expect(finish.emissiveIntensity).toBeCloseTo(0.3)
  model.setPower(1)
  expect(finish.emissiveIntensity).toBe(material.emissiveIntensity)
  model.dispose()
  material.dispose()
  geometry.dispose()
  map.dispose()
})

it('dims the reflected ceiling accents with power and keeps the vent recess dark', () => {
  const source = new Group()
  const geometry = new BoxGeometry()
  const rib = new MeshStandardMaterial({
    name: 'CEILING_RUNTIME CEILING FINISH / Brushed edge alloy',
  })
  const vent = new MeshStandardMaterial({
    name: 'CEILING_RUNTIME CEILING / Deep gasket and ventilation recess',
  })
  source.add(new Mesh(geometry, rib), new Mesh(geometry, vent))
  const model = prepareTransitionModel(source)
  const [edge, recess] = model.root.children as Mesh<
    BoxGeometry,
    MeshStandardMaterial
  >[]
  expect(edge.material.emissive.getHex()).not.toBe(0)
  expect(recess.material.emissive.getHex()).toBe(0)
  expect(rib.emissive.getHex()).toBe(0)
  model.setPower(0)
  expect(edge.material.emissiveIntensity).toBe(0)
  model.setPower(1)
  expect(edge.material.emissiveIntensity).toBe(1)
  model.dispose()
  geometry.dispose()
  rib.dispose()
  vent.dispose()
})

it('preserves photo/PBR maps and cached resources while owning illumination changes', () => {
  const map = new Texture(),
    normalMap = new Texture()
  const material = new MeshStandardMaterial({
    map,
    normalMap,
    emissiveIntensity: 2,
  })
  const geometry = new BoxGeometry()
  const source = new Group()
  source.add(new Mesh(geometry, material), new Mesh(geometry, material))
  const model = prepareTransitionModel(source)
  const first = model.root.children[0] as Mesh<
    BoxGeometry,
    MeshStandardMaterial
  >
  const second = model.root.children[1] as Mesh<
    BoxGeometry,
    MeshStandardMaterial
  >
  expect(first.geometry).toBe(geometry)
  expect(first.material).not.toBe(material)
  expect(first.material).toBe(second.material)
  expect(first.material.map).toBe(map)
  expect(first.material.normalMap).toBe(normalMap)
  model.setReflection(map)
  model.setPower(0.5)
  expect(first.material.emissiveIntensity).toBe(1)
  expect(material.emissiveIntensity).toBe(2)
  expect(material.envMap).toBeNull()
  const ownDispose = vi.spyOn(first.material, 'dispose')
  const sourceDispose = vi.spyOn(material, 'dispose')
  const mapDispose = vi.spyOn(map, 'dispose')
  model.dispose()
  expect(ownDispose).toHaveBeenCalledOnce()
  expect(sourceDispose).not.toHaveBeenCalled()
  expect(mapDispose).not.toHaveBeenCalled()
  geometry.dispose()
  material.dispose()
  map.dispose()
  normalMap.dispose()
})
