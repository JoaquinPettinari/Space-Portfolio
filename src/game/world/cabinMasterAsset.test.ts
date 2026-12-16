// @vitest-environment node
import { readFileSync } from 'node:fs'
import { Group, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { loadTacticalSource } from '../../../scripts/assets/tacticalSources'
import { BULKHEAD_DEPTH, BULKHEAD_LEAF_TRAVEL } from './bulkhead'
import {
  assembleCurrentShip,
  CABIN_MASTER_ASSET,
  CABIN_MASTER_LEAVES_ASSET,
} from './cabinMaster'

type Asset = {
  nodes: {
    name: string
    mesh?: number
    translation?: number[]
    rotation?: number[]
    scale?: number[]
    camera?: number
  }[]
  meshes: {
    primitives: { attributes: { POSITION: number }; indices: number }[]
  }[]
  accessors: { count: number; min?: number[]; max?: number[] }[]
  materials: {
    name: string
    alphaMode?: string
    pbrMetallicRoughness?: { baseColorFactor?: number[] }
  }[]
  images: { bufferView?: number; uri?: string }[]
  cameras?: unknown[]
  extensions?: Record<string, unknown>
}
function read(name: string): Asset {
  const bytes = readFileSync(
    new URL(`../../../public/models/${name}.glb`, import.meta.url),
  )
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF')
  return JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  ) as Asset
}

it('ships the master in world metres with its vestibule, embedded textures and no studio lights', () => {
  const asset = read('cabin-master-static')
  expect(
    asset.nodes.some((node) => node.name.startsWith('CABIN_MASTER_vestibule_')),
  ).toBe(true)
  expect(
    asset.nodes.some((node) =>
      node.name.startsWith('CABIN_MASTER_access_status_'),
    ),
  ).toBe(true)
  expect(
    asset.nodes.some(
      (node) =>
        node.name === 'LEAF_LEFT_SLIDE' || node.name === 'LEAF_RIGHT_SLIDE',
    ),
  ).toBe(false)
  expect(asset.nodes.every((node) => node.camera === undefined)).toBe(true)
  expect(asset.extensions?.KHR_lights_punctual).toBeUndefined()
  expect(asset.images.length).toBeGreaterThan(2)
  expect(
    asset.images.every((image) => image.bufferView !== undefined && !image.uri),
  ).toBe(true)
  const positions = asset.meshes.flatMap((mesh) =>
    mesh.primitives.map(
      (primitive) => asset.accessors[primitive.attributes.POSITION],
    ),
  )
  expect(
    Math.min(...positions.map((position) => position.min![2])),
  ).toBeGreaterThan(10)
  expect(
    Math.max(...positions.map((position) => position.max![2])),
  ).toBeGreaterThan(21)
  expect(
    Math.max(...positions.map((position) => position.max![2])),
  ).toBeLessThan(22)
  const glass = asset.materials.filter(
    (material) => material.alphaMode === 'BLEND',
  )
  expect(glass.length).toBeGreaterThan(0)
  expect(
    glass.some(
      (material) =>
        (material.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1) < 0.1,
    ),
  ).toBe(true)
})

it('exports independent door pivots with unscaled axes and unchanged opening travel', () => {
  const asset = read('cabin-master-sliding-leaves')
  for (const [name, x] of [
    ['LEAF_LEFT_SLIDE', -0.685],
    ['LEAF_RIGHT_SLIDE', 0.685],
  ] as const) {
    const pivot = asset.nodes.find((node) => node.name === name)!
    expect(pivot).toBeDefined()
    expect(pivot.translation?.[0]).toBeCloseTo(x)
    expect(pivot.translation?.slice(1)).toEqual([0, 0])
    expect(pivot.scale ?? [1, 1, 1]).toEqual([1, 1, 1])
    expect(pivot.rotation ?? [0, 0, 0, 1]).toEqual([0, 0, 0, 1])
  }
  expect(asset.nodes.filter((node) => node.mesh === undefined)).toHaveLength(2)
  expect(asset.extensions?.KHR_lights_punctual).toBeUndefined()
})

it('seals the moving joint and track while leaving the open access clear', async () => {
  const [cabin, doors] = await Promise.all(
    [CABIN_MASTER_ASSET, CABIN_MASTER_LEAVES_ASSET].map((path) =>
      loadTacticalSource(new URL('../../../public' + path, import.meta.url)),
    ),
  )
  const root = assembleCurrentShip(new Group(), cabin.scene, doors.scene)
  root.updateMatrixWorld(true)
  const ray = new Raycaster()
  const blocked = (from: Vector3, to: Vector3) => {
    ray.set(from, to.clone().sub(from).normalize())
    ray.far = from.distanceTo(to)
    return ray.intersectObject(root).length > 0
  }
  const across = (x: number, y: number) =>
    blocked(
      new Vector3(x, y, BULKHEAD_DEPTH + 0.85),
      new Vector3(x, y, BULKHEAD_DEPTH - 0.85),
    )
  for (const y of [0.1, 1.7, 2.45]) expect(across(0, y)).toBe(true)

  for (const halfway of [true, false]) {
    for (const side of [-1, 1]) {
      const name = side < 0 ? 'LEAF_LEFT_SLIDE' : 'LEAF_RIGHT_SLIDE'
      root.getObjectByName(name)!.position.x +=
        (side * BULKHEAD_LEAF_TRAVEL) / 2
    }
    root.updateMatrixWorld(true)
    expect(across(0, 1.7)).toBe(false)
    for (const x of [-1.2, 1.2]) expect(across(x, 1.7)).toBe(halfway)
  }
  for (const x of [-1.28, 0, 1.28]) {
    for (const y of [0.1, 1.7, 2.35]) expect(across(x, y)).toBe(false)
    expect(across(x, 2.54)).toBe(true)
  }
  // A visitor standing inside the reveal can look directly into both pockets.
  for (const z of [11.5, BULKHEAD_DEPTH, 11.79]) {
    const eye = new Vector3(0, 1.7, z)
    for (const x of [-3, 0, 3]) {
      expect(blocked(eye, new Vector3(x, 3.34, z))).toBe(true)
    }
    for (const x of [-3, 3]) {
      expect(blocked(eye, new Vector3(x, 1.7, z))).toBe(true)
    }
  }
})
