import {
  BufferAttribute,
  Matrix4,
  Mesh,
  InstancedMesh,
  SkinnedMesh,
  MeshStandardMaterial,
  RectAreaLight,
  ShaderChunk,
  Vector3,
  type Scene,
  type WebGLRenderer,
  type InterleavedBufferAttribute,
} from 'three'

const attributeVersion = (
  attribute: BufferAttribute | InterleavedBufferAttribute,
) =>
  attribute instanceof BufferAttribute
    ? attribute.version
    : attribute.data.version

const surfaces = new Set([
  'CABIN_PBR_CABIN_REFERENCE_Padded_ceiling',
  'CABIN_PBR_MASTER_Graphite_alloy_deck',
  'CABIN_PBR_STUDIO_Warm_graphite_enamel',
  'CABIN_PBR_STUDIO_Powder_coated_structural_rails',
])
let installation = 0
const declaration = 'varying vec3 cdsVertexAreaF[4];\n'
const fragmentDeclaration =
  declaration +
  `
vec3 cdsSelectedAreaF;
vec3 cdsVertexAreaDiffuse(vec3 N, vec3 P, vec3 rectCoords[4]) {
  vec3 lightNormal = cross(rectCoords[1]-rectCoords[0], rectCoords[3]-rectCoords[0]);
  if (dot(lightNormal,P-rectCoords[0]) < 0.0) return vec3(0.0);
  float l = length(cdsSelectedAreaF);
  return vec3(max((l*l-dot(N,cdsSelectedAreaF))/(l+1.0),0.0));
}
`

/** Validated for these authored static batches. Normal maps, live light colors
 * and specular stay live. Unsupported layouts retain the original renderer.
 * See docs/audits/fps-vertex-ltc-dec04 for error and performance measurements. */
