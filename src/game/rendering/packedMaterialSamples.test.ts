// @vitest-environment node
import { MeshStandardMaterial, ShaderLib, Texture } from 'three'
import { expect, it } from 'vitest'
import {
  packedSampleKey,
  reusePackedMaterialSamples,
} from './packedMaterialSamples'

it('reuses packed channels only for the exact same texture, preserving scalar factors', () => {
  const texture = new Texture()
  const material = new MeshStandardMaterial({
    roughnessMap: texture,
    metalnessMap: texture,
    aoMap: texture,
  })
  const result = reusePackedMaterialSamples(
    ShaderLib.standard.fragmentShader,
    material,
  )
  expect(result).toContain('vec4 texelMetalness = texelRoughness;')
  expect(result).toContain('metalnessFactor *= texelMetalness.b;')
  expect(result).toContain('( texelRoughness.r - 1.0 ) * aoMapIntensity + 1.0')
  expect(packedSampleKey(material)).toBe('true/true')
  const other = texture.clone()
  other.channel = 1
  material.metalnessMap = material.aoMap = other
  expect(packedSampleKey(material)).toBe('false/false')
  expect(
    reusePackedMaterialSamples(ShaderLib.standard.fragmentShader, material),
  ).toBe(ShaderLib.standard.fragmentShader)
  texture.dispose()
  other.dispose()
  material.dispose()
})

it('leaves shaders without the preceding roughness chunk untouched', () => {
  const texture = new Texture()
  const material = new MeshStandardMaterial({
    roughnessMap: texture,
    metalnessMap: texture,
  })
  const source = '#include <metalnessmap_fragment>'
  expect(reusePackedMaterialSamples(source, material)).toBe(source)
  texture.dispose()
  material.dispose()
})
