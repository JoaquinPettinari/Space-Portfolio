// @vitest-environment node
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

interface CeilingDocument {
  materials: { doubleSided?: boolean; [key: string]: unknown }[]
  [key: string]: unknown
}

function readGlb(name: string) {
  const bytes = readFileSync(
    new URL(
      `../../../docs/assets/ceiling-performance/${name}.glb`,
      import.meta.url,
    ),
  )
  const length = bytes.readUInt32LE(12)
  expect(bytes.readUInt32LE(0)).toBe(0x46546c67)
  expect(bytes.readUInt32LE(8)).toBe(bytes.length)
  return {
    document: JSON.parse(
      bytes.subarray(20, 20 + length).toString(),
    ) as CeilingDocument,
    binary: bytes.subarray(20 + length),
  }
}

it('preserves every vertex, texture and material property except audited sidedness', () => {
  const before = readGlb('ceiling-before')
  const after = readGlb('ceiling-candidate')
  expect(after.binary.equals(before.binary)).toBe(true)
  const changed = after.document.materials.flatMap((material, index) =>
    material.doubleSided !== before.document.materials[index].doubleSided
      ? [index]
      : [],
  )
  expect(changed).toEqual([0, 1, 2, 3, 4, 10])
  for (const index of changed) {
    expect(after.document.materials[index].doubleSided).toBe(false)
    after.document.materials[index].doubleSided =
      before.document.materials[index].doubleSided
  }
  expect(after.document).toEqual(before.document)
})
