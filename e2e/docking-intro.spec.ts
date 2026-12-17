import { expect, test } from '@playwright/test'
import { snapshot } from './helpers/game'

test.setTimeout(180_000)

test('development shows the approach and Escape can replay without resetting the mission', async ({
  page,
}) => {
  const errors: string[] = []
  const movies: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.url().endsWith('circular-arrival-intro.mp4'))
      movies.push(request.url())
  })
  await page.goto('/')
  const video = page.locator('video.docking-intro__video')
  await expect(video).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeGreaterThan(0.2)
  expect(movies.length).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Skip introduction' }).click()
  await expect(page.locator('.arrival-load:visible')).toContainText(
    'INITIALIZING SYSTEMS',
  )
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 90_000,
  })
  await expect(page.locator('video.docking-intro__video')).toHaveCount(0)
  await page.locator('canvas').click({ position: { x: 500, y: 500 } })
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true)
  await page.keyboard.press('Escape')
  const before = await snapshot(page)
  await page.getByRole('button', { name: 'Replay docking intro' }).click()
  await expect(page.locator('[data-intro-phase]')).toHaveAttribute(
    'data-intro-phase',
    'cinematic',
    { timeout: 30_000 },
  )
  await expect(page.getByLabel('Game controls')).not.toBeVisible()
  await expect(page.locator('[data-intro-phase]')).toHaveCount(0, {
    timeout: 60_000,
  })
  expect((await snapshot(page)).session.protocol.completed).toEqual(
    before.session.protocol.completed,
  )
  await expect(
    page.getByRole('button', { name: 'Resume mission' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Resume mission' }).click()
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true)
  expect(errors).toEqual([])
})

test('a failed replay offers recovery without resetting the interior', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 90_000,
  })
  await page.locator('canvas').click({ position: { x: 500, y: 500 } })
  await expect
    .poll(() => page.evaluate(() => !!document.pointerLockElement))
    .toBe(true)
  await page.keyboard.press('Escape')
  await page.route('**/video/circular-arrival-intro.mp4', (route) =>
    route.abort('failed'),
  )
  await page.getByRole('button', { name: 'Replay docking intro' }).click()
  await expect(
    page.getByText('The introduction could not be played.'),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Continue without introduction' })
    .click()
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 30_000,
  })
})
