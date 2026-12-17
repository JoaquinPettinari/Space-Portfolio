// @vitest-environment node
import { readFileSync } from 'node:fs'
import {
  Bone,
  Box3,
  Group,
  PerspectiveCamera,
  SkinnedMesh,
  Texture,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, it } from 'vitest'
import { GALLEY_RADIO } from './galleyLayout'
import { RADIO_BUTTONS } from '../radioControls'
import {
  PHYSICAL_CONTACT_DELAY,
  RADIO_ACTUATION_TIME,
  RADIO_RELEASE_TIME,
  RADIO_BUTTON_DEPTH,
} from './physicalPress'
import { createRadioReach, positionRadioSleeveEnd } from './handSleeve'
import {
  createHandInteraction,
  HAND_INTERACTION_ASSET,
} from './handInteractionModel'

it('keeps the sleeve end behind the camera while preserving the wrist and contact chain', () => {
  const root = new Group()
  root.position.set(2.7, 1.3, -4)
  root.rotation.set(0.12, Math.PI / 2, -0.08)
  const forearm = new Bone()
  forearm.position.set(0.026, 0.02, 0.37)
  root.add(forearm)
  const end = new Bone()
  const wrist = new Bone()
  wrist.position.set(0, 0.22, 0)
  const contact = new Group()
  contact.position.set(-0.03, 0.16, 0)
  wrist.add(contact)
  forearm.add(end, wrist)
  const scratch = new Vector3()
  const endpoint = new Vector3()
  root.updateMatrixWorld(true)
  const contactBefore = contact.getWorldPosition(new Vector3())
  const wristBefore = wrist.matrixWorld.clone()
  for (const [x, y, z, yaw, pitch, fov, aspect] of [
    [2, 1.7, -3, 0, 0, 60, 16 / 9],
    [-4, 1.7, 8, Math.PI / 2, -0.4, 75, 9 / 16],
    [1, 1.2, 5, -Math.PI / 3, 0.3, 90, 21 / 9],
  ]) {
    const camera = new PerspectiveCamera(fov, aspect, 0.1, 100)
    camera.position.set(x, y, z)
    camera.rotation.set(pitch, yaw, 0)
    positionRadioSleeveEnd(end, camera, scratch)
    end.getWorldPosition(endpoint)
    camera.worldToLocal(endpoint)
    expect(endpoint.x).toBeCloseTo(0.18, 8)
    expect(endpoint.y).toBeCloseTo(-0.5, 8)
    // The camera looks toward -Z. Positive Z is outside every tested frustum.
    expect(endpoint.z).toBeCloseTo(0.08, 8)
    expect(
      contact.getWorldPosition(scratch).distanceTo(contactBefore),
    ).toBeLessThan(1e-8)
    expect(wrist.matrixWorld.elements).toEqual(wristBefore.elements)
  }
})

async function loadRadio() {
  const bytes = readFileSync(
    new URL('../../../public' + HAND_INTERACTION_ASSET, import.meta.url),
  )
  const loader = new GLTFLoader().register(() => ({
    name: 'SleeveGeometryValidation',
    loadTexture: () => Promise.resolve(new Texture()),
  }))
  const source = await loader.parseAsync(new Uint8Array(bytes).buffer, '')
  return createHandInteraction(source.scene, source.animations, 'radio')
}

it('extends the actual sleeve cap out of view without moving the authored hand skin', async () => {
  const radio = await loadRadio()
  const end = radio.scene.getObjectByName('RADIO_SLEEVE_END')
  expect(end).toBeInstanceOf(Bone)
  const bone = end as Bone
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100)
  camera.position.set(0.3, 0.55, 1.2)
  camera.rotation.set(-0.1, 0.2, 0)
  const scratch = new Vector3()
  const point = new Vector3()
  const skins: SkinnedMesh[] = []
  const samples: {
    mesh: SkinnedMesh
    vertex: number
    cap: boolean
    before: Vector3
  }[] = []
  radio.scene.traverse((object) => {
    if (!(object instanceof SkinnedMesh)) return
    skins.push(object)
    const indices = object.geometry.getAttribute('skinIndex')
    const weights = object.geometry.getAttribute('skinWeight')
    for (let vertex = 0; vertex < indices.count; vertex++) {
      let endWeight = 0
      let handWeight = 0
      for (let component = 0; component < 4; component++) {
        const joint =
          object.skeleton.bones[indices.getComponent(vertex, component)]
        const weight = weights.getComponent(vertex, component)
        if (joint === bone) endWeight += weight
        else if (!joint.name.startsWith('forearm')) handWeight += weight
      }
      if (endWeight >= 0.999 || handWeight > 0)
        samples.push({
          mesh: object,
          vertex,
          cap: endWeight >= 0.999,
          before: new Vector3(),
        })
    }
  })
  expect(samples.filter((sample) => sample.cap).length).toBeGreaterThan(8)
  expect(samples.filter((sample) => !sample.cap).length).toBeGreaterThan(100)
  try {
    for (const time of [0.5, 0.58, 0.72]) {
      radio.sample('radio_press', time)
      for (const skin of skins) skin.skeleton.update()
      for (const sample of samples) {
        sample.mesh.getVertexPosition(sample.vertex, sample.before)
        sample.mesh.localToWorld(sample.before)
      }
      const contactBefore = radio.anchors.contact!.getWorldPosition(
        new Vector3(),
      )
      positionRadioSleeveEnd(bone, camera, scratch)
      for (const skin of skins) skin.skeleton.update()
      for (const sample of samples) {
        sample.mesh.getVertexPosition(sample.vertex, point)
        sample.mesh.localToWorld(point)
        if (sample.cap) expect(camera.worldToLocal(point).z).toBeGreaterThan(0)
        else expect(point.distanceTo(sample.before)).toBeLessThan(1e-7)
      }
      expect(
        radio.anchors
          .contact!.getWorldPosition(point)
          .distanceTo(contactBefore),
      ).toBeLessThan(1e-8)
    }
  } finally {
    radio.dispose()
  }
})

