import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TerminalPanel } from './TerminalPanel'

it('wraps focus around tabbable controls, excluding inactive desktop icons and honeypot fields', () => {
  render(
    <TerminalPanel title="Test terminal" onClose={() => {}}>
      <button tabIndex={-1}>Inactive icon</button>
      <button>Selected icon</button>
      <input aria-label="Hidden trap" tabIndex={-1} />
    </TerminalPanel>,
  )
  const first = screen.getByRole('button', { name: 'Selected icon' })
  const last = screen.getByRole('button', { name: 'Leave terminal' })
  expect(last).toHaveFocus()
  fireEvent.keyDown(last, { key: 'Tab' })
  expect(first).toHaveFocus()
  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
  expect(last).toHaveFocus()
})

it('keeps the physical terminal accessible, scrollable and explicitly escapable', () => {
  const close = vi.fn()
  render(
    <TerminalPanel
      physical
      monitor="communications"
      title="Earth Communications"
      onClose={close}
    >
      <label>
        Name
        <input />
      </label>
      <button disabled>Unavailable action</button>
    </TerminalPanel>,
  )
  const dialog = screen.getByRole('dialog', { name: 'Earth Communications' })
  expect(dialog).toHaveClass('physical-terminal')
  expect(dialog).toHaveTextContent('SYS / 02')
  expect(dialog).toHaveAccessibleName('Earth Communications')
  expect(dialog.querySelector('.portfolio-content')).toContainElement(
    screen.getByRole('textbox', { name: 'Name' }),
  )
  const exit = screen.getByRole('button', { name: 'Leave terminal' })
  exit.focus()
  fireEvent.keyDown(exit, { key: 'Tab' })
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
  fireEvent.click(exit)
  expect(close).toHaveBeenCalledOnce()
})

it('shows relay availability on the communications monitor only', () => {
  const view = (online: boolean) => (
    <TerminalPanel
      physical
      monitor="communications"
      title="Earth Communications"
      relayOnline={online}
      onClose={vi.fn()}
    >
      <p>Relay</p>
    </TerminalPanel>
  )
  const { rerender } = render(view(false))
  expect(screen.getByText('Relay offline')).toBeVisible()
  rerender(view(true))
  expect(screen.queryByText('Relay offline')).not.toBeInTheDocument()
  expect(screen.getByText('Relay online')).toBeVisible()
  rerender(
    <TerminalPanel
      physical
      monitor="arcade"
      title="Recreation Terminal"
      relayOnline
      onClose={vi.fn()}
    >
      <p>Local simulation</p>
    </TerminalPanel>,
  )
  expect(screen.queryByText('Relay online')).not.toBeInTheDocument()
})
