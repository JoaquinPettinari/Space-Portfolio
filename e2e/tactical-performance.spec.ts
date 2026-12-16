import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { tacticalReference } from './helpers/tacticalReference'

test('compares tactical surface cost and visual parity from six views', async ({
  page,
}, info) => {
  test.setTimeout(180_000)
  await mkdir('test-results/tactical-benchmark', { recursive: true })
  await writeFile(
    'test-results/tactical-benchmark/before.glb',
    await tacticalReference(),
  )
  await page.goto('/e2e/fixtures/tactical-benchmark.html')
  const result = await page.evaluate(async () => {
    const path = '/e2e/fixtures/tacticalBenchmark.ts'
    const { benchmark } = (await import(
      path
    )) as typeof import('./fixtures/tacticalBenchmark')
    return benchmark(
      '/test-results/tactical-benchmark/before.glb',
      '/models/tactical-ship-display.glb',
    )
  })
  await writeFile(
    info.outputPath('measurement.json'),
    JSON.stringify(result, null, 2),
  )
  console.log('TACTICAL_RENDER_COMPARISON', JSON.stringify(result))
  await page.screenshot({
    path: info.outputPath('comparison.png'),
    fullPage: true,
  })
  for (const view of result.views) {
    expect(view.after.triangles).toBeLessThan(view.before.triangles * 0.9)
    expect(view.after.lines).toBe(view.before.lines)
    expect(view.after.calls).toBe(view.before.calls)
    expect(view.changedPixelRatio).toBeLessThan(0.01)
  }
})
