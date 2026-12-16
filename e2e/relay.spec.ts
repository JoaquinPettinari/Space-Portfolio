import { expect, test } from '@playwright/test'
import {
  enterObservationRoom,
  forwardStation,
  snapshot,
  walkTo,
  lookAt,
} from './helpers/game'
import { TERMINAL_SCREENS } from '../src/game/interaction/station'
import { aimRelay, dragCable, openRelay, reviewArchives } from './helpers/relay'

test('keeps communications locked before repair and explains where to go', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 60_000,
  })
  await enterObservationRoom(page)
  await forwardStation(page, 1)
  await page.keyboard.press('e')
  const comms = page.getByRole('dialog', {
    name: 'Earth Communications',
    exact: true,
  })
  await expect(comms.getByText('Long-range link offline')).toBeVisible()
  await expect(comms).toContainText('Review the expedition archives first')
  await expect(comms).toContainText('Left of the passage')
  await expect(comms.getByRole('form')).toHaveCount(0)
  await expect(
    comms.getByRole('button', { name: 'Skip', exact: true }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
})

test('repairs three cables with real drag input before communications unlocks', async ({
  page,
}, info) => {
  test.setTimeout(420_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 120_000,
  })
  await enterObservationRoom(page)
  await aimRelay(page)
  await expect(page.locator('.interaction-hint')).not.toBeVisible()
  await page.keyboard.press('e')
  await expect(
    page.getByRole('dialog', { name: 'Relay Patch Panel', exact: true }),
  ).not.toBeVisible()
  await expect(page.locator('.crosshair')).toBeVisible()
  expect((await snapshot(page)).pointerLocked).toBe(true)
  expect((await snapshot(page)).session.protocol.relay).toEqual([])
  await reviewArchives(page)
  await walkTo(page, -2.2, 0.9)
  const [x, y, z] = TERMINAL_SCREENS.relay.position
  await lookAt(page, { x, y, z })
  await page.screenshot({ path: info.outputPath('relay-oblique.png') })
  const panel = await openRelay(page)
  await page.screenshot({ path: info.outputPath('relay-parked.png') })
  await expect(panel.getByText('OFFLINE', { exact: true })).toBeVisible()
  await expect(panel).toContainText('Drag each plug')
  await dragCable(page, 'power', 'signal')
  expect((await snapshot(page)).session.protocol.relay).toEqual([])
  // The actual loose plug springs back before the next native grab.
  await page.waitForTimeout(500)
  await dragCable(page, 'power')
  await dragCable(page, 'signal')
  await expect(panel.getByRole('status')).toContainText('2 / 3')
  await page.keyboard.press('Escape')
  await expect(panel).not.toBeVisible()
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  await openRelay(page)
  await expect(panel.getByRole('status')).toContainText('2 / 3')
  await dragCable(page, 'sync')
  await expect(panel.getByText('ONLINE', { exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('relay-connected.png') })
  const originalViewport = page.viewportSize()!
  await page.setViewportSize({ width: 800, height: 600 })
  await expect(
    panel.getByRole('button', { name: 'Leave terminal' }),
  ).toBeInViewport()
  const assistanceBounds = await panel.boundingBox()
  expect(assistanceBounds).not.toBeNull()
  expect(assistanceBounds!.x).toBeGreaterThanOrEqual(0)
  expect(assistanceBounds!.x + assistanceBounds!.width).toBeLessThanOrEqual(800)
  await page.screenshot({ path: info.outputPath('relay-compact.png') })
  await page.setViewportSize(originalViewport)
  await panel.getByRole('button', { name: 'Leave terminal' }).click()
  await forwardStation(page, 1)
  await page.keyboard.press('e')
  const comms = page.getByRole('dialog', {
    name: 'Earth Communications',
    exact: true,
  })
  await expect(comms.getByRole('form')).toBeVisible()
  await comms.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect
    .poll(async () => (await snapshot(page)).session.protocol.completed)
    .toContain('uplink')
  expect(errors).toEqual([])
})
