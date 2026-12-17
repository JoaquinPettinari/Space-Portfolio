import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Minesweeper } from './Minesweeper'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
it('supports right click, arrow navigation, keyboard flags and restart', () => {
  render(<Minesweeper active />)
  const first = screen.getByRole('button', { name: 'Row 1, column 1: Covered' })
  fireEvent.contextMenu(first)
  expect(first).toHaveAccessibleName(/Flagged/)
  expect(screen.getByRole('img', { name: 'Mines remaining 9' })).toBeVisible()
  fireEvent.keyDown(first, { key: 'ArrowDown' })
  const next = screen.getByRole('button', { name: 'Row 2, column 1: Covered' })
  expect(next).toHaveFocus()
  fireEvent.keyDown(next, { key: 'f' })
  expect(next).toHaveAccessibleName(/Flagged/)
  fireEvent.click(screen.getByRole('button', { name: 'New game' }))
  expect(screen.getAllByRole('button', { name: /Covered/ })).toHaveLength(81)
})

it('ticks only during active play and stops after a mine is hit', () => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const view = render(<Minesweeper active />)
  const checkTime = (seconds: number) =>
    expect(
      screen.getByRole('img', { name: 'Elapsed seconds ' + seconds }),
    ).toBeVisible()
  const advance = () => act(() => vi.advanceTimersByTime(3000))
  advance()
  checkTime(0)
  fireEvent.contextMenu(
    screen.getByRole('button', { name: 'Row 5, column 6: Covered' }),
  )
  fireEvent.click(
    screen.getByRole('button', { name: 'Row 5, column 5: Covered' }),
  )
  advance()
  checkTime(3)
  view.rerender(<Minesweeper active={false} />)
  advance()
  checkTime(3)
  view.rerender(<Minesweeper active />)
  advance()
  checkTime(6)
  fireEvent.click(
    screen.getByRole('button', { name: 'Row 1, column 1: Covered' }),
  )
  expect(screen.getByRole('status')).toHaveTextContent('Mine hit!')
  advance()
  checkTime(6)
  fireEvent.click(screen.getByRole('button', { name: 'New game' }))
  checkTime(0)
})
