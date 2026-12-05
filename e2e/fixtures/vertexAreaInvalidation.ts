import {
  AmbientLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RectAreaLight,
  Scene,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import { installStaticAreaDiffuse } from '../../src/game/rendering/staticAreaDiffuse'

function createScene() {
  const scene = new Scene()
  const material = new MeshStandardMaterial({
    color: '#7894a7',
    metalness: 0.25,
    roughness: 0.65,
  })
  material.name = 'CABIN_PBR_STUDIO_Warm_graphite_enamel'
  // A small, flat surface with short edges isolates invalidation from the
  // separate interpolation-error question on the authored cabin geometry.
  const mesh = new Mesh(new PlaneGeometry(4, 3, 16, 12), material)
  mesh.name = 'CABIN_MASTER_cabin_test'
  scene.add(mesh, new AmbientLight('#adc4de', 0.15))
  const lights = [
    [-2, 2, 8],
    [2, 2, 9],
    [-2, -2, 10],
    [2, -2, 11],
  ].map(([x, y, z], index) => {
    const light = new RectAreaLight('#ffe0ba', 18, 2, 1.5)
    light.name = `vertex-area-fixture-${index}`
    light.position.set(x, y, z)
    scene.add(light)
    return light
  })
  return { scene, material, mesh, lights }
}

type FixtureScene = ReturnType<typeof createScene>

function comparePixels(before: Uint8Array, after: Uint8Array) {
  let maxDelta = 0,
    aboveOne = 0,
    squaredError = 0,
    nonBlackPixels = 0
  for (let i = 0; i < before.length; i++) {
    if (i % 4 === 3) continue
    const delta = Math.abs(before[i] - after[i])
    maxDelta = Math.max(maxDelta, delta)
    squaredError += delta * delta
    if (delta > 1) aboveOne++
    if (i % 4 === 0 && before[i] + before[i + 1] + before[i + 2] > 0)
      nonBlackPixels++
  }
  return {
    maxDelta,
    aboveOne,
    rms: Math.sqrt(squaredError / ((before.length / 4) * 3)),
    nonBlackPixels,
  }
}

/** Installs once, then changes real scene properties without rebaking. */
export function compareVertexAreaInvalidation() {
  RectAreaLightUniformsLib.init()
  const control = createScene()
  const candidate = createScene()
  const renderer = new WebGLRenderer({ antialias: false })
  renderer.setSize(256, 192)
  const target = new WebGLRenderTarget(256, 192)
  renderer.setRenderTarget(target)
  const camera = new PerspectiveCamera(55, 256 / 192, 0.1, 100)
  camera.position.set(0.1, 0.15, 5)
  camera.lookAt(0, 0, 0)
  const original = {
    geometry: candidate.mesh.geometry,
    material: candidate.mesh.material,
    compile: candidate.material.onBeforeCompile,
    render: candidate.material.onBeforeRender,
    key: candidate.material.customProgramCacheKey,
  }
  let installation: ReturnType<typeof installStaticAreaDiffuse> | undefined
  const capture = (scene: Scene) => {
    for (let i = 0; i < 3; i++) renderer.render(scene, camera)
    const pixels = new Uint8Array(256 * 192 * 4)
    renderer.readRenderTargetPixels(target, 0, 0, 256, 192, pixels)
    return pixels
  }
  try {
    // Warm the original shader; installing a prototype must not accidentally
    // compare the cached original against itself.
    capture(control.scene)
    capture(candidate.scene)
    installation = installStaticAreaDiffuse(candidate.scene, renderer)
    capture(candidate.scene)
    const installed = installation
    const cases: {
      name: string
      expected: 'baked' | 'fallback' | 'restored'
      validDraws: number
      fallbackDraws: number
      maxDelta: number
      aboveOne: number
      rms: number
      nonBlackPixels: number
    }[] = []
    const record = (
      name: string,
      expected: 'baked' | 'fallback' | 'restored',
    ) => {
      const valid = installed.stats.validDraws
      const fallback = installed.stats.fallbackDraws
      const before = capture(control.scene)
      const after = capture(candidate.scene)
      cases.push({
        name,
        expected,
        validDraws: installed.stats.validDraws - valid,
        fallbackDraws: installed.stats.fallbackDraws - fallback,
        ...comparePixels(before, after),
      })
    }
    record('unchanged', 'baked')
    for (const fixture of [control, candidate]) {
      fixture.lights.forEach((light, index) => {
        light.intensity *= index % 2 === 0 ? 0.2 : 1.4
        light.color.set(index % 2 === 0 ? '#99cfff' : '#ffc280')
      })
    }
    record('live-color-and-intensity', 'baked')

    const changes: {
      name: string
      apply: (fixture: FixtureScene) => () => void
    }[] = [
      {
        name: 'light-position',
        apply: ({ lights }) => {
          lights[0].position.x += 0.7
          return () => {
            lights[0].position.x -= 0.7
          }
        },
      },
      {
        name: 'light-rotation',
        apply: ({ lights }) => {
          lights[0].rotation.y = 0.25
          return () => {
            lights[0].rotation.y = 0
          }
        },
      },
      {
        name: 'light-size',
        apply: ({ lights }) => {
          lights[0].width = 2.8
          return () => {
            lights[0].width = 2
          }
        },
      },
      {
        name: 'light-visibility',
        apply: ({ lights }) => {
          lights[0].visible = false
          return () => {
            lights[0].visible = true
          }
        },
      },
      {
        name: 'light-layers',
        apply: ({ lights }) => {
          lights[0].layers.set(1)
          return () => {
            lights[0].layers.set(0)
          }
        },
      },
      {
        name: 'object-position',
        apply: ({ mesh }) => {
          mesh.position.x = 0.2
          return () => {
            mesh.position.x = 0
          }
        },
      },
      {
        name: 'object-rotation',
        apply: ({ mesh }) => {
          mesh.rotation.y = 0.2
          return () => {
            mesh.rotation.y = 0
          }
        },
      },
    ]
    for (const change of changes) {
      const undoControl = change.apply(control)
      const undoCandidate = change.apply(candidate)
      record(change.name, 'fallback')
      undoControl()
      undoCandidate()
      record(change.name + '-restored', 'baked')
    }
    installed.cleanup()
    record('cleanup', 'restored')
    const restored = {
      geometry: candidate.mesh.geometry === original.geometry,
      material: candidate.mesh.material === original.material,
      compile: candidate.material.onBeforeCompile === original.compile,
      render: candidate.material.onBeforeRender === original.render,
      key: candidate.material.customProgramCacheKey === original.key,
    }
    return { cases, restored, stats: { ...installed.stats } }
  } finally {
    installation?.cleanup()
    for (const fixture of [control, candidate]) {
      fixture.mesh.geometry.dispose()
      fixture.material.dispose()
    }
    target.dispose()
    renderer.dispose()
  }
}
