import { expect, it } from 'vitest'
import {
  cells,
  countNearby,
  flag,
  mineCount,
  newField,
  reveal,
} from './minefield'

it('protects the first opening and does not wrap adjacency across a row', () => {
  expect(countNearby(new Set([8, 9, 17, 18]), 0)).toBe(1)
  for (const first of cells) {
    const field = reveal(newField(), first, () => 0.4)
    expect(field.mines.size).toBe(mineCount)
    expect(field.mines.has(first)).toBe(false)
    expect(countNearby(field.mines, first)).toBe(0)
    expect(field.open.has(first)).toBe(true)
    expect(field.open.size).toBeGreaterThanOrEqual(4)
    expect(field.phase).not.toBe('lost')
  }
})

it('protects a pre-flagged tile during expansion and allows a win when it is cleared', () => {
  const marked = flag(newField(), 41)
  expect(reveal(marked, 41)).toBe(marked)
  let field = reveal(marked, 40, () => 0)
  expect(field.open.has(41)).toBe(false)
  expect(flag(field, 40)).toBe(field)
  field = flag(field, 41)
  for (const i of cells) if (!field.mines.has(i)) field = reveal(field, i)
  expect(field.phase).toBe('won')
  expect(field.flags).toEqual(field.mines)
  expect(field.open.size).toBe(cells.length - mineCount)
  expect(reveal(field, [...field.mines][0])).toBe(field)
})

it('clears flagged clues, loses on incorrect flags and freezes the board', () => {
  const field = {
    ...newField(),
    phase: 'playing' as const,
    mines: new Set(cells.slice(0, 10)),
    open: new Set([19]),
  }
  expect(reveal(field, 19)).toBe(field)
  const correct = reveal(flag(field, 9), 19)
  expect(correct.open.has(20)).toBe(true)
  expect(correct.open.has(9)).toBe(false)
  expect(correct.phase).not.toBe('lost')
  const lost = reveal(flag(field, 20), 19)
  expect(lost.phase).toBe('lost')
  expect(lost.open.has(9)).toBe(true)
  expect(flag(lost, 20)).toBe(lost)
  expect(reveal(lost, 42)).toBe(lost)
})
