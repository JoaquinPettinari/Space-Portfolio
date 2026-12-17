import { Activity, MapPin, RadioTower, Unplug, Zap } from 'lucide-react'
import { RELAY_CHANNELS, type RelayChannel } from '../relay'

const circuitIcons = { power: Zap, signal: RadioTower, sync: Activity }

export function RelayStatus({
  available,
  connected,
}: {
  available: boolean
  connected: readonly RelayChannel[]
}) {
  return (
    <section className="relay-locked" role="status">
      <h2>
        <Unplug aria-hidden="true" />
        Long-range link offline
      </h2>
      <p>
        {available
          ? 'Reconnect POWER, SIGNAL and SYNC at the Relay Patch Panel.'
          : 'Review the expedition archives first to identify the damaged circuits.'}
      </p>
      <div className="relay-circuits">
        {RELAY_CHANNELS.map((channel) => {
          const online = connected.includes(channel)
          const Icon = circuitIcons[channel]
          return (
            <span key={channel} data-connected={online}>
              <Icon size={25} aria-hidden="true" />
              {channel}
              <b>{online ? 'Connected' : 'Offline'}</b>
            </span>
          )
        })}
      </div>
      <strong>
        {connected.length} / {RELAY_CHANNELS.length} circuits connected
      </strong>
      <p className="relay-location">
        <MapPin size={18} aria-hidden="true" />
        Bridge entrance · Left of the passage, beside the photograph display.
      </p>
    </section>
  )
}
