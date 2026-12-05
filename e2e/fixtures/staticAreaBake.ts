import {
  BufferAttribute,
  Color,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  RectAreaLight,
  Scene,
  ShaderChunk,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from 'three'

// Experimental, development-only. Never bake moving leaves, glazing or characters.
const surfaces = new Set([
  'CABIN_PBR_STUDIO_Warm_graphite_enamel',
  'CABIN_PBR_STUDIO_Powder_coated_structural_rails',
  'CABIN_PBR_STUDIO_Carbon_rubber',
  'CABIN_PBR_MASTER_Graphite_alloy_deck',
])
const areaDiffuse =
  'reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );'
const atlasDeclaration = 'attribute vec2 cdsBakeUv; varying vec2 cdsAtlasUv;\n'

/** Independent triangle charts: never reuse potentially overlapping material UVs. */
function chartGeometry(mesh: Mesh) {
  const geometry = mesh.geometry.index
    ? mesh.geometry.toNonIndexed()
    : mesh.geometry.clone()
  const position = geometry.getAttribute('position')
  const uv = new Float32Array(position.count * 2)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  const charts: {
    vertex: number
    first: number
    projection: number
    width: number
    height: number
    x: number
    y: number
  }[] = []
  for (let vertex = 0; vertex < position.count; vertex += 3) {
    a.fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld)
    b.fromBufferAttribute(position, vertex + 1).applyMatrix4(mesh.matrixWorld)
    c.fromBufferAttribute(position, vertex + 2).applyMatrix4(mesh.matrixWorld)
    const vertices = [a.clone(), b.clone(), c.clone()]
    const edges = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)]
    const edge = Math.max(...edges)
    const first = edges.indexOf(edge)
    a.copy(vertices[first])
    b.copy(vertices[(first + 1) % 3])
    c.copy(vertices[(first + 2) % 3])
    b.sub(a)
    c.sub(a)
    const projection = edge > 0 ? c.dot(b) / (edge * edge) : 0
    const altitude = edge > 0 ? c.cross(b).length() / edge : 0
    charts.push({
      vertex,
      first,
      projection,
      width: Math.max(4, Math.min(256, Math.ceil((edge * 16) / 2) * 2 + 4)),
      height: Math.max(
        4,
        Math.min(256, Math.ceil((altitude * 16) / 2) * 2 + 4),
      ),
      x: 0,
      y: 0,
    })
  }
  charts.sort((a, b) => b.height - a.height)
  let resolution = 1024
  for (; resolution <= 4096; resolution *= 2) {
    let x = 0,
      y = 0,
      row = 0
    for (const chart of charts) {
      if (x + chart.width > resolution) {
        x = 0
        y += row
        row = 0
      }
      chart.x = x
      chart.y = y
      x += chart.width
      row = Math.max(row, chart.height)
    }
    if (y + row <= resolution) break
  }
  if (resolution > 4096) {
    geometry.dispose()
    throw new Error(`Atlas exceeds experiment budget: ${mesh.name}`)
  }
  for (const chart of charts) {
    const x = (chart.x + 1.5) / resolution,
      y = (chart.y + 1.5) / resolution
    const width = (chart.width - 3) / resolution,
      height = (chart.height - 3) / resolution
    uv.set([x, y], (chart.vertex + chart.first) * 2)
    uv.set([x + width, y], (chart.vertex + ((chart.first + 1) % 3)) * 2)
    uv.set(
      [x + width * chart.projection, y + height],
      (chart.vertex + ((chart.first + 2) % 3)) * 2,
    )
  }
  geometry.setAttribute('cdsBakeUv', new BufferAttribute(uv, 2))
  return { geometry, resolution }
}

