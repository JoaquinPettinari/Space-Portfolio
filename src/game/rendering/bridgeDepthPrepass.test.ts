// @vitest-environment node
import { Group, Mesh, BoxGeometry, MeshStandardMaterial } from 'three'
import { expect, it } from 'vitest'
import { installBridgeDepthPrepass } from './bridgeDepthPrepass'

it('limits prepasses to measured opaque batches and preserves shared geometry and materials', () => {
  const root = new Group(),
    geometry = new BoxGeometry(),
    material = new MeshStandardMaterial()
  const table = new Mesh(geometry, material)
  table.name = 'REFINED_bridge_tactical_BRIDGE_V15_Metal001'
  const unrelated = new Mesh(geometry, material)
  unrelated.name = 'unmeasured-wall'
  const glassMaterial = new MeshStandardMaterial({
    transparent: true,
    opacity: 0.4,
  })
  const glass = new Mesh(geometry, glassMaterial)
  glass.name = 'APPROVED_CEILING_7'
  root.add(table, unrelated, glass)
  const restore = installBridgeDepthPrepass(root)
  const duplicate = installBridgeDepthPrepass(root)
  expect(table.children).toHaveLength(1)
  expect(unrelated.children).toHaveLength(0)
  expect(glass.children).toHaveLength(0)
  const depth = table.children[0] as Mesh
  expect(depth.geometry).toBe(geometry)
  expect(table.material).toBe(material)
  duplicate()
  expect(table.children).toHaveLength(1)
  restore()
  expect(table.children).toHaveLength(0)
  geometry.dispose()
  material.dispose()
  glassMaterial.dispose()
})
