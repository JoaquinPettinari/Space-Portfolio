// @vitest-environment node
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RectAreaLight,
  Scene,
  ShaderLib,
  type WebGLRenderer,
} from 'three'
import { expect, it, vi } from 'vitest'
import { installStaticAreaDiffuse } from './staticAreaDiffuse'

function fixture(lightCount: number) {
  const scene = new Scene()
  const geometry = new PlaneGeometry(2, 2)
  const material = new MeshStandardMaterial()
  material.name = 'CABIN_PBR_STUDIO_Warm_graphite_enamel'
  const mesh = new Mesh(geometry, material)
  mesh.name = 'CABIN_MASTER_cabin_test'
  scene.add(mesh)
  for (let i = 0; i < lightCount; i++) {
    const light = new RectAreaLight('#ffe0ba', 6, 2, 0.5)
    light.position.set(i - 2, 3, 5)
    scene.add(light)
  }
  // Only the capability lookup is exercised here. Compilation/rendering and
  // GPU parity belong to the real WebGL audit fixtures, not this stub.
  const getContext = vi.fn(() => ({
    MAX_VARYING_VECTORS: 0x8dfc,
    getParameter: vi.fn(() => 16),
  }))
  const renderer = { getContext } as unknown as WebGLRenderer
  return { scene, geometry, material, mesh, renderer, getContext }
}

it.each([0, 3, 5])(
  'leaves the scene untouched with %i rectangular lights',
  (count) => {
    const { scene, geometry, material, mesh, renderer } = fixture(count)
    const compile = material.onBeforeCompile
    const render = material.onBeforeRender
    const key = material.customProgramCacheKey
    const defines = material.defines
    const installed = installStaticAreaDiffuse(scene, renderer)
    expect(installed.stats.meshes).toBe(0)
    expect(mesh.geometry).toBe(geometry)
    expect(material.onBeforeCompile).toBe(compile)
    expect(material.onBeforeRender).toBe(render)
    expect(material.customProgramCacheKey).toBe(key)
    expect(material.defines).toBe(defines)
    installed.cleanup()
    installed.cleanup()
    expect(mesh.geometry).toBe(geometry)
    geometry.dispose()
    material.dispose()
  },
)

it('owns only cloned buffers, preserves BVH and live material values, and restores hooks exactly once', () => {
  const { scene, geometry, material, mesh, renderer } = fixture(4)
  const boundsTree = { label: 'same-position-and-index-tree' }
  Object.defineProperty(geometry, 'boundsTree', {
    value: boundsTree,
    writable: true,
    configurable: true,
  })
  const compile = vi.fn<typeof material.onBeforeCompile>()
  const render = vi.fn<typeof material.onBeforeRender>()
  const key = () => 'original-shader'
  const defines = { STANDARD: '', EXISTING_FEATURE: 7 }
  material.onBeforeCompile = compile
  material.onBeforeRender = render
  material.customProgramCacheKey = key
  material.defines = defines
  const originalDispose = vi.spyOn(geometry, 'dispose')
  const materialDispose = vi.spyOn(material, 'dispose')
  const installed = installStaticAreaDiffuse(scene, renderer)
  const owned = mesh.geometry
  const ownedDispose = vi.spyOn(owned, 'dispose')
  expect(owned).not.toBe(geometry)
  expect(mesh.material).toBe(material)
  expect(Reflect.get(owned, 'boundsTree')).toBe(boundsTree)
  expect(owned.getAttribute('position').array).not.toBe(
    geometry.getAttribute('position').array,
  )
  expect(owned.getAttribute('position').array).toEqual(
    geometry.getAttribute('position').array,
  )
  expect(owned.index?.array).toEqual(geometry.index?.array)
  for (let i = 0; i < 4; i++) {
    expect(geometry.hasAttribute(`cdsAreaF${i}`)).toBe(false)
    expect(owned.getAttribute(`cdsAreaF${i}`).count).toBe(
      geometry.getAttribute('position').count,
    )
  }
  expect(installed.stats.fieldBytes).toBe(
    geometry.getAttribute('position').count * 4 * 3 * 4,
  )
  expect(installed.stats.ownedGeometryBytes).toBeGreaterThan(
    installed.stats.fieldBytes,
  )
  expect(material.defines).not.toBe(defines)
  expect(material.defines.EXISTING_FEATURE).toBe(7)
  const shader = {
    ...ShaderLib.standard,
    uniforms: { ...ShaderLib.standard.uniforms },
  } as Parameters<typeof material.onBeforeCompile>[0]
  material.onBeforeCompile(shader, renderer)
  expect(compile).toHaveBeenCalledOnce()
  material.onBeforeRender(
    renderer,
    scene,
    new PerspectiveCamera(),
    owned,
    mesh,
    new Group(),
  )
  expect(render).toHaveBeenCalledOnce()
  // Runtime power changes stay on the original material object, including cleanup.
  material.emissiveIntensity = 0.12
  material.envMapIntensity = 0.3
  installed.cleanup()
  installed.cleanup()
  expect(mesh.geometry).toBe(geometry)
  expect(mesh.material).toBe(material)
  expect(material.emissiveIntensity).toBe(0.12)
  expect(material.envMapIntensity).toBe(0.3)
  expect(material.defines).toBe(defines)
  expect(material.onBeforeCompile).toBe(compile)
  expect(material.onBeforeRender).toBe(render)
  expect(material.customProgramCacheKey).toBe(key)
  expect(Reflect.get(geometry, 'boundsTree')).toBe(boundsTree)
  expect(ownedDispose).toHaveBeenCalledOnce()
  expect(originalDispose).not.toHaveBeenCalled()
  expect(materialDispose).not.toHaveBeenCalled()
  geometry.dispose()
  material.dispose()
})