export function installStaticAreaDiffuse(
  scene: Scene,
  renderer: WebGLRenderer,
) {
  const instance = ++installation
  const started = performance.now()
  const stats = {
    meshes: 0,
    vertices: 0,
    fieldBytes: 0,
    ownedGeometryBytes: 0,
    validDraws: 0,
    fallbackDraws: 0,
    preparationMs: 0,
  }
  const inactive = {
    stats,
    setEnabled: () => {},
    cleanup: () => {},
  }
  let requested = true
  scene.updateMatrixWorld(true)
  const lights: RectAreaLight[] = []
  scene.traverseVisible((object) => {
    if (object instanceof RectAreaLight) lights.push(object)
  })
  if (lights.length !== 4) return inactive
  const gl = renderer.getContext()
  if (gl.getParameter(gl.MAX_VARYING_VECTORS) < 16) return inactive
  const candidates: Mesh[] = []
  scene.traverse((object) => {
    if (
      object instanceof Mesh &&
      !(object instanceof InstancedMesh) &&
      !(object instanceof SkinnedMesh) &&
      Object.keys(object.geometry.morphAttributes).length === 0 &&
      object.name.startsWith('CABIN_MASTER_cabin_') &&
      object.material instanceof MeshStandardMaterial &&
      object.material.displacementMap === null &&
      surfaces.has(object.material.name)
    )
      candidates.push(object)
  })
  const selected = new Set(candidates)
  const materials = new Set(
    candidates.map((mesh) => mesh.material as MeshStandardMaterial),
  )
  if (materials.size !== candidates.length) return inactive
  let shared = false
  scene.traverse((object) => {
    if (!(object instanceof Mesh) || selected.has(object)) return
    for (const material of Array.isArray(object.material)
      ? object.material
      : [object.material])
      if (materials.has(material as MeshStandardMaterial)) shared = true
  })
  if (shared) return inactive
  const lightState = lights.map((light) => {
    const rotation = new Matrix4().extractRotation(light.matrixWorld)
    const position = new Vector3().setFromMatrixPosition(light.matrixWorld)
    const width = new Vector3(light.width / 2, 0, 0).applyMatrix4(rotation)
    const height = new Vector3(0, light.height / 2, 0).applyMatrix4(rotation)
    return {
      light,
      matrix: light.matrixWorld.clone(),
      width: light.width,
      height: light.height,
      corners: [
        position.clone().add(width).sub(height),
        position.clone().sub(width).sub(height),
        position.clone().sub(width).add(height),
        position.clone().add(width).add(height),
      ],
    }
  })
  stats.meshes = candidates.length
  const cleanup: (() => void)[] = []
  const matrices = new Map(
    candidates.map((mesh) => [mesh, mesh.matrixWorld.clone()]),
  )
  const geometryValid = new Map<Mesh, () => boolean>()
  const directions = Array.from({ length: 4 }, () => new Vector3())
  const point = new Vector3(),
    sum = new Vector3(),
    cross = new Vector3()
  try {
    for (const mesh of candidates) {
      const original = mesh.geometry
      // Deep clone owns its buffers. Disposing it never deletes shared source attributes.
      const geometry = original.clone()
      // Positions and indices are unchanged; preserve accelerated raycasting.
      for (const key of [
        'boundsTree',
        'computeBoundsTree',
        'disposeBoundsTree',
      ])
        if (key in original)
          Object.defineProperty(geometry, key, {
            value: Reflect.get(original, key),
            writable: true,
            configurable: true,
          })
      cleanup.push(() => {
        if (mesh.geometry === geometry) mesh.geometry = original
        geometry.dispose()
      })
      const positions = geometry.getAttribute('position')
      stats.vertices += positions.count
      for (let lightIndex = 0; lightIndex < 4; lightIndex++) {
        const values = new Float32Array(positions.count * 3)
        const corners = lightState[lightIndex].corners
        for (let vertex = 0; vertex < positions.count; vertex++) {
          point
            .fromBufferAttribute(positions, vertex)
            .applyMatrix4(mesh.matrixWorld)
          directions.forEach((direction, i) =>
            direction.copy(corners[i]).sub(point).normalize(),
          )
          sum.set(0, 0, 0)
          for (let edge = 0; edge < 4; edge++) {
            const a = directions[edge],
              b = directions[(edge + 1) % 4]
            const x = a.dot(b),
              y = Math.abs(x)
            const v =
              (0.8543985 + (0.4965155 + 0.0145206 * y) * y) /
              (3.417594 + (4.1616724 + y) * y)
            const weight =
              x > 0 ? v : 0.5 / Math.sqrt(Math.max(1 - x * x, 1e-7)) - v
            sum.add(cross.crossVectors(a, b).multiplyScalar(weight))
          }
          sum.toArray(values, vertex * 3)
        }
        geometry.setAttribute(
          `cdsAreaF${lightIndex}`,
          new BufferAttribute(values, 3),
        )
        stats.fieldBytes += values.byteLength
      }
      const buffers = new Set(
        Object.values(geometry.attributes).map((attribute) => attribute.array),
      )
      if (geometry.index) buffers.add(geometry.index.array)
      for (const buffer of buffers)
        stats.ownedGeometryBytes += buffer.byteLength
      mesh.geometry = geometry
      const position = geometry.getAttribute('position'),
        index = geometry.index
      const positionVersion = attributeVersion(position),
        indexVersion = index?.version
      geometryValid.set(
        mesh,
        () =>
          mesh.geometry === geometry &&
          geometry.getAttribute('position') === position &&
          attributeVersion(position) === positionVersion &&
          geometry.index === index &&
          index?.version === indexVersion &&
          geometry.morphAttributes.position === undefined,
      )
    }
    for (const material of materials) {
      const compile = material.onBeforeCompile,
        key = material.customProgramCacheKey,
        render = material.onBeforeRender
      const valid = { value: false }
      const originalDefines = material.defines
      const defines = { ...originalDefines, CDS_VERTEX_AREA: 0 }
      material.defines = defines
      let lightUniform: { value: unknown } | undefined
      const viewLight = new Matrix4(),
        rotation = new Matrix4()
      const p = new Vector3(),
        w = new Vector3(),
        h = new Vector3()
      material.onBeforeCompile = function (shader, glRenderer) {
        compile.call(this, shader, glRenderer)
        lightUniform = shader.uniforms.rectAreaLights
        shader.vertexShader =
          declaration +
          [0, 1, 2, 3].map((i) => `attribute vec3 cdsAreaF${i};\n`).join('') +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n' +
              [0, 1, 2, 3]
                .map(
                  (i) =>
                    `cdsVertexAreaF[${i}] = mat3(viewMatrix)*cdsAreaF${i};`,
                )
                .join('\n'),
          )
        let fragment = shader.fragmentShader
          .replace(
            '#include <lights_physical_pars_fragment>',
            ShaderChunk.lights_physical_pars_fragment,
          )
          .replace(
            '#include <lights_fragment_begin>',
            ShaderChunk.lights_fragment_begin,
          )
        const diffuse =
          'reflectedLight.directDiffuse += lightColor * material.diffuseContribution * '
        const originalCall =
          'LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords )'
        const specializedCall =
          'LTC_EvaluateDiffuse( normal, position, rectCoords )'
        const call = fragment.includes(diffuse + originalCall)
          ? originalCall
          : specializedCall
        if (
          !fragment.includes(diffuse + call) ||
          !fragment.includes('rectAreaLight = rectAreaLights[ i ];')
        )
          throw new Error('Vertex area shader contract changed')
        fragment = fragment
          .replace(
            diffuse + call + ';',
            `\n#if CDS_VERTEX_AREA == 1\n${diffuse}cdsVertexAreaDiffuse(normal, position, rectCoords);\n#else\n${diffuse}${call};\n#endif\n`,
          )
          .replace(
            'rectAreaLight = rectAreaLights[ i ];',
            `rectAreaLight = rectAreaLights[ i ];
          #if UNROLLED_LOOP_INDEX < 4
            cdsSelectedAreaF = cdsVertexAreaF[ i ];
          #else
            cdsSelectedAreaF = vec3(0.0);
          #endif
          `,
          )
        shader.fragmentShader = fragmentDeclaration + fragment
      }
      material.customProgramCacheKey = function () {
        return key.call(this) + '/static-area-field-v1/' + instance
      }
      material.onBeforeRender = function (
        glRenderer,
        currentScene,
        camera,
        geometry,
        object,
        group,
      ) {
        render.call(
          this,
          glRenderer,
          currentScene,
          camera,
          geometry,
          object,
          group,
        )
        const expected = matrices.get(object as Mesh)
        const uniforms = lightUniform?.value
        valid.value =
          requested &&
          geometryValid.get(object as Mesh)?.() === true &&
          material.displacementMap === null &&
          !!expected &&
          expected.equals(object.matrixWorld) &&
          Array.isArray(uniforms) &&
          uniforms.length === 4
        if (valid.value && Array.isArray(uniforms)) {
          for (let i = 0; i < 4; i++) {
            const state = lightState[i],
              light = state.light
            let visible = true
            for (let parent = light.parent; parent; parent = parent.parent)
              visible = visible && parent.visible
            const actual: unknown = uniforms[i]
            if (
              !visible ||
              !light.visible ||
              !camera.layers.test(light.layers) ||
              !state.matrix.equals(light.matrixWorld) ||
              state.width !== light.width ||
              state.height !== light.height ||
              !actual ||
              typeof actual !== 'object' ||
              !('position' in actual) ||
              !(actual.position instanceof Vector3) ||
              !('halfWidth' in actual) ||
              !(actual.halfWidth instanceof Vector3) ||
              !('halfHeight' in actual) ||
              !(actual.halfHeight instanceof Vector3)
            ) {
              valid.value = false
              break
            }
            p.setFromMatrixPosition(light.matrixWorld).applyMatrix4(
              camera.matrixWorldInverse,
            )
            viewLight.multiplyMatrices(
              camera.matrixWorldInverse,
              light.matrixWorld,
            )
            rotation.extractRotation(viewLight)
            w.set(light.width / 2, 0, 0).applyMatrix4(rotation)
            h.set(0, light.height / 2, 0).applyMatrix4(rotation)
            if (
              p.distanceToSquared(actual.position) > 1e-10 ||
              w.distanceToSquared(actual.halfWidth) > 1e-10 ||
              h.distanceToSquared(actual.halfHeight) > 1e-10
            ) {
              valid.value = false
              break
            }
          }
        }
        const enabled = valid.value ? 1 : 0
        if (defines.CDS_VERTEX_AREA !== enabled) {
          defines.CDS_VERTEX_AREA = enabled
          material.needsUpdate = true
        }
        if (valid.value) stats.validDraws++
        else stats.fallbackDraws++
      }
      material.needsUpdate = true
      cleanup.push(() => {
        material.onBeforeCompile = compile
        material.defines = originalDefines
        material.customProgramCacheKey = key
        material.onBeforeRender = render
        material.needsUpdate = true
      })
    }
  } catch (error) {
    cleanup.reverse().forEach((dispose) => dispose())
    throw error
  }
  let disposed = false
  stats.preparationMs = performance.now() - started
  return {
    stats,
    setEnabled(enabled: boolean) {
      requested = enabled
    },
    cleanup() {
      if (disposed) return
      disposed = true
      cleanup.reverse().forEach((dispose) => dispose())
    },
  }
}
