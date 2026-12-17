import type { ReactNode } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CommandTerminal } from './CommandTerminal'
import { PhotonTrail, StarPairs } from './DeskGames'
import { Minesweeper } from './Minesweeper'
import { PcDisk } from './pcDisk'
import { SignalPuzzle } from './SignalPuzzle'
import { Solitaire } from './Solitaire'
import { PcDiskContext } from './usePcState'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function open(app: ReactNode, disk = new PcDisk()) {
  const mount = () =>
    render(<PcDiskContext.Provider value={disk}>{app}</PcDiskContext.Provider>)
  const view = mount()
  return () => {
    view.unmount()
    mount()
  }
}

const button = (name: string | RegExp) => screen.getByRole('button', { name })

it('keeps flags, open cells and elapsed time, including after resetting a saved game', () => {
  vi.useFakeTimers()
  const reopen = open(<Minesweeper active />)
  fireEvent.contextMenu(button('Row 5, column 6: Covered'))
  fireEvent.click(button('Row 5, column 5: Covered'))
  act(() => vi.advanceTimersByTime(2000))
  reopen()
  expect(button('Row 5, column 6: Flagged')).toBeVisible()
  expect(button('Row 5, column 5: Clear')).toBeVisible()
  act(() => vi.advanceTimersByTime(1000))
  expect(screen.getByLabelText('Elapsed seconds 3')).toBeVisible()
  fireEvent.click(button('New game'))
  fireEvent.click(button('Row 5, column 5: Covered'))
  expect(screen.getByLabelText('Elapsed seconds 0')).toBeVisible()
})

it('keeps the selected card and the previous deck for Undo', () => {
  const reopen = open(<Solitaire />)
  fireEvent.click(button('Draw card, 24 remaining'))
  const card = button(/^Waste,/)
  const name = card.getAttribute('aria-label')!
  fireEvent.click(card)
  reopen()
  expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(button('Undo'))
  expect(button('Draw card, 24 remaining')).toBeVisible()
})

it('restores Photon Trail paused with the last direction, including after a turn', () => {
  vi.useFakeTimers()
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const reopen = open(<PhotonTrail active />)
  fireEvent.click(button('Start game'))
  act(() => vi.advanceTimersByTime(750))
  fireEvent.keyDown(screen.getByRole('group'), { key: 'ArrowUp' })
  act(() => vi.advanceTimersByTime(150))
  reopen()
  act(() => vi.advanceTimersByTime(3000))
  expect(screen.getByRole('status')).toHaveTextContent('Paused · 1 point')
  fireEvent.click(button('Resume'))
  // A reset to the default rightward direction would hit a wall in six ticks.
  act(() => vi.advanceTimersByTime(900))
  expect(screen.getByRole('status')).toHaveTextContent('In flight')
})

it('restores a flipped card and a completed puzzle without stealing focus', () => {
  const reopen = open(
    <>
      <StarPairs />
      <SignalPuzzle />
    </>,
  )
  fireEvent.click(button('Card 1: Hidden'))
  const cardName = button(/^Card 1:/).getAttribute('aria-label')!
  fireEvent.click(button('Channel 1: Off'))
  fireEvent.click(button('Channel 3: Off'))
  expect(button('Reset puzzle')).toHaveFocus()
  reopen()
  expect(button(cardName)).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText('Signal aligned! Moves: 2')).toBeVisible()
  expect(button('Reset puzzle')).not.toHaveFocus()
})

it('restores pending input and replies without replaying effects or sharing with Personal', () => {
  const brew = vi.fn()
  const reopen = open(<CommandTerminal onBrewCoffee={brew} />)
  const input = () => screen.getByRole('textbox')
  fireEvent.change(input(), { target: { value: 'npm install coffee' } })
  fireEvent.click(button('Run command'))
  fireEvent.change(input(), { target: { value: 'stat' } })
  reopen()
  expect(input()).toHaveValue('stat')
  expect(screen.getByRole('log')).toHaveTextContent('Coffee request sent')
  expect(brew).toHaveBeenCalledTimes(1)
  cleanup()
  render(<CommandTerminal />)
  expect(input()).toHaveValue('')
  expect(screen.getByRole('log')).toBeEmptyDOMElement()
})
