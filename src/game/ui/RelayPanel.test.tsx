import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { RelayPanel } from './RelayPanel'

it('explains archive prerequisite and exposes no connect action before it', () => {
  render(
    <RelayPanel
      connected={[]}
      available={false}
      onConnect={vi.fn()}
      onClose={vi.fn()}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Review the expedition archives first',
  )
  expect(screen.queryByText('Keyboard controls')).not.toBeInTheDocument()
})
it('provides a keyboard equivalent and prevents reconnecting completed circuits', () => {
  const connect = vi.fn()
  render(
    <RelayPanel
      connected={['power']}
      available
      onConnect={connect}
      onClose={vi.fn()}
    />,
  )
  fireEvent.click(screen.getByText('Keyboard controls'))
  expect(screen.getByRole('button', { name: 'Connect POWER' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Connect SIGNAL' }))
  expect(connect).toHaveBeenCalledWith('signal')
  expect(screen.getByRole('status')).toHaveTextContent('1 / 3')
})
