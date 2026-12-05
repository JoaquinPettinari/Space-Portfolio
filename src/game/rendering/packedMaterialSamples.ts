import { ShaderChunk, type MeshStandardMaterial } from 'three'

/** Identity includes channel, transform, sampler and image: never merge two
 * different Texture objects just because they reference the same image. */
export function packedSampleKey(material: MeshStandardMaterial) {
  const roughness = material.roughnessMap
  return `${!!roughness && roughness === material.metalnessMap}/${!!roughness && roughness === material.aoMap}`
}

/** glTF packs roughness (G) and metalness (B) into one texture. Three's chunks
 * sample it twice through different sampler uniforms. Reuse the identical texel,
 * with the same derivatives/filtering, without changing any material factor. */
export function reusePackedMaterialSamples(
  source: string,
  material: MeshStandardMaterial,
) {
  const roughness = material.roughnessMap
  const roughnessAt = source.indexOf('#include <roughnessmap_fragment>')
  if (!roughness || roughnessAt < 0) return source
  if (
    roughness === material.metalnessMap &&
    source.indexOf('#include <metalnessmap_fragment>') > roughnessAt
  ) {
    source = source.replace(
      '#include <metalnessmap_fragment>',
      ShaderChunk.metalnessmap_fragment.replace(
        'texture2D( metalnessMap, vMetalnessMapUv )',
        'texelRoughness',
      ),
    )
  }
  if (
    roughness === material.aoMap &&
    source.indexOf('#include <aomap_fragment>') > roughnessAt
  ) {
    source = source.replace(
      '#include <aomap_fragment>',
      ShaderChunk.aomap_fragment.replace(
        'texture2D( aoMap, vAoMapUv ).r',
        'texelRoughness.r',
      ),
    )
  }
  return source
}
