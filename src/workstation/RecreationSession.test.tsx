import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { RecreationSession } from './RecreationSession'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const button = (name: string) => screen.getByRole('button', { name })

it('keeps the workspace in a new monitor root, pauses timers and falls back to memory without IndexedDB', () => {
  vi.useFakeTimers()
  const first = document.createElement('div')
  const second = document.createElement('div')
  document.body.append(first, second)
  const session = (display: HTMLDivElement | null) => (
    <RecreationSession
      screen={display}
      onBrewCoffee={vi.fn()}
      onExit={vi.fn()}
    />
  )
  const view = render(session(null))
  try {
    view.rerender(session(first))
    expect(screen.getByText(/Storage unavailable/)).toBeVisible()
    fireEvent.doubleClick(button('Solitaire'))
    fireEvent.click(button('Draw card, 24 remaining'))
    fireEvent.click(button('Maximize Solitaire'))
    fireEvent.click(button('Minimize Solitaire'))
    fireEvent.doubleClick(button('Minesweeper'))
    // Flag a guaranteed safe neighbor so expansion cannot win on the first click.
    fireEvent.contextMenu(button('Row 5, column 6: Covered'))
    fireEvent.click(button('Row 5, column 5: Covered'))
    act(() => vi.advanceTimersByTime(2000))
    expect(screen.getByLabelText('Elapsed seconds 2')).toBeVisible()
    view.rerender(session(null))
    expect(first).toBeEmptyDOMElement()
    expect(vi.getTimerCount()).toBe(0)
    act(() => vi.advanceTimersByTime(60000))
    view.rerender(session(second))
    expect(screen.getByLabelText('Elapsed seconds 2')).toBeVisible()
    expect(button('Row 5, column 6: Flagged')).toBeVisible()
    expect(button('Row 5, column 5: Clear')).toBeVisible()
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.getByLabelText('Elapsed seconds 3')).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Solitaire' })).toBeNull()
    fireEvent.click(button('Switch to Solitaire'))
    expect(button('Restore Solitaire')).toBeVisible()
    expect(button('Draw card, 23 remaining')).toBeVisible()
    fireEvent.click(button('Undo'))
    expect(button('Draw card, 24 remaining')).toBeVisible()
    view.unmount()
    expect(second).toBeEmptyDOMElement()
    render(session(second))
    expect(screen.queryByRole('button', { name: /Switch to/ })).toBeNull()
  } finally {
    first.remove()
    second.remove()
  }
})
