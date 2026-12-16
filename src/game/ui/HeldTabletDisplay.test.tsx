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
  expect(screen.getByText(/Objective: Verify crew identity/)).toBeVisible()
  expect(
    screen.getByRole('img', { name: /CRUZ DEL SUR current deck map/ }),
  ).toBeVisible()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('T · Lower tablet')).toBeVisible()
  expect(screen.queryByText(/R ·/)).not.toBeInTheDocument()
  expect(screen.getByText('Arrival deck · Crew Access')).toBeVisible()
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
  expect(
    screen.getByRole('list', { name: 'Mission progress' }).children,
  ).toHaveLength(5)
})
