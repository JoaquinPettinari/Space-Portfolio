import { expect, it } from 'vitest'
import { initialProtocol, protocolReducer } from './protocol'
import { RELAY_CHANNELS, relayAvailable, relayOnline } from './relay'

it('requires archive review before repairing or transmitting, even with guidance skipped', () => {
  for (const guidance of ['pending', 'active', 'skipped'] as const) {
    const state = { ...initialProtocol(), guidance }
    expect(relayAvailable(state.completed)).toBe(false)
    for (const channel of RELAY_CHANNELS)
      expect(protocolReducer(state, { type: 'relay-connect', channel })).toBe(
        state,
      )
    const premature = { ...state, relay: RELAY_CHANNELS }
    for (const outcome of ['accepted', 'skipped'] as const)
      expect(
        protocolReducer(premature, { type: 'transmission', outcome }),
      ).toBe(premature)
  }
})

it.each(['archives', 'diagnostics'] as const)(
  'unlocks repair after the %s archive activity',
  (id) => {
    const reviewed = protocolReducer(initialProtocol(), {
      type: 'activity',
      id,
    })
    expect(relayAvailable(reviewed.completed)).toBe(true)
    expect(
      protocolReducer(reviewed, { type: 'relay-connect', channel: 'power' })
        .relay,
    ).toEqual(['power'])
  },
)

it('gates both transmission outcomes until three distinct circuits are connected', () => {
  let state = protocolReducer(initialProtocol(), {
    type: 'activity',
    id: 'archives',
  })
  for (const channel of RELAY_CHANNELS) {
    expect(relayOnline(state.relay)).toBe(false)
    for (const outcome of ['accepted', 'skipped'] as const)
      expect(protocolReducer(state, { type: 'transmission', outcome })).toBe(
        state,
      )
    state = protocolReducer(state, { type: 'relay-connect', channel })
    expect(protocolReducer(state, { type: 'relay-connect', channel })).toBe(
      state,
    )
  }
  expect(relayOnline(state.relay)).toBe(true)
  expect(state.completed).not.toContain('uplink')
  expect(
    protocolReducer(state, { type: 'transmission', outcome: 'skipped' })
      .completed,
  ).toContain('uplink')
})

it('keeps partial repairs when guidance is skipped and resets them on replay', () => {
  const reviewed = protocolReducer(initialProtocol(), {
    type: 'activity',
    id: 'archives',
  })
  const partial = protocolReducer(reviewed, {
    type: 'relay-connect',
    channel: 'power',
  })
  expect(protocolReducer(partial, { type: 'skip' }).relay).toEqual(['power'])
  expect(protocolReducer(partial, { type: 'replay' }).relay).toEqual([])
})