/** Bake only rectangular diffuse irradiance; specular and point/spot lighting stay live. */
export function bakeStaticArea(
  renderer: WebGLRenderer,
  source: Scene,
  reviewCamera?: Camera,
) {
  source.updateMatrixWorld(true)
  const candidates: Mesh[] = []
  const scene = new Scene()
  source.traverseVisible((node) => {
    if (node instanceof RectAreaLight) {
      const light = node.clone()
      node.getWorldPosition(light.position)
      node.getWorldQuaternion(light.quaternion)
      scene.add(light)
    }
    if (
      node instanceof Mesh &&
      !node.name.includes('_SLIDE_') &&
      node.material instanceof MeshStandardMaterial &&
      surfaces.has(node.material.name) &&
      !node.material.transparent &&
      !node.material.alphaTest &&
      !node.material.displacementMap
    )
      candidates.push(node)
  })
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 1000)
  camera.position.z = 50
  camera.updateMatrixWorld()
  const previousTarget = renderer.getRenderTarget()
  const previousTone = renderer.toneMapping
  const previousClear = renderer.getClearColor(new Color()),
    previousAlpha = renderer.getClearAlpha()
  const viewport = renderer.getViewport(new Vector4()),
    scissor = renderer.getScissor(new Vector4())
  const scissorTest = renderer.getScissorTest()
  const review = reviewCamera ? new WebGLRenderTarget(1280, 720) : undefined
  const inspectionCamera = reviewCamera?.clone()
  if (inspectionCamera) {
    inspectionCamera.position.set(0, 1.7, 17.065)
    inspectionCamera.lookAt(-8, 1.7, 17.065)
    inspectionCamera.updateMatrixWorld()
  }
  const capture = () => {
    if (!review || !inspectionCamera) return undefined
    renderer.setRenderTarget(review)
    renderer.clear()
    renderer.render(source, inspectionCamera)
    const pixels = new Uint8Array(1280 * 720 * 4)
    renderer.readRenderTargetPixels(review, 0, 0, 1280, 720, pixels)
    return pixels
  }
  const before = capture()
  const cleanup: (() => void)[] = []
  const report: { name: string; resolution: number; triangles: number }[] = []
  const dilationMaterial = new ShaderMaterial({
    uniforms: { map: { value: null }, pixel: { value: 0 } },
    vertexShader:
      'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D map; uniform float pixel; varying vec2 vUv;
      void main(){ vec4 c=texture2D(map,vUv); if(c.a>.5){gl_FragColor=c;return;}
        vec4 s=texture2D(map,vUv+vec2(pixel,0.))+texture2D(map,vUv-vec2(pixel,0.))
          +texture2D(map,vUv+vec2(0.,pixel))+texture2D(map,vUv-vec2(0.,pixel))
          +texture2D(map,vUv+vec2(pixel,pixel))+texture2D(map,vUv-vec2(pixel,pixel))
          +texture2D(map,vUv+vec2(-pixel,pixel))+texture2D(map,vUv+vec2(pixel,-pixel));
        gl_FragColor=s.a>0.?vec4(s.rgb/s.a,1.):vec4(0.); }`,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), dilationMaterial)
  const dilationScene = new Scene()
  dilationScene.add(quad)
  try {
    renderer.toneMapping = NoToneMapping
    renderer.setScissorTest(false)
    renderer.setClearColor(0, 0)
    for (const mesh of candidates) {
      const originalMaterial = mesh.material as MeshStandardMaterial
      const originalGeometry = mesh.geometry
      const { geometry, resolution } = chartGeometry(mesh)
      const options = {
        type: HalfFloatType,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
      }
      let target = new WebGLRenderTarget(resolution, resolution, options)
      let scratch = new WebGLRenderTarget(resolution, resolution, options)
      const bake = originalMaterial.clone()
      bake.side = DoubleSide
      bake.envMap = null
      bake.onBeforeCompile = (shader) => {
        shader.vertexShader =
          atlasDeclaration +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n gl_Position=vec4(cdsBakeUv*2.-1.,0.,1.); cdsAtlasUv=cdsBakeUv;',
          )
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <lights_physical_pars_fragment>',
            ShaderChunk.lights_physical_pars_fragment.replace(
              areaDiffuse,
              areaDiffuse.replace(
                'lightColor * material.diffuseContribution',
                'lightColor',
              ),
            ),
          )
          .replace(
            '#include <opaque_fragment>',
            'outgoingLight=reflectedLight.directDiffuse;\n#include <opaque_fragment>',
          )
      }
      const bakedMesh = new Mesh(geometry, bake)
      bakedMesh.matrixAutoUpdate = false
      bakedMesh.matrix.copy(mesh.matrixWorld)
      bakedMesh.frustumCulled = false
      scene.add(bakedMesh)
      try {
        renderer.setRenderTarget(target)
        renderer.clear()
        renderer.render(scene, camera)
        for (let pass = 0; pass < 1; pass++) {
          dilationMaterial.uniforms.map.value = target.texture
          dilationMaterial.uniforms.pixel.value = 1 / resolution
          renderer.setRenderTarget(scratch)
          renderer.clear()
          renderer.render(dilationScene, camera)
          ;[target, scratch] = [scratch, target]
        }
      } catch (error) {
        geometry.dispose()
        target.dispose()
        throw error
      } finally {
        scene.remove(bakedMesh)
        bake.dispose()
        scratch.dispose()
      }
      const material = originalMaterial.clone()
      const originalCompile = originalMaterial.onBeforeCompile
      material.onBeforeCompile = function (shader, gl) {
        originalCompile.call(this, shader, gl)
        shader.uniforms.cdsStaticDiffuse = { value: target.texture }
        shader.vertexShader =
          atlasDeclaration +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n cdsAtlasUv=cdsBakeUv;',
          )
        shader.fragmentShader =
          'uniform sampler2D cdsStaticDiffuse; varying vec2 cdsAtlasUv;\n' +
          shader.fragmentShader
            .replace(areaDiffuse, '')
            .replace(
              '#include <lights_fragment_end>',
              '#include <lights_fragment_end>\nreflectedLight.directDiffuse += texture2D(cdsStaticDiffuse,cdsAtlasUv).rgb * material.diffuseContribution;',
            )
      }
      material.customProgramCacheKey = () =>
        originalMaterial.customProgramCacheKey() + '/static-area-experiment'
      mesh.geometry = geometry
      mesh.material = material
      cleanup.push(() => {
        mesh.geometry = originalGeometry
        mesh.material = originalMaterial
        geometry.dispose()
        material.dispose()
        target.dispose()
      })
      report.push({
        name: mesh.name,
        resolution,
        triangles: geometry.getAttribute('position').count / 3,
      })
    }
  } catch (error) {
    cleanup.reverse().forEach((dispose) => dispose())
    throw error
  } finally {
    renderer.setRenderTarget(previousTarget)
    renderer.toneMapping = previousTone
    renderer.setClearColor(previousClear, previousAlpha)
    renderer.setViewport(viewport)
    renderer.setScissor(scissor)
    renderer.setScissorTest(scissorTest)
    const after = capture()
    if (before && after) {
      let maxDelta = 0,
        squaredError = 0,
        aboveOne = 0,
        aboveEight = 0,
        nonBlackPixels = 0
      for (let i = 0; i < before.length; i++) {
        if (i % 4 === 3) continue
        if (i % 4 === 0 && before[i] + before[i + 1] + before[i + 2] > 0)
          nonBlackPixels++
        const delta = Math.abs(before[i] - after[i])
        maxDelta = Math.max(maxDelta, delta)
        squaredError += delta * delta
        if (delta > 1) aboveOne++
        if (delta > 8) aboveEight++
      }
      console.info(
        'STATIC_AREA_SCENE_PARITY',
        JSON.stringify({
          maxDelta,
          rms: Math.sqrt(squaredError / (1280 * 720 * 3)),
          aboveOne,
          aboveEight,
          nonBlackPixels,
        }),
      )
    }
    renderer.setRenderTarget(previousTarget)
    renderer.setViewport(viewport)
    review?.dispose()
    quad.geometry.dispose()
    dilationMaterial.dispose()
  }
  console.info('STATIC_AREA_BAKE', JSON.stringify(report))
  return () => cleanup.reverse().forEach((dispose) => dispose())
}
