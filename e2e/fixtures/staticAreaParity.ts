import {
  AmbientLight,
  DataTexture,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  RectAreaLight,
  RGBAFormat,
  Scene,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { bakeStaticArea } from './staticAreaBake'
import { optimizeZeroContributionLights } from '../../src/game/rendering/zeroContributionLights'

export function compareStaticAreaPixels() {
  RectAreaLightUniformsLib.init()
  const renderer = new WebGLRenderer({ antialias: false })
  renderer.setSize(256, 192)
  const target = new WebGLRenderTarget(256, 192)
  const camera = new PerspectiveCamera(45, 256 / 192, 0.1, 30)
  const scene = new Scene()
  const geometry = new PlaneGeometry(4, 4, 8, 8)
  const normal = new DataTexture(
    new Uint8Array([
      120, 132, 254, 255, 138, 124, 254, 255, 132, 136, 254, 255, 124, 120, 254,
      255,
    ]),
    2,
    2,
    RGBAFormat,
  )
  normal.needsUpdate = true
  const material = new MeshStandardMaterial({
    color: '#8d826f',
    roughness: 0.28,
    metalness: 0.5,
    normalMap: normal,
  })
  material.name = 'CABIN_PBR_STUDIO_Warm_graphite_enamel'
  const mesh = new Mesh(geometry, material)
  scene.add(mesh, new AmbientLight(0xffffff, 0.2))
  const area = new RectAreaLight('#ffbd59', 5, 2, 0.8)
  area.position.set(0.5, 1, 2)
  area.lookAt(0, 0, 0)
  scene.add(area)
  const point = new PointLight('#9bc9e5', 8, 8)
  point.position.set(-2, 0, 2)
  scene.add(point)
  const restore = optimizeZeroContributionLights(scene)
  let cleanup: (() => void) | undefined
  const capture = () => {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    const pixels = new Uint8Array(256 * 192 * 4)
    renderer.readRenderTargetPixels(target, 0, 0, 256, 192, pixels)
    return pixels
  }
  const poses = [
    [0, 0, 6],
    [3, 1, 5],
    [-2, -1, 5],
  ]
  try {
    const before = poses.map(([x, y, z]) => {
      camera.position.set(x, y, z)
      camera.lookAt(0, 0, 0)
      return capture()
    })
    renderer.setRenderTarget(null)
    cleanup = bakeStaticArea(renderer, scene)
    const comparisons = poses.map(([x, y, z], pose) => {
      camera.position.set(x, y, z)
      camera.lookAt(0, 0, 0)
      const after = capture()
      let maxDelta = 0,
        squaredError = 0,
        channelsAboveOne = 0,
        litPixels = 0
      for (let i = 0; i < after.length; i++) {
        const delta = Math.abs(after[i] - before[pose][i])
        maxDelta = Math.max(maxDelta, delta)
        squaredError += delta * delta
        if (delta > 1) channelsAboveOne++
        if (
          i % 4 === 0 &&
          before[pose][i] + before[pose][i + 1] + before[pose][i + 2] > 0
        )
          litPixels++
      }
      return {
        pose,
        maxDelta,
        rms: Math.sqrt(squaredError / after.length),
        channelsAboveOne,
        litPixels,
      }
    })
    const bakedMaterial = mesh.material
    const bakedGeometry = mesh.geometry
    const distance = (a: Uint8Array, b: Uint8Array) =>
      a.reduce(
        (sum, value, i) => sum + (i % 4 === 3 ? 0 : Math.abs(value - b[i])),
        0,
      )
    // With the source light off, baked diffuse must still exist: this rejects a no-op bake.
    area.intensity = 0
    const storedDiffuse = capture()
    mesh.material = material
    mesh.geometry = geometry
    const unlitDiffuse = capture()
    mesh.material = bakedMaterial
    mesh.geometry = bakedGeometry
    // A fully metallic surface has no diffuse lobe; changing the light tests live specular alone.
    bakedMaterial.metalness = 1
    const specularOff = capture()
    area.intensity = 5
    const specularOn = capture()
    return {
      comparisons,
      storedDiffuseChange: distance(storedDiffuse, unlitDiffuse),
      dynamicSpecularChange: distance(specularOff, specularOn),
    }
  } finally {
    cleanup?.()
    restore()
    renderer.setRenderTarget(null)
    geometry.dispose()
    material.dispose()
    normal.dispose()
    target.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
