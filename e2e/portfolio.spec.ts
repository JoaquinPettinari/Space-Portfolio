import { openPausePortfolio } from './helpers/portfolio'
import { profile } from '../src/data/portfolio'
import { expect, test, type Page } from '@playwright/test'
import { enter as enterGame } from './helpers/game'
import type { GameSnapshot } from '../src/game/debug/GameDiagnostics'

test.use({ screenshot: 'off', video: 'off', trace: 'off' })

const errors = new WeakMap<Page, string[]>()

test.beforeEach(({ page }) => {
  const collected: string[] = []
  errors.set(page, collected)
  page.on('pageerror', (error) => collected.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') collected.push(message.text())
  })
})

test.afterEach(async ({ page }, info) => {
  const collected = errors.get(page) ?? []
  await info.attach('browser-errors', {
    body: JSON.stringify(collected),
    contentType: 'application/json',
  })
  expect(collected).toEqual([])
})

test('reads the complete mobile portfolio through the unavailable-WebGL fallback without mouse capture or audio', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    const calls = { webgl: 0, pointerLock: 0, audio: 0 }
    Object.defineProperty(window, '__portfolioApiCalls', { value: calls })
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (
        this: HTMLCanvasElement,
        kind: string,
        ...args: unknown[]
      ) {
        if (kind.startsWith('webgl') || kind === 'experimental-webgl') {
          calls.webgl += 1
          return null
        }
        return Reflect.apply(original, this, [kind, ...args])
      },
    })
    Object.defineProperty(Element.prototype, 'requestPointerLock', {
      value: () => {
        calls.pointerLock += 1
        throw new Error('Quick access must not capture the mouse')
      },
    })
    Object.defineProperty(window, 'AudioContext', {
      value: class {
        constructor() {
          calls.audio += 1
          throw new Error('Quick access must not require audio')
        }
      },
    })
  })
  const gameRequests: string[] = []
  page.on('request', (request) => {
    if (
      /\/src\/game\/Game\.tsx|@react-three|rapier|three\.js/.test(request.url())
    ) {
      gameRequests.push(request.url())
    }
  })
  await page.goto('/')
  await expect(page.getByText(/3D mode is unavailable/)).toBeVisible()
  await page
    .getByRole('button', { name: 'Quick Portfolio Access', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText(`${profile.role} · ${profile.location}`, { exact: true }),
  ).toBeVisible()
  const nav = page.getByRole('navigation')
  await nav.getByRole('button', { name: 'Projects', exact: true }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: /RouteWise/ }).click()
  await expect(
    page.getByRole('heading', { name: 'RouteWise', exact: true }),
  ).toBeFocused()
  await expect(page.getByText(/simulated prices and schedules/)).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Frontend source code/ }),
  ).toHaveAttribute(
    'href',
    'https://github.com/JoaquinPettinariUEM/TFM-Airports-Front',
  )
  await page.getByRole('button', { name: 'Back to projects' }).click()
  await page.getByRole('button', { name: /AccesiWeb/ }).click()
  await expect(
    page.getByText(/does not certify comprehensive compliance/),
  ).toBeVisible()
  await nav.getByRole('button', { name: 'Service Record', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Blue Alba' })).toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await page
    .getByRole('link', { name: 'Download CV (PDF)', exact: true })
    .click()
  const download = await downloadEvent
  expect(await download.failure()).toBeNull()
  expect(download.suggestedFilename()).toBe('joaquin-pettinari-cv.pdf')
  await nav.getByRole('button', { name: 'Training', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: /Master’s Degree/ }),
  ).toBeVisible()
  await nav.getByRole('button', { name: 'Contact', exact: true }).click()
  await expect(
    page.getByRole('link', { name: /joaquinpettinari@hotmail.com/ }),
  ).toHaveAttribute('href', 'mailto:joaquinpettinari@hotmail.com')
  await expect(
    page.getByRole('form', { name: 'Earth Communications' }),
  ).toBeVisible()
  await nav.getByRole('button', { name: 'Profile', exact: true }).click()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByText(/3D mode is unavailable/)).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Quick Portfolio Access', exact: true }),
  ).toBeFocused()
  await expect(page.locator('canvas')).toHaveCount(0)
  expect(gameRequests).toEqual([])
  const calls = await page.evaluate(() =>
    '__portfolioApiCalls' in window ? window.__portfolioApiCalls : null,
  )
  expect(calls).toMatchObject({ pointerLock: 0, audio: 0 })
  expect(calls).toHaveProperty('webgl')
  expect(
    await page.evaluate(() =>
      '__portfolioApiCalls' in window &&
      typeof window.__portfolioApiCalls === 'object' &&
      window.__portfolioApiCalls !== null &&
      'webgl' in window.__portfolioApiCalls
        ? window.__portfolioApiCalls.webgl
        : 0,
    ),
  ).toBeGreaterThan(0)
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false)
})

