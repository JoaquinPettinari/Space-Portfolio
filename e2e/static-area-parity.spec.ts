import { expect, test } from '@playwright/test'
import type { compareStaticAreaPixels } from './fixtures/staticAreaParity'

test('experimental area bake preserves moving-camera material appearance', async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/credits.html')
  const result = await page.evaluate(async () => {
    const path = '/e2e/fixtures/staticAreaParity.ts'
    const fixture = (await import(/* @vite-ignore */ path)) as {
      compareStaticAreaPixels: typeof compareStaticAreaPixels
    }
    return fixture.compareStaticAreaPixels()
  })
  await testInfo.attach('static-area-pixel-difference', {
    body: JSON.stringify(result, null, 2),
    contentType: 'application/json',
  })
  console.log('STATIC_AREA_PARITY', JSON.stringify(result))
  expect(errors).toEqual([])
  expect(result.storedDiffuseChange).toBeGreaterThan(1000)
  expect(result.dynamicSpecularChange).toBeGreaterThan(1000)
  for (const pose of result.comparisons) {
    expect(pose.litPixels).toBeGreaterThan(1000)
    expect(pose.maxDelta).toBeLessThanOrEqual(1)
  }
})
