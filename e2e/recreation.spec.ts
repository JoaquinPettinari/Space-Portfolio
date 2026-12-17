import { expect, test } from '@playwright/test'
import {
  enterObservationRoom,
  walkTo,
  approach,
  snapshot,
} from './helpers/game'
import { TERMINAL_SCREENS } from '../src/game/interaction/station'

test('runs desktop apps and games on the physical monitor and restores native mouse control', async ({
  page,
}) => {
  test.setTimeout(420_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  async function visit() {
    await page.getByRole('button', { name: 'Skip introduction' }).click()
    await expect(page.getByLabel('Game controls')).toBeVisible({
      timeout: 150_000,
    })
    await enterObservationRoom(page)
    await walkTo(page, -2, 0.5)
    const [x, y, z] = TERMINAL_SCREENS.arcade.position
    await walkTo(page, -2, z)
    await approach(page, { x, y, z }, 'E Recreation Terminal')
    await page.keyboard.press('e')
  }
  await page.goto('/')
  await visit()
  const terminal = page.getByRole('dialog', { name: 'Recreation Terminal' })
  await expect(terminal).toBeVisible()
  await expect(terminal).toHaveClass(/physical/)
  await terminal.getByRole('button', { name: 'Command Terminal' }).dblclick()
  const input = terminal.getByRole('textbox')
  await input.fill('help')
  await input.press('Enter')
  await expect(terminal.getByRole('log')).toContainText('Available commands')
  await terminal
    .getByRole('button', { name: 'Minimize Command Terminal' })
    .click()
  await terminal
    .getByRole('button', { name: 'Signal Puzzle', exact: true })
    .dblclick()
  await terminal.getByRole('button', { name: 'Channel 1: Off' }).click()
  await terminal.getByRole('button', { name: 'Channel 3: Off' }).click()
  await expect(terminal.getByRole('status')).toContainText('Signal aligned!')
  const fit = await terminal
    .locator('.desktop-content')
    .evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    )
  expect(fit).toBe(true)
  await terminal.getByRole('button', { name: 'Close Signal Puzzle' }).click()
  await expect(terminal).toBeVisible()
  await expect(
    terminal.getByRole('region', { name: 'Signal Puzzle' }),
  ).not.toBeVisible()
  await terminal.getByRole('button', { name: 'Photon Trail' }).dblclick()
  // Measure the game independently of camera settling and station messages.
  await expect(page.getByLabel('Render performance')).toHaveText(
    'Render en reposo',
  )
  await terminal.getByRole('button', { name: 'Start game' }).click()
  await expect(terminal.getByRole('status')).toContainText('In flight')
  const before = await snapshot(page)
  await expect(terminal.getByRole('status')).toContainText('1 point')
  const after = await snapshot(page)
  expect(after.renderedFrames - before.renderedFrames).toBe(0)
  await page.keyboard.press('Space')
  await expect(terminal.getByRole('status')).toContainText('Paused')
  await terminal.getByRole('button', { name: 'Close Photon Trail' }).click()
  await terminal.getByRole('button', { name: 'start', exact: true }).click()
  const menu = terminal.getByRole('region', { name: 'Start menu' })
  await menu.getByRole('button', { name: 'Minesweeper' }).click()
  const mines = terminal.getByRole('region', { name: 'Minesweeper' })
  const position = () =>
    mines.evaluate((el: HTMLElement) => [el.offsetLeft, el.offsetTop])
  const initial = await position()
  const title = await mines.locator('header strong').boundingBox()
  if (!title) throw new Error('Missing Minesweeper title bar')
  await page.mouse.move(title.x + 15, title.y + 8)
  await page.mouse.down()
  await page.mouse.move(title.x + 66, title.y + 20, { steps: 4 })
  await page.mouse.up()
  const moved = await position()
  expect(moved).not.toEqual(initial)
  const tile = terminal.getByRole('button', { name: /Row 5, column 5:/ })
  await tile.click({ button: 'right' })
  await expect(terminal.getByLabel('Mines remaining 9')).toBeVisible()
  await tile.press('f')
  await tile.click()
  await expect(tile).toHaveAccessibleName('Row 5, column 5: Clear')
  await terminal.getByRole('button', { name: 'Minimize Minesweeper' }).click()
  await terminal.getByRole('button', { name: 'Solitaire' }).dblclick()
  const cards = terminal.getByRole('group', { name: 'Klondike solitaire' })
  const stock = cards.getByRole('button', { name: 'Draw card, 24 remaining' })
  await stock.click()
  await cards.getByRole('button', { name: 'Undo' }).click()
  await expect(stock).toBeVisible()
  for (const action of ['Maximize', 'Restore']) {
    await terminal.getByRole('button', { name: action + ' Solitaire' }).click()
    expect(
      await cards.evaluate((el) => el.scrollHeight <= el.clientHeight),
    ).toBe(true)
  }
  const button = (name: string) =>
    terminal.getByRole('button', { name, exact: true })
  await stock.click()
  await button('Maximize Solitaire').click()
  await button('start').click()
  await menu.getByRole('button', { name: 'Paint' }).click()
  const paper = terminal.getByLabel('Drawing canvas')
  await button('Color #ff0000').click()
  await button('Brush').click()
  const box = await paper.boundingBox()
  if (!box) throw new Error('Paint canvas is not visible')
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.5, {
    steps: 8,
  })
  await page.mouse.up()
  const center = () =>
    paper.evaluate((el: HTMLCanvasElement) =>
      Array.from(
        el.getContext('2d')!.getImageData(el.width / 2, el.height / 2, 1, 1)
          .data,
      ),
    )
  expect(await center()).toEqual([255, 0, 0, 255])
  const reenter = async () => {
    await expect(terminal).not.toBeVisible()
    await expect
      .poll(async () => (await snapshot(page)).pointerLocked)
      .toBe(true)
    await expect(page.locator('.interaction-hint')).toContainText(
      'Recreation Terminal',
    )
    await page.keyboard.press('e')
    await expect(terminal).toBeVisible()
  }
  await button('Exit PC').click()
  await reenter()
  await expect(paper).toBeVisible()
  expect(await center()).toEqual([255, 0, 0, 255])
  await terminal
    .getByRole('region', { name: 'Paint' })
    .getByRole('button', { name: 'Undo' })
    .click()
  expect(await center()).toEqual([255, 255, 255, 255])
  await button('Redo').click()
  const saved = page.waitForEvent('download')
  await button('Save PNG').click()
  expect((await saved).suggestedFilename()).toMatch(/\.png$/)
  await button('Minimize Paint').click()
  await expect(button('Restore Solitaire')).toBeVisible()
  await expect(button('Draw card, 23 remaining')).toBeVisible()
  await cards.getByRole('button', { name: 'Undo' }).click()
  await expect(stock).toBeVisible()
  await button('Switch to Minesweeper').click()
  expect(await position()).toEqual(moved)
  await expect(tile).toHaveAccessibleName('Row 5, column 5: Clear')
  await page.keyboard.press('Escape')
  await reenter()
  await expect(tile).toHaveAccessibleName('Row 5, column 5: Clear')
  expect(await position()).toEqual(moved)
  await expect(paper).not.toBeVisible()
  await page.keyboard.press('Escape')
  await expect(terminal).not.toBeVisible()
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  await reenter()
  await button('Switch to Paint').click()
  await paper.press('Control+s')
  const file = terminal.getByRole('textbox', { name: 'File name' })
  await file.fill('First orbit')
  await file.press('Enter')
  await expect(file).not.toBeVisible()
  await button('Open').click()
  await expect(button('First orbit.png')).toBeVisible()
  await button('Set as wallpaper').click()
  const wallpaper = () =>
    terminal
      .locator('.pc-surface')
      .evaluate((el) => getComputedStyle(el).backgroundImage)
  const original = await wallpaper()
  expect(original).toContain('data:image/png')
  await page.reload()
  await visit()
  await expect(button('Switch to Paint')).toBeVisible()
  expect(await wallpaper()).toEqual(original)
  await button('Switch to Minesweeper').click()
  expect(await position()).toEqual(moved)
  await expect(tile).toHaveAccessibleName('Row 5, column 5: Clear')
  await button('Switch to Solitaire').click()
  await expect(stock).toBeVisible()
  await button('Switch to Paint').click()
  expect(await center()).toEqual([255, 0, 0, 255])
  await button('Close Paint').click()
  await button('Switch to My Documents').click()
  await button('First orbit.png').dblclick()
  await expect(paper).toBeVisible()
  expect(await center()).toEqual([255, 0, 0, 255])
  await button('Open').click()
  await button('Restore default').click()
  expect(await wallpaper()).toEqual('none')
  await button('Exit PC').click()
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  expect(errors).toEqual([])
})
