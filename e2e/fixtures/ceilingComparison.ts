import {
  ACESFilmicToneMapping,
  Color,
  DirectionalLight,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { prepareTransitionModel } from '../../src/game/world/transitionModel'
import { observeGpu } from '../../src/game/debug/gpuTiming'

/** Same camera and PBR materials; only the authored sidedness differs. */
export async function compareCeiling() {
  const renderer = new WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(640, 480)
  renderer.toneMapping = ACESFilmicToneMapping
  const gl = renderer.getContext()
  const camera = new PerspectiveCamera(75, 640 / 480, 0.05, 100)
  const loader = new GLTFLoader()
  const models = await Promise.all(
    ['before', 'candidate'].map(async (variant) => {
      const gltf = await loader.loadAsync(
        `/docs/assets/ceiling-performance/ceiling-${variant}.glb`,
      )
      const model = prepareTransitionModel(gltf.scene)
      const scene = new Scene()
      scene.background = new Color('#18202b')
      scene.add(model.root, new HemisphereLight('#fff0d8', '#aaaacc', 1.4))
      const light = new DirectionalLight('#ffcf91', 3)
      light.position.set(2, 0, 1)
      light.target.position.set(0, 3, -2)
      scene.add(light, light.target)
      return { model, scene }
    }),
  )
  const views = [
    [0, 1.7, 1.6, 0, 3.1, -2],
    [-2.5, 1.7, 0, 0, 3.1, -2],
    [2.5, 1.7, 0, 0, 3.1, -2],
    [0, 1.7, -4, 0, 3.1, 0.5],
    [-1.6, 1.7, -2.5, 0, 3.1, -3],
    [1.6, 1.7, -2.5, 0, 3.1, -1],
  ]
  const result = []
  try {
    for (const [index, view] of views.entries()) {
      camera.position.set(view[0], view[1], view[2])
      camera.lookAt(view[3], view[4], view[5])
      const frames = []
      const gpuMs = []
      for (const { scene } of models) {
        for (let warmup = 0; warmup < 20; warmup++)
          renderer.render(scene, camera)
        const gpu = observeGpu(renderer)
        for (let sample = 0; sample < 85; sample++) {
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          )
          renderer.render(scene, camera)
        }
        const times = gpu
          .snapshot()
          .samples.filter((sample) => sample.name === 'FRAME')
          .map((sample) => sample.ms)
          .sort((a, b) => a - b)
        gpuMs.push(times.length ? times[Math.floor(times.length / 2)] : null)
        gpu.dispose()
        renderer.render(scene, camera)
        const pixels = new Uint8Array(640 * 480 * 4)
        gl.readPixels(0, 0, 640, 480, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        frames.push(pixels)
        const image = document.createElement('img')
        image.src = renderer.domElement.toDataURL()
        image.width = 640
        document.getElementById('comparison')!.append(image)
      }
      let changed = 0,
        totalError = 0
      for (let i = 0; i < frames[0].length; i += 4) {
        let max = 0
        for (let c = 0; c < 3; c++) {
          const error = Math.abs(frames[0][i + c] - frames[1][i + c])
          totalError += error
          max = Math.max(max, error)
        }
        if (max > 8) changed++
      }
      result.push({
        view: index,
        gpuMs,
        changedPixelRatio: changed / (640 * 480),
        meanChannelError: totalError / (640 * 480 * 3),
      })
    }
    return result
  } finally {
    for (const { model } of models) model.dispose()
    renderer.dispose()
  }
}
