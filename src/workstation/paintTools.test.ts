import { it, expect } from 'vitest'
import { paperPoint, paperWidth, paperHeight, floodFill } from './paintTools'

it('maps scaled monitor coordinates and clamps pointer captures outside the paper', () => {
  const bounds = { left: 115, top: 87, width: 288, height: 156 }
  expect(paperPoint(bounds, 259, 165)).toEqual({
    x: paperWidth / 2,
    y: paperHeight / 2,
  })
  expect(paperPoint(bounds, -25, 976)).toEqual({ x: 0, y: paperHeight - 1 })
  expect(paperPoint(bounds, 403, 86)).toEqual({ x: paperWidth - 1, y: 0 })
})

it('fills just the connected area, without wrapping rows or crossing diagonal corners', () => {
  const data = new Uint8ClampedArray(3 * 3 * 4).fill(255)
  for (const i of [1, 3, 4, 5, 7]) data[i * 4] = 0
  const image = { width: 3, data }
  expect(floodFill(image, { x: 0, y: 1 }, '#12ab89')).toBe(true)
  for (let i = 0; i < 9; i++)
    expect([...data.slice(i * 4, i * 4 + 4)]).toEqual(
      [1, 3, 4, 5, 7].includes(i) ? [18, 171, 137, 255] : [255, 255, 255, 255],
    )
  expect(floodFill(image, { x: 1, y: 1 }, '#12ab89')).toBe(false)
  expect(floodFill(image, { x: 0, y: 2 }, '#001122')).toBe(true)
  expect([...data.slice(8 * 4, 9 * 4)]).toEqual([255, 255, 255, 255])
})

it('fills the entire paper without recursive calls or a transparent edge', () => {
  const data = new Uint8ClampedArray(paperWidth * paperHeight * 4)
  expect(
    floodFill({ data, width: paperWidth }, { x: 26, y: 142 }, '#ffffff'),
  ).toBe(true)
  expect(data.every((n) => n === 255)).toBe(true)
})
