import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TouchScreen } from './TouchScreen'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each(['arcade', 'personal'] as const)(
  'switches between fluid and native %s without remounting and keeps the exit available',
  (kind) => {
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect = disconnect
      },
    )
    const close = vi.fn()
    const view = render(
      <TouchScreen kind={kind} onClose={close}>
        <input aria-label="Note" />
      </TouchScreen>,
    )
    const note = screen.getByLabelText('Note')
    const desktop = note.closest('[data-fluid]')
    expect(desktop).toHaveAttribute('data-fluid', 'true')
    fireEvent.change(note, { target: { value: 'CDS' } })
    fireEvent.click(screen.getByRole('button', { name: 'Actual size' }))
    expect(desktop).toHaveAttribute('data-fluid', 'false')
    expect(screen.getByLabelText('Note')).toHaveValue('CDS')
    fireEvent.click(screen.getByRole('button', { name: 'Fit screen' }))
    expect(desktop).toHaveAttribute('data-fluid', 'true')
    expect(screen.getByLabelText('Note')).toBe(note)
    fireEvent.click(screen.getByRole('button', { name: 'Exit' }))
    expect(close).toHaveBeenCalledOnce()
    view.unmount()
    expect(disconnect).toHaveBeenCalledOnce()
  },
)

it('keeps forms in the native viewport without desktop zoom controls', () => {
  render(
    <TouchScreen kind="communications" onClose={vi.fn()}>
      <textarea aria-label="Message" />
    </TouchScreen>,
  )
  expect(screen.getByLabelText('Message')).toBeVisible()
  expect(screen.queryByRole('button')).toBeNull()
})
