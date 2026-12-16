import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Mesh,
  MeshBasicMaterial,
  LineSegments,
  LineBasicMaterial,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { readTacticalShipModel } from '../../src/game/world/tacticalShipModel'
import { observeGpu } from '../../src/game/debug/gpuTiming'

/** Isolated render-cost/visual comparison, not a measurement of whole-game FPS. */
export async function benchmark(beforeUrl: string, afterUrl: string) {
  const renderer = new WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(600, 450)
  renderer.setClearColor('#061018')
  const gl = renderer.getContext()
  const camera = new PerspectiveCamera(35, 600 / 450, 0.01, 100)
  const material = new MeshBasicMaterial({
    color: '#087480',
    transparent: true,
    opacity: 0.52,
    depthWrite: true,
    toneMapped: false,
  })
  const lineMaterial = new LineBasicMaterial({
    color: '#59edf5',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    toneMapped: false,
  })
  const loader = new GLTFLoader()
  const scenes = await Promise.all(
    [beforeUrl, afterUrl].map(async (url) => {
      const asset = await loader.loadAsync(url)
      const model = readTacticalShipModel(asset.scene)
      const scene = new Scene()
      scene.add(
        new Mesh(model.surface, material),
        new LineSegments(model.edges, lineMaterial),
      )
      return { scene, model }
    }),
  )
  const results = []
  try {
    for (let view = 0; view < 6; view++) {
      const angle = (view * Math.PI) / 3
      camera.position.set(
        Math.sin(angle) * 2.7,
        view % 2 ? -0.5 : 1.2,
        Math.cos(angle) * 2.7,
      )
      camera.lookAt(new Vector3(0, 0.17, 0))
      const captures = []
      for (const { scene } of scenes) {
        for (let i = 0; i < 8; i++) renderer.render(scene, camera)
        const gpu = observeGpu(renderer)
        const samples = []
        for (let i = 0; i < 65; i++) {
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => resolve()),
          )
          const start = performance.now()
          renderer.render(scene, camera)
          samples.push(performance.now() - start)
        }
        const timings = gpu.snapshot()
        gpu.dispose()
        const gpuFrames = timings.samples
          .filter((sample) => sample.name === 'FRAME')
          .map((sample) => sample.ms)
          .sort((a, b) => a - b)
        samples.sort((a, b) => a - b)
        const pixels = new Uint8Array(600 * 450 * 4)
        gl.readPixels(0, 0, 600, 450, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        if (view === 1) {
          const image = document.createElement('img')
          image.src = renderer.domElement.toDataURL()
          image.width = 600
          document.getElementById('comparison')!.append(image)
        }
        captures.push({
          pixels,
          submissionMedianMs: samples[32],
          gpuMedianMs: gpuFrames.length
            ? gpuFrames[Math.floor(gpuFrames.length / 2)]
            : null,
          gpuSamples: gpuFrames.length,
          gpuSupported: timings.supported,
          triangles: renderer.info.render.triangles,
          lines: renderer.info.render.lines,
          calls: renderer.info.render.calls,
        })
      }
      let changed = 0,
        absoluteError = 0
      for (let i = 0; i < captures[0].pixels.length; i += 4) {
        let max = 0
        for (let c = 0; c < 3; c++) {
          const delta = Math.abs(
            captures[0].pixels[i + c] - captures[1].pixels[i + c],
          )
          max = Math.max(max, delta)
          absoluteError += delta
        }
        if (max > 8) changed++
      }
      results.push({
        view,
        changedPixelRatio: changed / (600 * 450),
        meanChannelError: absoluteError / (600 * 450 * 3),
        before: { ...captures[0], pixels: undefined },
        after: { ...captures[1], pixels: undefined },
      })
    }
    return { renderer: gl.getParameter(gl.RENDERER) as string, views: results }
  } finally {
    for (const { model } of scenes) {
      model.surface.dispose()
      model.edges.dispose()
    }
    material.dispose()
    lineMaterial.dispose()
    renderer.dispose()
  }
}
