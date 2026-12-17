import { SquareTerminal, UserRound, Unplug } from 'lucide-react'
import type { ConsoleKind } from '../world/refinedArtAssets'

function RelayDish() {
  return (
    <svg
      viewBox="0 0 36 36"
      width="34"
      height="34"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M8 23 4 33h14l-3-7M6 4C-1 16 11 33 27 26" />
      <ellipse
        cx="16.5"
        cy="15"
        rx="15.6"
        ry="5.6"
        transform="rotate(45 16.5 15)"
      />
      <path d="m16 16 11-11" />
      <circle cx="28" cy="4" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

const stations = {
  computer: { slot: '01', icon: null, subtitle: 'Professional records' },
  communications: {
    slot: '02',
    icon: RelayDish,
    subtitle: null,
  },
  personal: { slot: '03', icon: UserRound, subtitle: 'Crew desktop' },
  arcade: { slot: '04', icon: SquareTerminal, subtitle: 'Local simulation' },
}

export function MonitorBar({
  kind,
  id,
  title,
  relayOnline,
}: {
  kind: ConsoleKind
  id: string
  title: string
  relayOnline?: boolean
}) {
  const { icon: Icon, subtitle } = stations[kind]
  return (
    <header className="desktop-bar monitor-bar">
      <div className="monitor-brand">
        <svg
          viewBox="0 0 48 48"
          width="48"
          height="48"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="16.5"
            stroke="#caf7ff"
            strokeWidth="1.25"
            strokeDasharray="20 6"
            strokeDashoffset="-3"
          />
          <path d="m11 11 13 9 13-9-9 13 9 13-13-9-13 9 9-13z" fill="#98ccd6" />
          <path
            d="M24 1 28 20 47 24 28 28 24 47 20 28 1 24 20 20Z"
            fill="#edffff"
          />
          <path
            d="M24 7V24L21 21Zm17 17H24l3-3ZM24 41V24l3 3ZM7 24h17l-3 3Z"
            fill="#124853"
          />
          <circle cx="24" cy="24" r="2" fill="#00171e" />
        </svg>
        <div>
          CRUZ DEL SUR<small>CDS-01</small>
        </div>
      </div>
      <div className="monitor-title">
        {Icon && <Icon size={32} strokeWidth={1.55} aria-hidden="true" />}
        <div>
          <h1 id={id}>{title}</h1>
          {subtitle && <small>{subtitle}</small>}
        </div>
      </div>
      {kind === 'communications' && relayOnline !== undefined && (
        <span className="monitor-link" data-online={relayOnline}>
          {relayOnline ? (
            <>
              Relay online
              <svg
                width="21"
                height="20"
                viewBox="0 0 21 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 17v-4m5.5 4V9m5.5 8V6m5.5 11V2"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
              </svg>
            </>
          ) : (
            <>
              Relay offline <Unplug size={18} aria-hidden="true" />
            </>
          )}
        </span>
      )}
    </header>
  )
}

export function ReturnKeys({ kind }: { kind: ConsoleKind }) {
  return (
    <>
      <span className="return-keys">
        <kbd>E</kbd> / <kbd>ESC</kbd> Return to station
      </span>
      <div className="monitor-slot">SYS / {stations[kind].slot}</div>
    </>
  )
}
