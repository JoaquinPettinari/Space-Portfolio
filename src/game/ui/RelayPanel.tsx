import { RELAY_CHANNELS, relayOnline, type RelayChannel } from '../relay'
import './RelayPanel.css'
import { useEffect, useRef } from 'react'

/** Instructions only: the interactive panel and cables remain scene meshes. */
export function RelayPanel({
  connected,
  available,
  onConnect,
  onClose,
}: {
  connected: readonly RelayChannel[]
  available: boolean
  onConnect: (channel: RelayChannel) => void
  onClose: () => void
}) {
  const online = relayOnline(connected)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
  }, [])
  return (
    <section
      className="relay-assistance"
      role="dialog"
      aria-label="Relay Patch Panel"
    >
      <div role="status" aria-live="polite">
        <strong className={online ? 'relay-online' : 'relay-offline'}>
          {online ? 'ONLINE' : 'OFFLINE'}
        </strong>
        <span>{connected.length} / 3 circuits connected</span>
        <p>
          {!available
            ? 'Review the expedition archives first to identify the damaged circuits.'
            : online
              ? 'Link restored. Continue to the communications computer.'
              : 'Drag each plug from the left to its matching socket on the right.'}
        </p>
      </div>
      {available && !online && (
        <details className="relay-keyboard">
          <summary>Keyboard controls</summary>
          {RELAY_CHANNELS.map((channel) => (
            <button
              key={channel}
              disabled={connected.includes(channel)}
              onClick={() => onConnect(channel)}
            >
              Connect {channel.toUpperCase()}
            </button>
          ))}
        </details>
      )}
      <button
        ref={close}
        data-capture-pointer
        onClick={onClose}
        aria-label="Leave terminal"
      >
        Esc · Back
      </button>
    </section>
  )
}
