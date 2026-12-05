// @vitest-environment node
import { readFileSync } from 'node:fs'
import { Mesh, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { stationView } from '../interaction/station'
import { RELAY_MOUNT_OFFSET_Z } from './relayMountLayout'

type Asset = {
  materials: { name: string }[]
  images?: { bufferView: number }[]
  textures?: unknown[]
  samplers?: unknown[]
  bufferViews: { byteOffset?: number; byteLength: number }[]
  cameras?: unknown[]
  animations?: unknown[]
  extensions?: { KHR_lights_punctual?: unknown }
}
function readAsset(name: string) {
  const bytes = readFileSync(
    new URL('../../../public/models/' + name, import.meta.url),
  )
  const length = bytes.readUInt32LE(12)
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + length)) as Asset
  return { bytes, length, document, binary: bytes.subarray(28 + length) }
}
async function geometryOnly(name: string) {
  const { bytes, length, document } = readAsset(name)
  document.materials = document.materials.map(({ name }) => ({ name }))
  delete document.images
  delete document.textures
  delete document.samplers
  const encoded = Buffer.from(JSON.stringify(document))
  const padded = Buffer.alloc(Math.ceil(encoded.length / 4) * 4, 0x20)
  encoded.copy(padded)
  const chunk = bytes.subarray(20 + length)
  const glb = Buffer.alloc(20 + padded.length + chunk.length)
  glb.writeUInt32LE(0x46546c67, 0)
  glb.writeUInt32LE(2, 4)
  glb.writeUInt32LE(glb.length, 8)
  glb.writeUInt32LE(padded.length, 12)
  glb.writeUInt32LE(0x4e4f534a, 16)
  padded.copy(glb, 20)
  chunk.copy(glb, 20 + padded.length)
  return (await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, ''))
    .scene
}

it('preserves every transition image byte while retiring the old niche', () => {
  const before = readAsset('cruz-del-sur-transition-galley-ready.glb')
  const after = readAsset('cruz-del-sur-transition-relay-ready.glb')
  expect(after.document.images).toEqual(before.document.images)
  for (const image of before.document.images ?? []) {
    const view = before.document.bufferViews[image.bufferView]
    const start = view.byteOffset ?? 0
    expect(after.binary.subarray(start, start + view.byteLength)).toEqual(
      before.binary.subarray(start, start + view.byteLength),
    )
  }
})

it('preserves bridge textures while removing only the obsolete port jamb solids', () => {
  const before = readAsset('cruz-del-sur-clean-bridge-transition-ready.glb')
  const after = readAsset('cruz-del-sur-clean-bridge-relay-ready.glb')
  expect(after.document.images?.length).toBe(before.document.images?.length)
  for (const [index, image] of (before.document.images ?? []).entries()) {
    const oldView = before.document.bufferViews[image.bufferView]
    const newView =
      after.document.bufferViews[after.document.images![index].bufferView]
    const oldStart = oldView.byteOffset ?? 0
    const newStart = newView.byteOffset ?? 0
    expect(
      after.binary.subarray(newStart, newStart + newView.byteLength),
    ).toEqual(before.binary.subarray(oldStart, oldStart + oldView.byteLength))
  }
})

it('keeps the physical relay accessible from its inspection pose', async () => {
  const panel = await geometryOnly('cruz-del-sur-relay-panel.glb')
  const transition = await geometryOnly(
    'cruz-del-sur-transition-relay-ready.glb',
  )
  const bridge = await geometryOnly('cruz-del-sur-clean-bridge-relay-ready.glb')
  const adjacent = await Promise.all(
    [
      'cruz-del-sur-port-display.glb',
      'cruz-del-sur-reference-details-galley-ready.glb',
      'cruz-del-sur-vestibule-window-ready.glb',
    ].map(geometryOnly),
  )
  try {
    panel.position.z = RELAY_MOUNT_OFFSET_Z
    panel.updateMatrixWorld(true)
    transition.updateMatrixWorld(true)
    bridge.updateMatrixWorld(true)
    adjacent.forEach((root) => root.updateMatrixWorld(true))
    const view = stationView('relay')
    const origin = new Vector3(...view.position)
    const direction = new Vector3(...view.lookAt).sub(origin).normalize()
    const ray = new Raycaster(origin, direction, 0, 3)
    const panelHits = ray.intersectObject(panel, true)
    expect(panelHits.length).toBeGreaterThan(0)
    const obstacles = ray.intersectObject(transition, true)
    expect(
      obstacles.filter((hit) => hit.distance < panelHits[0].distance),
    ).toEqual([])
    for (const approach of [
      origin,
      new Vector3(-2, 1.65, -0.3),
      new Vector3(-3.4, 1.65, -0.3),
      new Vector3(-2.2, 1.65, 0.9),
      new Vector3(-3.4, 1.65, 0.9),
    ]) {
      for (const x of [
        -3.25, -3.2, -3.15, -3.08, -3.02, -2.85, -2.65, -2.45, -2.28,
      ]) {
        for (const y of [1.32, 1.55, 1.75]) {
          ray.set(new Vector3(x, y, 0), new Vector3(0, 0, 1))
          const target = ray.intersectObject(panel, true)[0].point.clone()
          ray.set(approach, target.sub(approach).normalize())
          const surface = ray.intersectObject(panel, true)[0]
          expect(surface, `Panel coverage at ${x}, ${y}`).toBeDefined()
          for (const structure of [transition, bridge, ...adjacent]) {
            expect(
              ray
                .intersectObject(structure, true)
                .filter((hit) => hit.distance < surface.distance - 0.001)
                .map((hit) => ({
                  name: hit.object.name,
                  point: hit.point.toArray(),
                })),
              `Clear connector sightline at ${x}, ${y} asset ${[transition, bridge, ...adjacent].indexOf(structure)}`,
            ).toEqual([])
          }
        }
      }
    }
    const channels = new Set<string>()
    let triangles = 0
    panel.traverse((object) => {
      if (typeof object.userData.relay_channel === 'string')
        channels.add(object.userData.relay_channel)
      if (object instanceof Mesh)
        triangles +=
          (object.geometry.index?.count ??
            object.geometry.attributes.position.count) / 3
    })
    expect([...channels].sort()).toEqual(['power', 'signal', 'sync'])
    expect(triangles).toBeLessThan(40000)
    const { document } = readAsset('cruz-del-sur-relay-panel.glb')
    expect(document.cameras).toBeUndefined()
    expect(document.animations).toBeUndefined()
    expect(document.extensions?.KHR_lights_punctual).toBeUndefined()
  } finally {
    for (const root of [panel, transition, bridge, ...adjacent])
      root.traverse((object) => {
        if (!(object instanceof Mesh)) return
        object.geometry.dispose()
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          material.dispose()
      })
  }
}, 30000)
