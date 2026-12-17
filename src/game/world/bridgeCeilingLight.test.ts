// @vitest-environment node
import { readFileSync } from 'node:fs'
import { Mesh, MeshBasicMaterial, MeshStandardMaterial, Texture } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { prepareTransitionModel } from './transitionModel'

it('separates the warm lens profile from the metal and restores both with cabin power', async () => {
  const bytes = readFileSync(
    new URL(
      '../../../public/models/cruz-del-sur-sculpted-ceiling.glb',
      import.meta.url,
    ),
  )
  const header = JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  ) as {
    images: unknown[]
    cameras?: unknown[]
    extensions?: { KHR_lights_punctual?: unknown }
  }
  expect(header.images).toHaveLength(1)
  expect(header.cameras).toBeUndefined()
  expect(header.extensions?.KHR_lights_punctual).toBeUndefined()
  const texture = new Texture()
  const loader = new GLTFLoader().register(() => ({
    name: 'RoofGeometryValidation',
    loadTexture: () => Promise.resolve(texture),
  }))
  const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '')
  const model = prepareTransitionModel(scene)
  try {
    expect(model.root.children).toHaveLength(11)
    const batch = (name: string) => {
      const mesh = model.root.getObjectByName(name)
      if (!(mesh instanceof Mesh)) throw new Error('Missing roof batch ' + name)
      return mesh
    }
    const lens = batch('APPROVED_CEILING_6')
    const beam = batch('APPROVED_CEILING_8')
    const panel = batch('APPROVED_CEILING_10')
    if (
      !(lens.material instanceof MeshBasicMaterial) ||
      !(panel.material instanceof MeshBasicMaterial) ||
      !(beam.material instanceof MeshStandardMaterial)
    )
      throw new Error('Expected baked lenses and panels with a reflective beam')
    expect(lens.material.map).toBe(texture)
    expect(beam.material.emissiveMap).toBe(texture)
    // glTF measures V from the top. The first 64 rows hold the opal profile.
    const rows = (mesh: Mesh) => {
      const uv = mesh.geometry.getAttribute('uv')
      return Array.from({ length: uv.count }, (_, i) => uv.getY(i))
    }
    expect(Math.max(...rows(lens))).toBeLessThan(64 / 768)
    expect(Math.min(...rows(beam))).toBeGreaterThan(64 / 768)
    expect(Math.min(...rows(panel))).toBeGreaterThan(64 / 768)
    model.setPower(1)
    const full = lens.material.color.r
    const reflected = beam.material.emissiveIntensity
    expect(full).toBeGreaterThan(1)
    expect(reflected).toBeGreaterThan(0)
    model.setPower(0.28)
    expect(lens.material.color.r).toBeCloseTo(0.28 * full)
    expect(beam.material.emissiveIntensity).toBeCloseTo(0.28 * reflected)
    model.setPower(1)
    expect(lens.material.color.r).toBe(full)
    expect(beam.material.emissiveIntensity).toBe(reflected)
  } finally {
    model.dispose()
    for (const part of scene.children)
      if (part instanceof Mesh) {
        part.geometry.dispose()
        part.material.dispose()
      }
    texture.dispose()
  }
})
