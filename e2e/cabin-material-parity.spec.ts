import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import type { compareCabinMaterialPixels } from './fixtures/cabinMaterialParity'

for (const mode of ['packed', 'diffuse-area', 'vertex-area'] as const)
  test(`${mode} preserves the actual cabin, reflection and power states`, async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('/credits.html')
    const result = await page.evaluate(async (mode) => {
      const path = '/e2e/fixtures/cabinMaterialParity.ts'
      const module = (await import(/* @vite-ignore */ path)) as {
        compareCabinMaterialPixels: typeof compareCabinMaterialPixels
      }
      return module.compareCabinMaterialPixels(mode)
    }, mode)
    const directory =
      mode === 'vertex-area'
        ? 'docs/audits/fps-vertex-ltc-dec04'
        : mode === 'packed'
          ? 'docs/audits/fps-gpu-dec04'
          : 'docs/audits/fps-ltc-dec04'
    await mkdir(directory, { recursive: true })
    await writeFile(
      directory + '/cabin-parity.json',
      JSON.stringify(result, null, 2),
    )
    expect(result.optimizedMaterials).toBeGreaterThan(10)
    expect(result.results).toHaveLength(mode === 'vertex-area' ? 16 : 8)
    for (const view of result.results) {
      if (mode === 'vertex-area')
        expect(view.vertexStats?.validDraws).toBeGreaterThan(0)
      expect(view.nonBlack).toBeGreaterThan(10000)
      expect(view.maxDelta).toBeLessThanOrEqual(1)
      expect(view.aboveOne).toBe(0)
    }
    expect(errors).toEqual([])
  })
