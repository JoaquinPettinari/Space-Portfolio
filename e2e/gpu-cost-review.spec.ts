import { mkdir, writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { Quaternion, Vector3 } from 'three'
import { enter, enterObservationRoom, lookAt, walkTo } from './helpers/game'
import { measureFrames } from './helpers/performance'
import { PLAYER_SPAWN_POSITION } from '../src/game/player/jump'

test.use({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  screenshot: 'off',
  video: 'off',
  trace: 'off',
})
test.setTimeout(420_000)

test('measures GPU draw costs at native arrival, bridge and passage poses', async ({
  page,
}) => {
  const phase = process.env.GPU_COST_PHASE ?? 'before'
  if (!['before', 'after', 'depth', 'fps-before', 'fps-after'].includes(phase))
    throw new Error('Invalid GPU_COST_PHASE')
  const timing = !phase.startsWith('fps-')
  const directory = process.env.GPU_COST_DIRECTORY ?? 'docs/audits/gpu-cost'
  await mkdir(directory, { recursive: true })
  const errors: string[] = []
  const warnings: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await page.goto(timing ? '/?gpuProfile' : '/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  const graphics = await page.evaluate(() => {
    const gl = document.querySelector('canvas')?.getContext('webgl2')
    if (!gl) throw new Error('Missing WebGL renderer during performance audit')
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      vendor: gl.getParameter(
        info?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR,
      ) as string,
      renderer: gl.getParameter(
        info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
      ) as string,
      attributes: gl.getContextAttributes(),
    }
  })
  await enter(page)
  const views: object[] = []
  const capture = async (
    name: string,
    target: { x: number; y: number; z: number },
  ) => {
    await lookAt(page, target)
    const started = await page.evaluate(() => performance.now())
    const trials = []
    for (let trial = 0; trial < 3; trial++) {
      // Native Pointer Lock can deliver a late initial delta after capture.
      // Reject measurements whose final pose differs from the requested view.
      await lookAt(page, target)
      const sample = await measureFrames(page)
      const p = sample.cameraPosition,
        q = sample.cameraRotation
      const expected = new Vector3(
        target.x - p.x,
        target.y - p.y,
        target.z - p.z,
      ).normalize()
      const actual = new Vector3(0, 0, -1).applyQuaternion(
        new Quaternion(q.x, q.y, q.z, q.w),
      )
      expect(
        actual.dot(expected),
        `${name}: measured camera must face target`,
      ).toBeGreaterThan(0.9999)
      trials.push(sample)
    }
    const gpu = await page.evaluate((since) => {
      const result = window.__GAME_DEBUG__!.gpu()
      return (
        result && {
          ...result,
          samples: result.samples.filter((sample) => sample.at >= since),
        }
      )
    }, started)
    if (timing) {
      expect(gpu?.supported, 'GPU timer queries must be available').toBe(true)
      expect(
        gpu?.samples.filter((sample) => sample.name === 'FRAME').length,
      ).toBeGreaterThan(10)
      const draws = gpu!.samples.filter((sample) => sample.name !== 'FRAME')
      expect(draws.length).toBeGreaterThan(0)
      expect(
        draws.every((sample) => typeof sample.visibleSamples === 'boolean'),
      ).toBe(true)
      expect(draws.some((sample) => sample.visibleSamples)).toBe(true)
      if (name === 'entry-spawn')
        expect(draws.some((sample) => sample.visibleSamples === false)).toBe(
          true,
        )
      if (phase === 'depth' && name === 'arrival-port')
        expect(
          gpu?.samples.some((sample) =>
            sample.name.endsWith(':opaque-depth-proxy'),
          ),
        ).toBe(true)
    } else expect(gpu).toBeNull()
    await page.screenshot({
      path: directory + '/' + phase + '-' + name + '.png',
    })
    let cpu: object | undefined
    if (process.env.GPU_COST_CPU === '1' && name === 'arrival-port') {
      const cdp = await page.context().newCDPSession(page)
      try {
        await cdp.send('Profiler.enable')
        await cdp.send('Profiler.start')
        await page.waitForTimeout(3000)
        const { profile } = await cdp.send('Profiler.stop')
        const totals = new Map<number, number>()
        profile.samples?.forEach((id, index) =>
          totals.set(
            id,
            (totals.get(id) ?? 0) + (profile.timeDeltas?.[index] ?? 0),
          ),
        )
        cpu = {
          durationMs: (profile.endTime - profile.startTime) / 1000,
          functions: profile.nodes
            .map((node) => ({
              name: node.callFrame.functionName,
              selfMs: (totals.get(node.id) ?? 0) / 1000,
            }))
            .sort((a, b) => b.selfMs - a.selfMs)
            .slice(0, 20),
        }
      } finally {
        await cdp.detach()
      }
    }
    views.push({ name, trials, gpu, cpu })
    await writeFile(
      directory + '/' + phase + '-partial.json',
      JSON.stringify({ phase, graphics, views, errors, warnings }, null, 2),
    )
    console.log(
      'GPU_VIEW',
      name,
      trials.map((trial) => trial.medianMs),
    )
  }
  if (process.env.GPU_COST_ENTRY_ONLY === '1') {
    if (process.env.GPU_COST_ENTRY_FRONT === '1')
      await capture('entry-front', { x: 0, y: 1.7, z: 0 })
    await capture('entry-spawn', { x: -8, y: 1.7, z: PLAYER_SPAWN_POSITION[2] })
    await writeFile(
      directory + '/' + phase + '.json',
      JSON.stringify({ phase, graphics, views, errors, warnings }, null, 2),
    )
    expect(errors).toEqual([])
    return
  }
  await walkTo(page, 0, 15.15)
  await capture('arrival-port', { x: -8, y: 1.7, z: 15.15 })
  await enterObservationRoom(page)
  await walkTo(page, -2.4, -0.05)
  await walkTo(page, -2.4, -4.35)
  await capture('bow-forward', { x: 0, y: 1.85, z: -12 })
  await walkTo(page, -2.4, -0.05)
  await walkTo(page, 0, 1.5)
  await walkTo(page, 0, 8.15)
  await capture('passage-port', { x: -5, y: 1.8, z: 8.15 })
  await writeFile(
    directory + '/' + phase + '.json',
    JSON.stringify({ phase, graphics, views, errors, warnings }, null, 2),
  )
  expect(errors).toEqual([])
})
