import { expect, test } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import type { compareVertexAreaInvalidation } from './fixtures/vertexAreaInvalidation'

test('vertex area field preserves live colors and falls back when geometry changes', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/credits.html')
  const result = await page.evaluate(async () => {
    const path = '/e2e/fixtures/vertexAreaInvalidation.ts'
    const fixture = (await import(/* @vite-ignore */ path)) as {
      compareVertexAreaInvalidation: typeof compareVertexAreaInvalidation
    }
    return fixture.compareVertexAreaInvalidation()
  })
  await mkdir('docs/audits/fps-vertex-ltc-dec04', { recursive: true })
  await writeFile(
    'docs/audits/fps-vertex-ltc-dec04/invalidation.json',
    JSON.stringify(result, null, 2),
  )
  expect(result.cases).toHaveLength(17)
  for (const sample of result.cases) {
    if (sample.expected === 'baked')
      expect(sample.validDraws, sample.name).toBeGreaterThan(0)
    if (sample.expected === 'fallback') {
      expect(sample.fallbackDraws, sample.name).toBeGreaterThan(0)
      expect(sample.validDraws, sample.name).toBe(0)
    }
    expect(sample.nonBlackPixels, sample.name).toBeGreaterThan(100)
    expect(sample.maxDelta, sample.name).toBeLessThanOrEqual(1)
    expect(sample.aboveOne, sample.name).toBe(0)
  }
  expect(Object.values(result.restored).every(Boolean)).toBe(true)
  expect(errors).toEqual([])
})
