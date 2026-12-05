import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { TacticalPanel } from './TacticalPanel'
import { initialProtocol } from '../protocol'
import { RELAY_CHANNELS } from '../relay'

it('shows faults and the next destination on every inspection without extra controls', () => {
  const onDiagnostics = vi.fn()
  const protocol = {
    ...initialProtocol(),
    completed: ['crew', 'tactical'] as const,
  }
  const { unmount } = render(
    <TacticalPanel
      protocol={{ ...protocol, completed: [...protocol.completed] }}
      onDiagnostics={onDiagnostics}
    />,
  )
  for (const label of ['Hull stress', 'Comms offline', 'Sensor relay'])
    expect(screen.getByText(label)).toBeVisible()
  expect(screen.getByRole('status')).toHaveTextContent(
    'Review expedition archives',
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Forward port Central Archive',
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  expect(screen.queryByText('Verify crew identity')).not.toBeInTheDocument()
  unmount()
  render(
    <TacticalPanel
      protocol={{ ...protocol, completed: [...protocol.completed] }}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Review expedition archives',
  )
  expect(onDiagnostics).not.toHaveBeenCalled()
})

it('advances guidance without claiming that completing objectives repairs the ship', () => {
  const onDiagnostics = vi.fn()
  const { rerender } = render(
    <TacticalPanel
      protocol={initialProtocol()}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(onDiagnostics).toHaveBeenCalledOnce()
  rerender(
    <TacticalPanel
      protocol={{
        ...initialProtocol(),
        completed: ['crew', 'tactical', 'archives'],
      }}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Restore the communications relay',
  )
  rerender(
    <TacticalPanel
      protocol={{
        ...initialProtocol(),
        completed: ['crew', 'tactical', 'archives'],
        relay: RELAY_CHANNELS,
      }}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Contact Mission Control',
  )
  rerender(
    <TacticalPanel
      protocol={{
        ...initialProtocol(),
        completed: ['crew', 'tactical', 'archives', 'uplink'],
      }}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent('Download crew dossier')
  rerender(
    <TacticalPanel
      protocol={{
        ...initialProtocol(),
        completed: ['crew', 'tactical', 'archives', 'uplink', 'dossier'],
      }}
      onDiagnostics={onDiagnostics}
    />,
  )
  expect(screen.getByRole('status')).toHaveTextContent('pending repair')
})
