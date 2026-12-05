import {
  Mesh,
  MeshStandardMaterial,
  ShaderChunk,
  Material,
  type Object3D,
} from 'three'
import {
  packedSampleKey,
  reusePackedMaterialSamples,
} from './packedMaterialSamples'

const directCall =
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'

/** A zero incident colour contributes nothing to Three's standard/physical BRDF.
 * Respect Three's existing cutoff/cone test instead of evaluating that BRDF anyway.
 */
export function zeroContributionLightChunk(
  source = ShaderChunk.lights_fragment_begin,
) {
  if (!source.includes(directCall))
    throw new Error('Three direct-light shader contract changed')
  return source.replaceAll(
    directCall,
    `if ( directLight.visible ) { ${directCall} }`,
  )
}

/** Three multiplies every direct standard/physical lobe by nonnegative N·L.
 * When both base and clearcoat face away, all direct contributions are zero.
 * Keep the clearcoat normal independent: its normal map may face the light.
 */
export function zeroFacingLightChunk(
  source = ShaderChunk.lights_physical_pars_fragment,
) {
  const irradiance = 'vec3 irradiance = dotNL * directLight.color;'
  if (source.split(irradiance).length !== 2)
    throw new Error('Three physical-light shader contract changed')
  const areaUv = 'vec2 uv = LTC_Uv( normal, viewDir, roughness );'
  if (source.split(areaUv).length !== 2)
    throw new Error('Three area-light shader contract changed')
  return source
    .replace(
      irradiance,
      `
    #ifdef USE_CLEARCOAT
      if ( dotNL <= 0.0 && dot( geometryClearcoatNormal, directLight.direction ) <= 0.0 ) return;
    #else
      if ( dotNL <= 0.0 ) return;
    #endif
    ${irradiance}`,
    )
    .replace(
      areaUv,
      `
    // Same one-sided plane test as LTC_Evaluate, before its texture reads.
    vec3 lightNormal = cross(rectCoords[1] - rectCoords[0], rectCoords[3] - rectCoords[0]);
    if (dot(lightNormal, position - rectCoords[0]) < 0.0) return;
    ${areaUv}`,
    )
}

/** Reversible compile hooks; shared GLTF textures, geometry and light values stay intact. */
export function optimizeZeroContributionLights(root: Object3D) {
  const originals = new Map<
    Material,
    {
      compile: Material['onBeforeCompile']
      key: Material['customProgramCacheKey']
    }
  >()
  const chunk = zeroContributionLightChunk()
  const physical = zeroFacingLightChunk()
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    for (const material of Array.isArray(object.material)
      ? object.material
      : [object.material]) {
      if (
        !(material instanceof MeshStandardMaterial) ||
        originals.has(material)
      )
        continue
      const compile = material.onBeforeCompile,
        key = material.customProgramCacheKey
      const standardUv = compile === Material.prototype.onBeforeCompile
      originals.set(material, { compile, key })
      material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <lights_fragment_begin>', chunk)
          .replace('#include <lights_physical_pars_fragment>', physical)
        if (standardUv)
          shader.fragmentShader = reusePackedMaterialSamples(
            shader.fragmentShader,
            material,
          )
      }
      material.customProgramCacheKey = function () {
        return (
          key.call(this) +
          '/' +
          compile.toString() +
          '/zero-contribution-lights-v3/packed-v1/' +
          (standardUv ? packedSampleKey(material) : 'custom')
        )
      }
      material.needsUpdate = true
    }
  })
  return () => {
    originals.forEach(({ compile, key }, material) => {
      material.onBeforeCompile = compile
      material.customProgramCacheKey = key
      material.needsUpdate = true
    })
    originals.clear()
  }
}
