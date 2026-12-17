import {
  act,
  fireEvent,
  render,
  screen,
  cleanup,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RecreationDesktop } from './RecreationDesktop'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const button = (name: string) => screen.getByRole('button', { name })

it('launches from the program list and only accepts installed apps in Run', () => {
  const exit = vi.fn()
  render(<RecreationDesktop onBrewCoffee={vi.fn()} onExit={exit} />)
  fireEvent.click(button('start'))
  fireEvent.click(button('All Programs'))
  const programs = within(screen.getByRole('group', { name: 'All Programs' }))
  fireEvent.click(programs.getByRole('button', { name: 'Solitaire' }))
  fireEvent.click(button('Draw card, 24 remaining'))
  fireEvent.click(button('Minimize Solitaire'))
  fireEvent.click(button('start'))
  fireEvent.click(button('Run...'))
  const input = screen.getByRole('textbox', { name: 'Open' })
  fireEvent.change(input, { target: { value: 'unknown.exe' } })
  fireEvent.click(button('OK'))
  expect(screen.getByRole('alert')).toHaveTextContent('Program not found')
  fireEvent.change(input, { target: { value: 'SOL.EXE' } })
  fireEvent.click(button('OK'))
  expect(button('Draw card, 23 remaining')).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Run...' })).toBeNull()
  fireEvent.click(button('start'))
  fireEvent.click(button('Log Off'))
  expect(exit).toHaveBeenCalledOnce()
})

it('navigates both desktop columns and opens a game from My Computer', () => {
  render(<RecreationDesktop onBrewCoffee={vi.fn()} />)
  fireEvent.keyDown(button('My Computer'), { key: 'ArrowRight' })
  expect(button('Minesweeper')).toHaveFocus()
  fireEvent.keyDown(button('Minesweeper'), { key: 'ArrowLeft' })
  expect(button('My Computer')).toHaveFocus()
  fireEvent.doubleClick(button('My Computer'))
  const folder = within(screen.getByRole('region', { name: 'My Computer' }))
  fireEvent.click(folder.getByRole('button', { name: 'Minesweeper' }))
  expect(button('Row 1, column 1: Covered')).toHaveFocus()
})

it('offers terminal commands and an optional puzzle that can be solved and reset', () => {
  const coffee = vi.fn()
  render(<RecreationDesktop onBrewCoffee={coffee} />)
  fireEvent.doubleClick(button('Command Terminal'))
  expect(
    screen.getByRole('form', { name: 'Station command terminal' }),
  ).toBeVisible()
  fireEvent.doubleClick(button('Signal Puzzle'))
  fireEvent.click(screen.getByRole('button', { name: 'Channel 1: Off' }))
  expect(screen.getByRole('button', { name: 'Channel 2: On' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  fireEvent.click(screen.getByRole('button', { name: 'Channel 3: Off' }))
  expect(screen.getByRole('status')).toHaveTextContent(
    'Signal aligned! Moves: 2',
  )
  expect(screen.getByRole('button', { name: 'Channel 1: On' })).toBeDisabled()
  expect(button('Reset puzzle')).toHaveFocus()
  fireEvent.click(screen.getByRole('button', { name: 'Reset puzzle' }))
  expect(screen.getByRole('status')).toHaveTextContent('Moves: 0')
  expect(coffee).not.toHaveBeenCalled()
})

it('selects shortcuts, switches windows and keeps the current note across minimize and close', () => {
  const exit = vi.fn()
  render(
    <div onKeyDown={exit}>
      <RecreationDesktop onBrewCoffee={vi.fn()} />
    </div>,
  )
  fireEvent.click(button('Notepad'), { detail: 1 })
  expect(button('Notepad')).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('textbox')).toBeNull()
  fireEvent.doubleClick(button('Notepad'))
  const note = screen.getByRole('textbox', { name: 'Local note' })
  fireEvent.change(note, { target: { value: 'Coordinates' } })
  fireEvent.click(button('Maximize Notepad'))
  fireEvent.click(button('Restore Notepad'))
  fireEvent.click(button('start'))
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Start menu' })).getByRole(
      'button',
      { name: 'Command Terminal' },
    ),
  )
  expect(screen.getByRole('textbox', { name: 'Command' })).toHaveFocus()
  fireEvent.click(button('Show desktop'))
  expect(screen.queryByRole('textbox')).toBeNull()
  fireEvent.click(button('Switch to Notepad'))
  expect(note).toHaveFocus()
  expect(note).toHaveValue('Coordinates')
  fireEvent.keyDown(note, { key: 'Escape' })
  expect(exit).toHaveBeenCalledOnce()
  expect(note).toBeVisible()
  fireEvent.click(button('Close Notepad'))
  expect(button('Notepad')).toHaveFocus()
  fireEvent.doubleClick(button('Notepad'))
  expect(screen.getByRole('textbox')).toHaveValue('Coordinates')
  fireEvent.click(button('start'))
  fireEvent.keyDown(button('start'), { key: 'Escape' })
  expect(screen.queryByRole('region', { name: 'Start menu' })).toBeNull()
  expect(exit).toHaveBeenCalledOnce()
})

it('stops Photon Trail while minimized and allows resuming and restarting after a collision', () => {
  vi.useFakeTimers()
  render(<RecreationDesktop onBrewCoffee={vi.fn()} />)
  fireEvent.doubleClick(button('Photon Trail'))
  fireEvent.click(button('Start game'))
  act(() => vi.advanceTimersByTime(750))
  expect(screen.getByRole('status')).toHaveTextContent('1 point')
  fireEvent.click(button('Minimize Photon Trail'))
  act(() => vi.advanceTimersByTime(3000))
  fireEvent.click(button('Switch to Photon Trail'))
  expect(screen.getByRole('status')).toHaveTextContent('Paused')
  fireEvent.click(button('Resume'))
  fireEvent.keyDown(screen.getByRole('group', { name: 'Photon Trail game' }), {
    key: 'ArrowUp',
  })
  act(() => vi.advanceTimersByTime(1500))
  expect(screen.getByRole('status')).toHaveTextContent('Game over')
  fireEvent.click(button('Play again'))
  expect(screen.getByRole('status')).toHaveTextContent('In flight · 0 points')
})

it('matches all eight pairs and resets the board and turn count', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.999)
  render(<RecreationDesktop onBrewCoffee={vi.fn()} />)
  fireEvent.doubleClick(button('Star Pairs'))
  const reveal = (n: number) =>
    fireEvent.click(button('Card ' + n + ': Hidden'))
  reveal(1)
  reveal(2)
  expect(screen.getByRole('status')).toHaveTextContent('0 / 8 pairs')
  for (let i = 8; i >= 1; i--) {
    reveal(i)
    reveal(i + 8)
  }
  expect(screen.getByRole('status')).toHaveTextContent('All pairs found!')
  fireEvent.click(button('New game'))
  expect(screen.getByRole('status')).toHaveTextContent('Turns · 0')
  expect(screen.getAllByRole('button', { name: /Hidden/ })).toHaveLength(16)
})
