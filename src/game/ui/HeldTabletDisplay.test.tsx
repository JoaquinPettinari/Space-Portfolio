import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { HeldTabletDisplay } from './HeldTabletDisplay'
import { getCurrentObjective, type ProtocolState } from '../protocol'

it('shows real objectives, completed state and current room map without stealing keyboard input', () => {
  const state: ProtocolState = {
    relay: [],
    version: 1,
    completed: ['lighting', 'tablet'],
    guidance: 'active',
  }
  render(
    <HeldTabletDisplay
      state={state}
      currentObjective={getCurrentObjective(state)}
    />,
  )
  expect(screen.getByText('0 / 5')).toBeVisible()
  expect(
    document.querySelectorAll('.held-progress i[data-filled="true"]'),
  ).toHaveLength(0)
  expect(screen.getByText('Current objective').parentElement).toHaveTextContent(
    'Verify crew identity',
  )
  expect(
    screen.getByRole('img', { name: /CRUZ DEL SUR current deck map/ }),
  ).toBeVisible()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('T · Lower tablet')).toBeVisible()
  expect(screen.queryByText(/R ·/)).not.toBeInTheDocument()
  expect(screen.getAllByText('Arrival deck · Crew Access')).toHaveLength(2)
  expect(screen.getByText('Bridge · Port archive console')).toBeVisible()
  expect(screen.getByText('Bridge · Starboard communications')).toBeVisible()
  expect(screen.getByText('Bridge · Personal workstation')).toBeVisible()
  expect(screen.queryByText(/Arrival systems online/)).not.toBeInTheDocument()
})

it('counts only completed missions in the tablet segments', () => {
  const state: ProtocolState = {
    version: 1,
    completed: ['lighting', 'tablet', 'crew', 'tactical'],
    guidance: 'active',
    relay: [],
  }
  const { container } = render(
    <HeldTabletDisplay
      state={state}
      currentObjective={getCurrentObjective(state)}
    />,
  )
  expect(screen.getByText('2 / 5')).toBeVisible()
  expect(
    container.querySelectorAll('.held-progress i[data-filled="true"]'),
  ).toHaveLength(2)
  expect(screen.getByText('ARCHIVE')).toHaveAttribute('fill', '#ffbd56')
})

it('keeps completed objectives visible when guidance is skipped', () => {
  render(
    <HeldTabletDisplay
      state={{
        version: 1,
        completed: ['tablet'],
        guidance: 'skipped',
        relay: [],
      }}
      currentObjective={null}
    />,
  )
  expect(screen.getByText('Free exploration · Guidance paused')).toBeVisible()
  expect(document.querySelector('.held-map-target')).toBeNull()
  expect(document.querySelector('[aria-current="step"]')).toBeNull()
  expect(
    screen.getByRole('list', { name: 'Mission progress' }).children,
  ).toHaveLength(5)
})

it('points at the relay until all three channels are online, then at communications', () => {
  const state: ProtocolState = {
    version: 1,
    completed: ['lighting', 'crew', 'tactical', 'archives'],
    guidance: 'active',
    relay: ['power', 'signal'],
  }
  const { rerender } = render(
    <HeldTabletDisplay
      state={state}
      currentObjective={getCurrentObjective(state)}
    />,
  )
  expect(screen.getByText('RELAY')).toHaveAttribute('fill', '#ffbd56')
  expect(screen.getByText('Next waypoint').parentElement).toHaveTextContent(
    'Relay Patch Panel',
  )
  expect(screen.getByText('2 / 3')).toBeVisible()
  const connected: ProtocolState = { ...state, relay: [...state.relay, 'sync'] }
  rerender(
    <HeldTabletDisplay
      state={connected}
      currentObjective={getCurrentObjective(connected)}
    />,
  )
  expect(screen.getByText('COMMS')).toHaveAttribute('fill', '#ffbd56')
  expect(screen.getByText('Next waypoint').parentElement).toHaveTextContent(
    'Starboard communications',
  )
  expect(screen.getByText('3 / 3')).toBeVisible()
})

it('keeps the deck visible without a false destination when all five tasks are done', () => {
  const state: ProtocolState = {
    version: 1,
    completed: [
      'lighting',
      'crew',
      'tactical',
      'archives',
      'uplink',
      'dossier',
    ],
    relay: ['power', 'signal', 'sync'],
    guidance: 'active',
  }
  const { container } = render(
    <HeldTabletDisplay
      state={state}
      currentObjective={getCurrentObjective(state)}
    />,
  )
  expect(screen.getByText('Protocol complete')).toBeVisible()
  expect(screen.getByText('100%')).toBeVisible()
  expect(screen.getByRole('img', { name: /current deck map/ })).toBeVisible()
  expect(container.querySelector('.held-map-target')).toBeNull()
  expect(screen.queryByText('Next waypoint')).toBeNull()
})
