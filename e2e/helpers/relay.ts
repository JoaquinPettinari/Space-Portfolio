import { expect, type Page } from '@playwright/test'
import { PerspectiveCamera } from 'three'
import type { RelayChannel } from '../../src/game/relay'
import { relayPlugPosition } from '../../src/game/world/relayCableGeometry'
import { BRIDGE_OFFSET_Z } from '../../src/game/world/bridgePlacement'
import { RELAY_MOUNT_OFFSET_Z } from '../../src/game/world/relayMountLayout'
import { TERMINAL_SCREENS } from '../../src/game/interaction/station'
import { forwardStation, lookAt, snapshot, walkTo } from './game'

export async function reviewArchives(page: Page) {
  await forwardStation(page, -1)
  await page.keyboard.press('e')
  const archive = page.getByRole('dialog', {
    name: 'Central Archive',
    exact: true,
  })
  await archive
    .getByRole('button', { name: 'Service Record', exact: true })
    .click()
  await expect(
    archive.getByRole('heading', { name: 'Blue Alba' }),
  ).toBeVisible()
  await expect
    .poll(async () => (await snapshot(page)).session.protocol.completed)
    .toContain('archives')
  await archive.getByRole('button', { name: 'Exit computer' }).click()
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  // Return along the port aisle, outside the tactical table's collision volume.
  await walkTo(page, -2.4, -1.2 + BRIDGE_OFFSET_Z)
  await walkTo(page, -2.4, 0.3)
}

export async function aimRelay(page: Page) {
  await walkTo(page, -2.4, 0.3)
  const [x, y, z] = TERMINAL_SCREENS.relay.position
  await lookAt(page, { x, y, z })
}

export async function openRelay(page: Page) {
  await aimRelay(page)
  await expect(page.locator('.interaction-hint')).toContainText(
    'Repair communications relay',
  )
  await page.keyboard.press('e')
  const panel = page.getByRole('dialog', {
    name: 'Relay Patch Panel',
    exact: true,
  })
  // Assistance mounts only after the actual station camera has settled.
  await expect(panel).toBeVisible()
  await expect
    .poll(async () => (await snapshot(page)).pointerLocked)
    .toBe(false)
  return panel
}

export async function dragCable(
  page: Page,
  channel: RelayChannel,
  destination: RelayChannel = channel,
) {
  const box = await page.locator('canvas').boundingBox()
  if (!box) throw new Error('Scene canvas not visible')
  const pose = await snapshot(page)
  // The production camera has a fixed 65-degree FOV. Read its current pose;
  // only native mouse input changes the panel, never the diagnostic snapshot.
  const camera = new PerspectiveCamera(65, box.width / box.height, 0.1, 2000)
  camera.position.copy(pose.cameraPosition)
  camera.quaternion.copy(pose.cameraRotation)
  camera.updateMatrixWorld()
  const source = relayPlugPosition(channel, true)
  const target = relayPlugPosition(destination)
  source.z += RELAY_MOUNT_OFFSET_Z
  target.z += RELAY_MOUNT_OFFSET_Z
  source.project(camera)
  target.project(camera)
  const sourceX = box.x + ((source.x + 1) * box.width) / 2
  const sourceY = box.y + ((1 - source.y) * box.height) / 2
  await page.mouse.move(sourceX, sourceY)
  await page.mouse.down()
  await page.mouse.move(
    box.x + ((target.x + 1) * box.width) / 2,
    box.y + ((1 - target.y) * box.height) / 2,
    { steps: 12 },
  )
  await page.mouse.up()
  if (channel === destination)
    await expect
      .poll(async () => (await snapshot(page)).session.protocol.relay)
      .toContain(channel)
}

/** Actual archive UI and station input, never a debug mutation or protocol dispatch. */
export async function repairRelay(page: Page) {
  if (!(await snapshot(page)).session.protocol.completed.includes('archives'))
    await reviewArchives(page)
  const panel = await openRelay(page)
  for (const channel of ['power', 'signal', 'sync'] as const)
    await dragCable(page, channel)
  await expect(panel.getByText('ONLINE', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Leave terminal' }).click()
}
