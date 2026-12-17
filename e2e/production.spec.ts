import { openPausePortfolio } from './helpers/portfolio'
import { expect, test } from '@playwright/test'
import type {} from '../src/game/debug/GameDiagnostics'
import { readSecurityHeaders } from '../server/securityHeaders'

// Production entry, real monitor/tablet transitions and CSP checks.
// Individual assertions retain their own bounded timeouts.
test.setTimeout(90_000)

test.use({ screenshot: 'off', video: 'off', trace: 'off' })

test('starts directly in the production station and keeps portfolio access secondary', async ({
  page,
}, info) => {
  const errors: string[] = []
  const violations: string[] = []
  await page.exposeFunction('reportCspViolation', (directive: string) => {
    violations.push(directive)
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const reportingWindow = window as unknown as {
        reportCspViolation: (directive: string) => Promise<void>
      }
      void reportingWindow.reportCspViolation(event.effectiveDirective)
    })
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const response = await page.goto('/')
  expect(response).not.toBeNull()
  for (const [name, value] of Object.entries(readSecurityHeaders())) {
    expect(await response!.headerValue(name)).toBe(value)
  }
  // The cinematic intentionally hides the interior until preparation completes.
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 60_000,
  })
  await expect(page.locator('canvas')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Enter station', exact: true }),
  ).toHaveCount(0)
  const quick = page.getByRole('button', {
    name: 'Quick Portfolio Access',
    exact: true,
  })
  await expect(quick).not.toBeVisible()
  await expect(page.getByText('Loading station…')).not.toBeVisible()
  expect(await page.evaluate(() => '__GAME_DEBUG__' in window)).toBe(false)
  await page.locator('canvas').click({ position: { x: 500, y: 500 } })
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true)
  await page.keyboard.press('Escape')
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(false)
  await expect(quick).toBeVisible()
  await quick.click()
  await expect(
    page.getByRole('heading', { name: 'Projects', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Download CV (PDF)', exact: true }),
  ).toBeVisible()
  await expect(page.locator('.physical-archive')).toBeVisible()
  await expect(page.locator('canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Exit computer' }).click()
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true)
  await expect(page.getByLabel('Game controls')).toBeVisible()
  // Production has no debug observer: allow the 650 ms return animation to finish.
  await page.waitForTimeout(750)
  await openPausePortfolio(page, 'Read without 3D')
  await expect(page.locator('canvas')).not.toBeVisible()
  await page
    .getByRole('button', { name: 'Back to station', exact: true })
    .click()
  await expect(page.locator('canvas')).toBeVisible()
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false)
  expect(await page.evaluate(() => '__GAME_DEBUG__' in window)).toBe(false)
  expect(errors).toEqual([])
  expect(violations).toEqual([])
  await info.attach('production-model-resources', {
    body: JSON.stringify(
      await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .filter((entry) => new URL(entry.name).pathname.endsWith('.glb'))
          .map((entry) => {
            const resource = entry as PerformanceResourceTiming
            return {
              path: new URL(resource.name).pathname,
              transferBytes: resource.transferSize,
              durationMs: resource.duration,
            }
          }),
      ),
    ),
    contentType: 'application/json',
  })

  // Playwright evaluate itself bypasses CSP; a DOM-inserted script does not.
  // Deliberately exercise enforcement only after checking normal app behavior.
  await page.evaluate(() => {
    const script = document.createElement('script')
    script.textContent =
      "document.documentElement.dataset.cspProbe = 'executed'"
    document.head.append(script)
    script.remove()
  })
  await expect.poll(() => violations).toContain('script-src-elem')
  expect(
    await page.evaluate(() => document.documentElement.dataset.cspProbe),
  ).toBeUndefined()
  expect(violations).toEqual(['script-src-elem'])
  expect(errors).toHaveLength(1)
  expect(errors[0]).toMatch(/Content Security Policy|script-src/)
})

test('starts a new docking approach on reload even after watching it through', async ({
  page,
}) => {
  test.setTimeout(180_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.locator('[data-intro-phase]')).toHaveAttribute(
    'data-intro-phase',
    'cinematic',
    { timeout: 30_000 },
  )
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 90_000,
  })
  await page.reload()
  await expect(page.locator('[data-intro-phase]')).toHaveAttribute(
    'data-intro-phase',
    'cinematic',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: 'Skip introduction' }).click()
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 90_000,
  })
  await expect(page.locator('video.docking-intro__video')).toHaveCount(0)
  expect(errors).toEqual([])
})
