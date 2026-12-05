import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import type { compareCabinMaterialPixels } from './fixtures/cabinMaterialParity'

test('compares diffuse shader GPU time in interleaved pairs on the same cabin', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/credits.html')
  const result = await page.evaluate(async () => {
    const path = '/e2e/fixtures/cabinMaterialParity.ts'
    const module = (await import(/* @vite-ignore */ path)) as {
      compareCabinMaterialPixels: typeof compareCabinMaterialPixels
    }
    return module.compareCabinMaterialPixels('vertex-area', true)
  })
  await mkdir('docs/audits/fps-vertex-ltc-dec04', { recursive: true })
  await writeFile(
    'docs/audits/fps-vertex-ltc-dec04/paired-gpu.json',
    JSON.stringify(result, null, 2),
  )
  expect(result.results).toHaveLength(2)
  for (const view of result.results) {
    expect(view.gpu?.samples).toHaveLength(24)
    expect(view.vertexStats?.validDraws).toBeGreaterThan(0)
    expect(view.maxDelta).toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})
