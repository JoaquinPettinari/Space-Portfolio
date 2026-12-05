import {
  AmbientLight,
  ACESFilmicToneMapping,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  RectAreaLight,
  ShaderChunk,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import {
  prepareCabinMaster,
  CABIN_MASTER_ASSET,
} from '../../src/game/world/cabinMaster'
import { createArrivalReflection } from '../../src/game/world/arrivalReflections'
import { reusePackedMaterialSamples } from '../../src/game/rendering/packedMaterialSamples'
import { specializeDiffuseAreaLight } from './diffuseAreaLight'
import { installStaticAreaDiffuse } from '../../src/game/rendering/staticAreaDiffuse'
import { measurePairedGpu } from './pairedGpuTiming'
import { optimizeZeroContributionLights } from '../../src/game/rendering/zeroContributionLights'

export async function compareCabinMaterialPixels(
  mode: 'packed' | 'diffuse-area' | 'vertex-area' = 'packed',
  timing = false,
) {
  RectAreaLightUniformsLib.init()
  const asset = await new GLTFLoader().loadAsync(CABIN_MASTER_ASSET)
  const model = prepareCabinMaster(asset.scene)
  const scene = new Scene()
  scene.add(
    model.root,
    new AmbientLight('#c7d5e0', 0.38),
    new HemisphereLight('#d4ddec', '#30271f', 0.7),
  )
  for (const [color, intensity, x, y, z] of [
    ['#ffe0ba', 1.6, 4, 8, -6],
    ['#9cc9e8', 0.65, -3, 4, 5],
  ] as const) {
    const light = new DirectionalLight(color, intensity)
    light.position.set(x, y, z)
    scene.add(light)
  }
  for (const [x, y, z, intensity, distance] of [
    [-2.7, 2.5, 16.65, 18, 5.2],
    [-3.7, 1.4, 14.4, 10, 4.2],
    [2.75, 2.4, 15.5, 12, 4.5],
    [0, 2.35, 20.1, 8, 2.5],
  ]) {
    const light = new PointLight('#ffce9e', intensity, distance, 2)
    light.position.set(x, y, z)
    scene.add(light)
  }
  const renderer = new WebGLRenderer({ antialias: false })
  if (mode === 'vertex-area') renderer.toneMapping = ACESFilmicToneMapping
  const width = mode === 'vertex-area' ? 960 : 512
  const height = mode === 'vertex-area' ? 540 : 288
  for (const [x, y, z, rotation, width, height, intensity] of [
    [3.4, 1.97, 1.52, -1.35, 2.6, 0.18, 6.5],
    [3.4, 2.61, 1.54, -Math.PI / 2, 2.3, 0.12, 2.5],
    [-3.98, 1.85, 1.4, -1.82, 0.88, 0.14, 6],
    [-3.98, 2.66, 1.4, -1.82, 0.88, 0.14, 6],
  ]) {
    const light = new RectAreaLight('#ffce9e', intensity, width, height)
    light.position.set(x, y, z)
    light.rotation.x = rotation
    scene.add(light)
  }
  renderer.setSize(width, height)
  const reflection = createArrivalReflection(renderer)
  model.setReflection(reflection.texture)
  const target = new WebGLRenderTarget(width, height)
  if (mode === 'vertex-area') target.texture.colorSpace = SRGBColorSpace
  // Three intentionally omits tone mapping on ordinary render targets. Use the
  // canvas framebuffer for this comparison to exercise the app's ACES + sRGB.
  renderer.setRenderTarget(mode === 'vertex-area' ? null : target)
  const camera = new PerspectiveCamera(65, width / height, 0.1, 100)
  const materials = new Set<MeshStandardMaterial>()
  scene.traverse((node) => {
    if (
      node instanceof Mesh &&
      node.material instanceof MeshStandardMaterial &&
      node.material.roughnessMap &&
      node.material.roughnessMap === node.material.metalnessMap
    )
      materials.add(node.material)
  })
  const restoreLights = timing
    ? optimizeZeroContributionLights(scene)
    : undefined
  const originals = [...materials].map((material) => ({
    material,
    compile: material.onBeforeCompile,
    key: material.customProgramCacheKey,
  }))
  const capture = () => {
    renderer.render(scene, camera)
    renderer.render(scene, camera)
    renderer.render(scene, camera)
    const pixels = new Uint8Array(width * height * 4)
    if (mode === 'vertex-area') {
      const gl = renderer.getContext()
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    } else renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels)
    return pixels
  }
  const results = []
  for (const power of timing ? [1] : [1, 0.12])
    for (const [x, y, z, tx, ty, tz] of [
      [0, 1.7, 17.065, 0, 1.7, 0],
      [0, 1.7, 17.065, -8, 1.7, 17.065],
      [0, 1.7, 17.065, 0, 3.2, 15],
      [2, 1.7, 15.2, 0, 0.2, 16],
      ...(mode === 'vertex-area'
        ? [
            [0, 1.7, 17.065, 8, 1.7, 17],
            [0, 1.7, 15.2, 0, 1.7, 21],
            [-2, 1.7, 18, -4, 2.4, 18],
            [1.5, 1.7, 18, 3.5, 0.4, 17],
          ]
        : []),
    ].slice(0, timing ? 2 : undefined)) {
      camera.position.set(x, y, z)
      camera.lookAt(tx, ty, tz)
      model.setPower(power)
      const before = capture()
      const vertex =
        mode === 'vertex-area'
          ? installStaticAreaDiffuse(scene, renderer)
          : undefined
      if (!vertex)
        for (const { material, compile, key } of originals) {
          material.onBeforeCompile = function (shader, gl) {
            compile.call(this, shader, gl)
            shader.fragmentShader =
              mode === 'diffuse-area'
                ? shader.fragmentShader.replace(
                    '#include <lights_physical_pars_fragment>',
                    specializeDiffuseAreaLight(
                      ShaderChunk.lights_physical_pars_fragment,
                    ),
                  )
                : reusePackedMaterialSamples(shader.fragmentShader, material)
          }
          material.customProgramCacheKey = () =>
            key.call(material) + '/' + mode + '-parity'
          material.needsUpdate = true
        }
      const after = capture()
      const gpu =
        timing && vertex
          ? await measurePairedGpu(renderer, scene, camera, vertex.setEnabled)
          : undefined
      const vertexStats = vertex ? { ...vertex.stats } : undefined
      vertex?.cleanup()
      let maxDelta = 0,
        aboveOne = 0,
        nonBlack = 0
      for (let i = 0; i < before.length; i++) {
        const delta = Math.abs(before[i] - after[i])
        maxDelta = Math.max(maxDelta, delta)
        if (delta > 1) aboveOne++
        if (i % 4 === 0 && before[i] + before[i + 1] + before[i + 2] > 0)
          nonBlack++
      }
      results.push({
        pose: [x, y, z, tx, ty, tz],
        power,
        maxDelta,
        aboveOne,
        nonBlack,
        vertexStats,
        gpu,
      })
      for (const { material, compile, key } of originals) {
        material.onBeforeCompile = compile
        material.customProgramCacheKey = key
        material.needsUpdate = true
      }
    }
  restoreLights?.()
  model.dispose()
  reflection.dispose()
  target.dispose()
  renderer.dispose()
  return { optimizedMaterials: materials.size, results }
}
