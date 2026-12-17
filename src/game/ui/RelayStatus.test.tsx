import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { RelayStatus } from './RelayStatus'

it('guides the visitor from the archive to the relay and shows the connected circuits', () => {
  const { rerender } = render(<RelayStatus available={false} connected={[]} />)
  expect(screen.getByRole('status')).toHaveTextContent(
    'Review the expedition archives first',
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    '0 / 3 circuits connected',
  )
  rerender(<RelayStatus available connected={['signal']} />)
  expect(screen.getByRole('status')).toHaveTextContent(
    'Reconnect POWER, SIGNAL and SYNC',
  )
  expect(screen.getByText('signal')).toHaveTextContent('Connected')
  expect(screen.getByText('power')).toHaveTextContent('Offline')
  expect(screen.getByRole('status')).toHaveTextContent(
    '1 / 3 circuits connected',
  )
})
