import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import { Quaternion, Vector3 } from 'three'
import { enterObservationRoom, lookAt, walkTo } from './helpers/game'
import { measureFrames } from './helpers/performance'
import { tacticalReference } from './helpers/tacticalReference'

test.use({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  trace: 'off',
})
test('measures the whole bridge while aiming at the tactical table', async ({
  page,
}) => {
  test.setTimeout(420_000)
  const variant = process.env.TABLE_PERF_VARIANT ?? 'optimized'
  const profiling = process.env.TABLE_GPU_PROFILE === '1'
  const label = variant + (profiling ? '-gpu' : '')
  const ceiling = process.env.TABLE_CEILING_VARIANT
  if (ceiling && !['before', 'candidate'].includes(ceiling))
    throw new Error('Invalid TABLE_CEILING_VARIANT')
  if (ceiling) {
    const body = await readFile(
      `docs/assets/ceiling-performance/ceiling-${ceiling}.glb`,
    )
    await page.route('**/models/cruz-del-sur-sculpted-ceiling.glb', (route) =>
      route.fulfill({ contentType: 'model/gltf-binary', body }),
    )
  }
  if (!['original', 'optimized', 'final'].includes(variant))
    throw new Error('Invalid TABLE_PERF_VARIANT')
  if (variant === 'original') {
    const reference = gzipSync(await tacticalReference())
    await page.route('**/models/tactical-ship-display.glb.gz', (route) =>
      route.fulfill({
        contentType: 'application/octet-stream',
        body: reference,
      }),
    )
  }
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(profiling ? '/?gpuProfile' : '/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  await enterObservationRoom(page)
  await walkTo(page, -1.6, -2.65)
  const graphics = await page.evaluate(() => {
    const gl = document.querySelector('canvas')!.getContext('webgl2')!
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: gl.getParameter(
        ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
      ) as string,
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
    }
  })
  const out = ceiling
    ? `docs/audits/ceiling-performance/${ceiling}`
    : 'docs/audits/table-room'
  await mkdir(out, { recursive: true })
  const views = []
  for (const [name, target] of [
    ['table-hover', { x: 0, y: 1.08, z: -2.65 }],
    ['table-hologram', { x: 0, y: 1.62, z: -2.65 }],
  ] as const) {
    await lookAt(page, target)
    await expect(page.locator('.interaction-hint')).toContainText(
      'Tactical Table',
    )
    const started = await page.evaluate(() => performance.now())
    const trials = []
    for (let trial = 0; trial < 3; trial++) {
      const sample = await measureFrames(page)
      const p = sample.cameraPosition,
        q = sample.cameraRotation
      const direction = new Vector3(
        target.x - p.x,
        target.y - p.y,
        target.z - p.z,
      ).normalize()
      const actual = new Vector3(0, 0, -1).applyQuaternion(
        new Quaternion(q.x, q.y, q.z, q.w),
      )
      expect(actual.dot(direction)).toBeGreaterThan(0.9999)
      trials.push(sample)
    }
    const gpu = await page.evaluate((since) => {
      const gpu = window.__GAME_DEBUG__!.gpu()
      return (
        gpu && {
          ...gpu,
          samples: gpu.samples.filter((sample) => sample.at >= since),
        }
      )
    }, started)
    if (profiling) expect(gpu?.supported).toBe(true)
    else expect(gpu).toBeNull()
    const inventory = await page.evaluate(() =>
      window.__GAME_DEBUG__!.renderInventory(),
    )
    views.push({ name, trials, gpu, inventory })
    await page.screenshot({ path: `${out}/${label}-${name}.png` })
    console.log(
      'TABLE_ROOM',
      label,
      name,
      JSON.stringify(
        trials.map(({ medianMs, p95Ms, drawCalls, triangles }) => ({
          medianMs,
          p95Ms,
          drawCalls,
          triangles,
        })),
      ),
    )
  }
  await writeFile(
    `${out}/${label}.json`,
    JSON.stringify(
      { variant, profiling, graphics, reducedMotion: true, views, errors },
      null,
      2,
    ),
  )
  expect(errors).toEqual([])
})
