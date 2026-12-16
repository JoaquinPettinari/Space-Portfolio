// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Raycaster,
  Texture,
  Vector3,
} from 'three'
import { prepareTransitionModel } from './transitionModel'
import { expect, it } from 'vitest'

it('draws the baked furniture in one batch, with no proxy radio or preview lights', () => {
  const bytes = readFileSync(
    new URL(
      '../../../public/models/cruz-del-sur-furniture-light.glb',
      import.meta.url,
    ),
  )
  const asset = JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  ) as {
    nodes: { mesh: number }[]
    meshes: {
      primitives: {
        indices: number
        material: number
        attributes: { TEXCOORD_0: number }
      }[]
    }[]
    accessors: { count: number }[]
    materials: { name: string; emissiveTexture?: { index: number } }[]
    images: unknown[]
    cameras?: unknown[]
    extensions?: { KHR_lights_punctual?: unknown }
  }
  expect(asset.nodes).toHaveLength(1)
  const parts = asset.meshes[asset.nodes[0].mesh].primitives
  expect(parts).toHaveLength(1)
  const surface = parts[0]
  expect(asset.accessors[surface.indices].count).toBe(30 * 6)
  expect(asset.accessors[surface.attributes.TEXCOORD_0].count).toBe(30 * 4)
  expect(asset.images).toHaveLength(1)
  expect(asset.materials[surface.material]).toMatchObject({
    name: 'Furniture / Baked graphite',
    emissiveTexture: { index: 0 },
  })
  expect(asset.cameras).toBeUndefined()
  expect(asset.extensions?.KHR_lights_punctual).toBeUndefined()
})

it('dims the inserts with cabin power and leaves interactive objects reachable', () => {
  const map = new Texture()
  const source = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshStandardMaterial({
      name: 'Furniture / Baked graphite',
      emissiveMap: map,
    }),
  )
  const model = prepareTransitionModel(source)
  const material = (model.root as Mesh).material
  if (!(material instanceof MeshBasicMaterial))
    throw new Error('Missing baked finish')
  const ray = new Raycaster(new Vector3(0, 0, 2), new Vector3(0, 0, -1))
  expect(ray.intersectObject(source).length).toBeGreaterThan(0)
  expect(ray.intersectObject(model.root)).toHaveLength(0)
  model.setPower(0.25)
  expect(material.color.r).toBe(0.25)
  model.setPower(1)
  expect(material.color.r).toBe(1)
  expect(material.map).toBe(map)
  model.dispose()
  source.geometry.dispose()
  source.material.dispose()
  map.dispose()
})

it('ships only the static kitchenette, with textured materials and a separately addressable coffee machine', () => {
  const bytes = readFileSync(
    new URL('../../../public/models/cruz-del-sur-galley.glb', import.meta.url),
  )
  const document = JSON.parse(
    bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
  ) as {
    nodes: { name?: string; extras?: { runtime_zone?: string } }[]
    meshes: { primitives: unknown[] }[]
    materials: {
      normalTexture?: unknown
      pbrMetallicRoughness?: { metallicRoughnessTexture?: unknown }
    }[]
    cameras?: unknown[]
    animations?: unknown[]
  }
  expect(bytes.subarray(0, 4).toString()).toBe('glTF')
  expect(bytes.readUInt32LE(8)).toBe(bytes.length)
  expect(bytes.length).toBeLessThan(3_000_000)
  expect(
    new Set(
      document.nodes.flatMap((n) =>
        n.extras?.runtime_zone ? [n.extras.runtime_zone] : [],
      ),
    ),
  ).toEqual(new Set(['coffee', 'static']))
  expect(
    document.meshes.reduce((n, mesh) => n + mesh.primitives.length, 0),
  ).toBeLessThanOrEqual(24)
  expect(
    document.materials.filter((m) => m.normalTexture).length,
  ).toBeGreaterThanOrEqual(4)
  expect(
    document.materials.filter(
      (m) => m.pbrMetallicRoughness?.metallicRoughnessTexture,
    ).length,
  ).toBeGreaterThanOrEqual(4)
  expect(document.cameras).toBeUndefined()
  expect(document.animations).toBeUndefined()
})
