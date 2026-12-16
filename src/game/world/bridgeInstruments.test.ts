// @vitest-environment node
import { readFileSync } from 'node:fs'
import { Mesh, MeshBasicMaterial, Raycaster, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { bridgePoint } from './bridgePlacement'
import { COMMAND_SEGMENTS } from './commandLayout'
import { prepareTransitionModel } from './transitionModel'

it('keeps the raised instrument banks on the desks, dimmable and outside interaction picking', async () => {
  const bytes = readFileSync(
    new URL(
      '../../../public/models/cruz-del-sur-bridge-instruments.glb',
      import.meta.url,
    ),
  )
  const texture = new Texture()
  const loader = new GLTFLoader().register(() => ({
    name: 'InstrumentGeometryValidation',
    loadTexture: () => Promise.resolve(texture),
  }))
  const { scene } = await loader.parseAsync(new Uint8Array(bytes).buffer, '')
  scene.updateMatrixWorld(true)
  const model = prepareTransitionModel(scene)
  const source = scene.children[0]
  const finish = model.root.children[0]
  try {
    expect(scene.children).toHaveLength(1)
    if (
      !(source instanceof Mesh) ||
      !(finish instanceof Mesh) ||
      !(finish.material instanceof MeshBasicMaterial)
    )
      throw new Error('Expected one baked instrument batch')
    expect(source.geometry.index.count / 3).toBeLessThan(4500)
    expect(finish.material.map).toBe(texture)
    model.setPower(0.25)
    expect(finish.material.color.r).toBe(0.25)
    model.setPower(1)
    expect(finish.material.color.r).toBe(1)
    for (const index of [1, 5]) {
      const { x, z, yaw, length } = COMMAND_SEGMENTS[index]
      const probe = (u: number, v: number) =>
        new Raycaster(
          new Vector3(
            ...bridgePoint([
              x + u * Math.cos(yaw) + v * Math.sin(yaw),
              1.6,
              z - u * Math.sin(yaw) + v * Math.cos(yaw),
            ]),
          ),
          new Vector3(0, -1, 0),
          0,
          0.6,
        )
      for (const side of [-1, 1]) {
        const ray = probe((side * length) / 4, -0.134)
        expect(ray.intersectObject(source)[0].point.y).toBeCloseTo(1.182, 2)
        expect(ray.intersectObject(model.root)).toHaveLength(0)
      }
      expect(probe(0, -0.08).intersectObject(source)[0].point.y).toBeCloseTo(
        1.066,
        3,
      )
    }
  } finally {
    model.dispose()
    if (source instanceof Mesh) {
      source.geometry.dispose()
      source.material.dispose()
    }
    texture.dispose()
  }
})
