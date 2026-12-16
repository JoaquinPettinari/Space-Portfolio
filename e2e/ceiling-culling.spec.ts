import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

test('keeps the ceiling appearance from six interior viewpoints', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/e2e/fixtures/tactical-benchmark.html')
  await page.locator('p').evaluate((node) => {
    node.textContent = 'Techo original (izquierda) / candidato (derecha)'
  })
  const result = await page.evaluate(async () => {
    const path = '/e2e/fixtures/ceilingComparison.ts'
    const module = (await import(
      path
    )) as typeof import('./fixtures/ceilingComparison')
    return module.compareCeiling()
  })
  const out = 'docs/audits/ceiling-performance'
  await mkdir(out, { recursive: true })
  await writeFile(`${out}/visual-parity.json`, JSON.stringify(result, null, 2))
  await page.screenshot({ path: `${out}/comparison.png`, fullPage: true })
  for (const view of result) expect(view.changedPixelRatio).toBeLessThan(0.0001)
  expect(errors).toEqual([])
})
