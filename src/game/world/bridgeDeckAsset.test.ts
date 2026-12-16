// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PropertyBinding,
  Texture,
} from 'three'
import { expect, it, vi } from 'vitest'
import { prepareTransitionModel } from './transitionModel'

function readModel(name: string) {
  const bytes = readFileSync(
    new URL(`../../../public/models/cruz-del-sur-${name}.glb`, import.meta.url),
  )
  return JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  ) as {
    nodes: { name: string; mesh: number }[]
    meshes: {
      primitives: { attributes: { POSITION: number }; material: number }[]
    }[]
    materials: { name: string; emissiveTexture?: { index: number } }[]
    accessors: { min: number[]; max: number[] }[]
    cameras?: unknown[]
    extensions?: { KHR_lights_punctual?: unknown }
  }
}

it('matches the old floor bounds and keeps flush inserts within four draws', () => {
  const source = readModel('clean-bridge-relay-ready')
  const deck = readModel('bridge-deck')
  const original = source.nodes.filter(
    (node) =>
      PropertyBinding.sanitizeNodeName(node.name) ===
      'REFINED_bridge_static_CDS_DETAIL_Graphite_deck_-_restrained_foot_traffic',
  )
  expect(original).toHaveLength(1)
  const old = source.meshes[original[0].mesh].primitives[0]
  const { min, max } = source.accessors[old.attributes.POSITION]
  const parts = deck.nodes.flatMap((node) => deck.meshes[node.mesh].primitives)
  expect(parts).toHaveLength(4)
  const plates = parts.find(
    (part) =>
      deck.materials[part.material].name === 'Deck / Brushed blue steel',
  )!
  expect(deck.materials[plates.material].emissiveTexture).toBeDefined()
  expect(deck.accessors[plates.attributes.POSITION]).toMatchObject({ min, max })
  for (const part of parts)
    expect(deck.accessors[part.attributes.POSITION].max[1]).toBeLessThan(0.007)
  expect(deck.cameras).toBeUndefined()
  expect(deck.extensions?.KHR_lights_punctual).toBeUndefined()
})

it('dims baked plates without changing or disposing the cached texture', () => {
  const texture = new Texture()
  const release = vi.spyOn(texture, 'dispose')
  const source = new Mesh(
    undefined,
    new MeshStandardMaterial({
      name: 'Deck / Brushed blue steel',
      emissiveMap: texture,
    }),
  )
  const model = prepareTransitionModel(source)
  const plates = (model.root as Mesh).material
  if (!(plates instanceof MeshBasicMaterial))
    throw new Error('Missing baked deck')
  expect(plates.map).toBe(texture)
  model.setPower(0.3)
  expect(plates.color.r).toBeCloseTo(0.3)
  model.setPower(1)
  expect(plates.color.r).toBe(1)
  const dispose = vi.spyOn(plates, 'dispose')
  model.dispose()
  expect(dispose).toHaveBeenCalledOnce()
  expect(release).not.toHaveBeenCalled()
  expect(source.material.emissiveMap).toBe(texture)
  source.material.dispose()
  source.geometry.dispose()
  texture.dispose()
})