test('keeps the portfolio accessible when WebGL is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (
        this: HTMLCanvasElement,
        kind: string,
        ...args: unknown[]
      ) {
        if (kind.startsWith('webgl') || kind === 'experimental-webgl')
          return null
        return Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await page.goto('/')
  await expect(page.getByText(/3D mode is unavailable/)).toBeVisible()
  await page
    .getByRole('button', { name: 'Quick Portfolio Access', exact: true })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Download CV (PDF)', exact: true }),
  ).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(0)
})

async function snapshot(page: Page): Promise<GameSnapshot> {
  return page.evaluate(() => {
    if (!window.__GAME_DEBUG__) throw new Error('Diagnostics not ready')
    return window.__GAME_DEBUG__.snapshot()
  })
}

test('opens the accessible HTML alternative from pause and returns without losing position, progress or control safety', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({
    timeout: 45_000,
  })
  const canvas = page.locator('canvas')
  await enterGame(page)
  const beforeMovement = await snapshot(page)
  await page.keyboard.down('w')
  try {
    await expect
      .poll(async () => (await snapshot(page)).cameraPosition.z, {
        intervals: [30, 50],
      })
      .toBeLessThan(beforeMovement.cameraPosition.z - 0.15)
  } finally {
    await page.keyboard.up('w')
    const afterMovement = await snapshot(page)
    console.log(
      'portfolio-native-movement',
      JSON.stringify({ before: beforeMovement, after: afterMovement }),
    )
  }
  // Let Rapier finish interpolating the final released-key step before comparing the preserved pose.
  await page.waitForTimeout(150)
  const before = await snapshot(page)
  await openPausePortfolio(page, 'Read without 3D')
  await expect(
    page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
  ).toBeVisible()
  await page.keyboard.down('w')
  await page.keyboard.press('t')
  await page.keyboard.press('e')
  await page.waitForTimeout(200)
  expect((await snapshot(page)).cameraPosition).toEqual(before.cameraPosition)
  expect((await snapshot(page)).pointerLocked).toBe(false)
  await expect(
    page.getByRole('dialog', { name: 'Mission tablet' }),
  ).not.toBeVisible()
  await page
    .getByRole('button', { name: 'Back to station', exact: true })
    .click()
  await expect(canvas).toBeVisible()
  expect((await snapshot(page)).pointerLocked).toBe(false)
  expect((await snapshot(page)).cameraPosition).toEqual(before.cameraPosition)
  await page.keyboard.up('w')
  await expect(
    page.getByRole('complementary', { name: 'Recovery objectives' }),
  ).toContainText('0 / 5')
  await enterGame(page)
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  await page.waitForTimeout(200)
  expect((await snapshot(page)).cameraPosition.z).toBeCloseTo(
    before.cameraPosition.z,
    2,
  )
  await page.keyboard.up('w')
})

test('keeps quick portfolio access in pause and the held tablet read-only', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.getByLabel('Game controls')).toBeVisible({ timeout: 45000 })
  await expect(
    page.getByRole('button', { name: 'Enter station', exact: true }),
  ).toHaveCount(0)
  const quick = page.getByRole('button', {
    name: 'Quick Portfolio Access',
    exact: true,
  })
  await expect(quick).not.toBeVisible()
  await enterGame(page)
  await page.keyboard.press('t')
  const tablet = page.getByRole('region', { name: 'Held mission tablet' })
  await expect(tablet).toBeVisible()
  await expect(tablet.getByRole('button')).toHaveCount(0)
  await expect(quick).not.toBeVisible()
  await page.keyboard.press('t')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Game paused' })).toBeVisible()
  await expect(quick).toBeVisible()
  expect((await snapshot(page)).pointerLocked).toBe(false)
  await page
    .getByRole('button', { name: 'Resume mission', exact: true })
    .click()
  await expect.poll(async () => (await snapshot(page)).pointerLocked).toBe(true)
  await expect(quick).not.toBeVisible()
})

