import { expect, test } from '@playwright/test'
import { enter } from './helpers/game'

test('sound and subtitle choices survive reload', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  await enter(page)
  await page.keyboard.press('Escape')
  const sound = page.getByRole('switch', { name: 'Ambient sound' })
  const subtitles = page.getByRole('switch', { name: 'Subtitles' })
  await expect(sound).toHaveAttribute('aria-checked', 'true')
  await sound.click()
  await subtitles.click()
  await expect(sound).toHaveAttribute('aria-checked', 'false')
  await expect(subtitles).toHaveAttribute('aria-checked', 'false')
  await page.reload()
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  await enter(page)
  await page.keyboard.press('Escape')
  await expect(sound).toHaveAttribute('aria-checked', 'false')
  await expect(subtitles).toHaveAttribute('aria-checked', 'false')
  await subtitles.click()
  await expect(subtitles).toHaveAttribute('aria-checked', 'true')
  await expect(sound).toHaveAttribute('aria-checked', 'false')
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage.getItem('cruz-del-sur:preferences:subtitles'),
      ),
    )
    .toBe('true')
  expect(errors).toEqual([])
})
