import { expect, test } from '@playwright/test'
import { enter } from './helpers/game'

test('shows live render metrics and stops reporting FPS while idle', async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  await enter(page)
  const overlay = page.getByLabel('Render performance')
  await expect(overlay).toContainText(/\d+ FPS · \d+\.\d ms/, {
    timeout: 30_000,
  })
  await expect(overlay).toContainText(/\d[\d.]* tri · \d+ draws/)
  const metrics = await overlay.textContent()
  console.log('RENDER_OVERLAY', metrics)
  await testInfo.attach('live-performance', {
    body: metrics ?? '',
    contentType: 'text/plain',
  })
  await page.screenshot({
    path: testInfo.outputPath('performance-overlay.png'),
  })
  await page.keyboard.press('Escape')
  await expect(overlay).toHaveText('Render en reposo', { timeout: 10_000 })
  expect(errors).toEqual([])
})