test.describe('mobile touch pause route', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  test('opens the secondary portfolio by touch without a keyboard or mouse capture', async ({
    page,
  }) => {
    test.setTimeout(240_000)
    await page.goto('/')
    const button = (name: string) =>
      page.getByRole('button', { name, exact: true })
    await button('Skip introduction').tap()
    await button('Read without 3D').tap()
    await expect(
      page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
    ).toBeVisible()
    await button('Back to station').tap()
    const menuButton = page.getByRole('button', {
      name: 'Pause menu',
      exact: true,
    })
    await expect(menuButton).toBeVisible({ timeout: 150_000 })
    await expect(page.locator('canvas')).toBeVisible()
    const drawsHologram = () =>
      page.evaluate(() =>
        window
          .__GAME_DEBUG__!.renderInventory()
          .some((entry) => entry.name.includes('tactical-ship-visual')),
      )
    expect(await drawsHologram()).toBe(false)
    const quick = page.getByRole('button', {
      name: 'Quick Portfolio Access',
      exact: true,
    })
    await expect(quick).not.toBeVisible()
    expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false)
    const [missionBounds, subtitleBounds] = await Promise.all([
      page
        .getByRole('complementary', { name: 'Recovery objectives' })
        .boundingBox(),
      page.getByRole('status', { name: 'Station assistant' }).boundingBox(),
    ])
    expect(missionBounds).not.toBeNull()
    expect(subtitleBounds).not.toBeNull()
    expect(subtitleBounds!.y).toBeGreaterThanOrEqual(
      missionBounds!.y + missionBounds!.height,
    )
    await menuButton.tap()
    await expect(quick).toBeVisible()
    await page
      .getByRole('button', { name: 'Read without 3D', exact: true })
      .tap()
    await expect(
      page.getByRole('heading', { name: 'Joaquín Pettinari', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Download CV (PDF)', exact: true }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
    expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false)
    await page
      .getByRole('button', { name: 'Back to station', exact: true })
      .tap()
    await expect(page.locator('canvas')).toBeVisible()
    expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false)
    await button('Resume mission').tap()
    await button('Mission tablet').tap()
    const tablet = page.getByRole('dialog', { name: 'Mission tablet' })
    await expect(tablet).toBeVisible()
    await page.setViewportSize({ width: 320, height: 568 })
    expect(
      await tablet.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true)
    const header = tablet.locator('header')
    const initialTop = await header.evaluate(
      (el) => el.getBoundingClientRect().top,
    )
    await tablet.evaluate((el) => el.scrollTo(0, el.scrollHeight))
    expect(await tablet.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
    expect(await header.evaluate((el) => el.getBoundingClientRect().top)).toBe(
      initialTop,
    )
    await expect(page.getByLabel('Move', { exact: true })).not.toBeVisible()
    await page.setViewportSize({ width: 844, height: 390 })
    await button('Lower tablet').tap()
    await menuButton.tap()
    await quick.tap()
    await expect(button('Exit computer')).toBeVisible()
    const sections = page.getByRole('navigation', {
      name: 'Portfolio sections',
    })
    for (const [width, height] of [
      [568, 320],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      await expect(
        sections.getByRole('link', { name: 'Download CV (PDF)' }),
      ).toBeInViewport({ ratio: 1 })
      expect(
        await sections.evaluate((nav) => nav.scrollWidth <= nav.clientWidth),
      ).toBe(true)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await button('Exit computer').tap()
    await expect(menuButton).toBeVisible()
    // Send two real touch contacts through Chromium, without synthetic key events.
    const client = await page.context().newCDPSession(page)
    const stick = await page
      .getByRole('group', { name: 'Move', exact: true })
      .boundingBox()
    if (!stick) throw Error('Missing joystick')
    const before = await snapshot(page)
    const move = {
      x: stick.x + stick.width / 2,
      y: stick.y + stick.height / 2,
      id: 1,
    }
    const look = { x: 156, y: 402, id: 2 }
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [move, look],
    })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        { ...move, y: move.y - 35 },
        { ...look, x: look.x + 67, y: look.y + 2 },
      ],
    })
    try {
      await expect
        .poll(async () => (await snapshot(page)).cameraPosition.z, {
          intervals: [40, 60],
        })
        .toBeLessThan(before.cameraPosition.z - 2.35)
    } finally {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      })
      await client.detach()
    }
    const after = await snapshot(page)
    expect(after.cameraRotation.y).toBeLessThan(-0.15)
    expect(after.cameraPosition.x).toBeGreaterThan(
      before.cameraPosition.x + 0.45,
    )
    await page.setViewportSize({ width: 568, height: 320 })
    await expect(page.locator('.crosshair')).toHaveAttribute(
      'data-action',
      'true',
    )
    await button('Crew Access').tap({ timeout: 12000 })
    await expect(page.locator('.crew-identity')).toContainText(
      'ACCESS GRANTED',
      { timeout: 30000 },
    )
    await button('Return to station').tap()
    await expect(menuButton).toBeVisible()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect.poll(drawsHologram).toBe(true)
    expect((await snapshot(page)).pointerLocked).toBe(false)
  })
})
