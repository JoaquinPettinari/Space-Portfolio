import type { ObjectiveId } from './missions'

export const RELAY_CHANNELS = ['power', 'signal', 'sync'] as const
export type RelayChannel = (typeof RELAY_CHANNELS)[number]

export function relayAvailable(completed: readonly ObjectiveId[]) {
  return completed.includes('archives')
}

export function relayOnline(connected: readonly RelayChannel[]) {
  return RELAY_CHANNELS.every((channel) => connected.includes(channel))
}

export function connectRelay(
  connected: readonly RelayChannel[],
  channel: RelayChannel,
): readonly RelayChannel[] {
  return connected.includes(channel) ? connected : [...connected, channel]
}