function checkKeyClearance(
  scene: Group,
  stand: Group,
  pressedX: number,
  pressedY: number,
) {
  const others = RADIO_BUTTONS.filter(
    ({ position: [x, y] }) => x !== pressedX || y !== pressedY,
  ).map(({ position }) =>
    new Box3().setFromCenterAndSize(
      new Vector3(...position),
      new Vector3(0.075, 0.058, RADIO_BUTTON_DEPTH),
    ),
  )
  const point = new Vector3()
  scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh)) return
    mesh.skeleton.update()
    const count = mesh.geometry.getAttribute('position').count
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, point)
      stand.worldToLocal(mesh.localToWorld(point))
      for (const bounds of others) {
        if (bounds.containsPoint(point))
          throw new Error(
            'Glove overlaps a neighbouring key at ' + point.toArray(),
          )
      }
    }
  })
}

it('steers the wrist from either side around the travelling key without drifting on repeated samples', async () => {
  const radio = await loadRadio()
  const aim = createRadioReach(radio)
  const end = radio.scene.getObjectByName('RADIO_SLEEVE_END')!
  const forearm = end.parent!
  const stand = new Group()
  stand.position.set(...GALLEY_RADIO.position)
  stand.rotation.y = GALLEY_RADIO.rotation
  stand.scale.setScalar(GALLEY_RADIO.scale)
  const press = new Group()
  press.scale.setScalar(1 / GALLEY_RADIO.scale)
  stand.add(press)
  press.add(radio.scene)
  const camera = new PerspectiveCamera(65, 16 / 9, 0.1, 100)
  const point = new Vector3()
  const key = new Vector3()
  const tip = new Vector3()
  const vertices: { mesh: SkinnedMesh; indices: number[] }[] = []
  radio.scene.traverse((mesh) => {
    if (!(mesh instanceof SkinnedMesh)) return
    const idx = mesh.geometry.getAttribute('skinIndex')
    const weights = mesh.geometry.getAttribute('skinWeight')
    const indices: number[] = []
    for (let i = 0; i < idx.count; i++) {
      if (
        mesh.skeleton.bones[idx.getX(i)].name.startsWith('index3') &&
        weights.getX(i) > 0.9
      )
        indices.push(i)
    }
    if (indices.length) vertices.push({ mesh, indices })
  })
  try {
    for (const {
      position: [x, y, z],
    } of RADIO_BUTTONS) {
      press.position.set(x, y, z + RADIO_BUTTON_DEPTH / 2)
      stand.updateMatrixWorld(true)
      const target = press.getWorldPosition(new Vector3())
      for (const t of [
        PHYSICAL_CONTACT_DELAY,
        0.54,
        RADIO_ACTUATION_TIME,
        0.7,
        RADIO_RELEASE_TIME,
      ]) {
        const angles: number[] = []
        for (const side of [-0.8, 0, 0.8, -0.8]) {
          camera.position.copy(target).add(new Vector3(-side, 0.53, -0.57))
          camera.lookAt(target)
          aim(camera, t)
          stand.updateMatrixWorld(true)
          radio.anchors.button!.getWorldPosition(key)
          radio.anchors.contact!.getWorldPosition(tip)
          expect(tip.distanceTo(key)).toBeLessThan(0.0005)
          expect(Math.abs(key.x - target.x)).toBeLessThan(1e-6)
          if (t === RADIO_ACTUATION_TIME) {
            expect(key.z - target.z).toBeCloseTo(0.018, 5)
            if (side !== 0) checkKeyClearance(radio.scene, stand, x, y)
          }
          let gap = Infinity
          for (const { mesh, indices } of vertices) {
            mesh.skeleton.update()
            for (const i of indices) {
              mesh.getVertexPosition(i, point)
              gap = Math.min(gap, mesh.localToWorld(point).distanceTo(key))
            }
          }
          expect(gap).toBeLessThan(0.0005)
          const hand = forearm.getWorldPosition(new Vector3()).sub(tip)
          const arm = end.getWorldPosition(new Vector3()).sub(tip).sub(hand)
          const yaw = Math.atan2(-hand.x, -hand.z)
          angles.push(yaw)
          const armYaw = Math.atan2(-arm.x, -arm.z)
          expect(Math.abs(yaw - armYaw)).toBeLessThan(Math.PI / 6)
          // The cuff must follow the sleeve, not just the axis of the palm.
          const cuff = point
            .set(0, 1, 0)
            .transformDirection(forearm.matrixWorld)
          expect(Math.abs(Math.atan2(-cuff.x, -cuff.z) - armYaw)).toBeLessThan(
            0.24,
          )
        }
        expect(angles[0]).toBeLessThan(angles[1] - 0.4)
        expect(angles[2]).toBeGreaterThan(angles[1] + 0.4)
        expect(angles[3]).toBeCloseTo(angles[0], 6)
      }
    }
  } finally {
    radio.dispose()
  }
})
