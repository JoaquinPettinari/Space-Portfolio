import { useEffect } from 'react'
import {
  Activity,
  BatteryFull,
  Check,
  ClipboardList,
  Compass,
  Crosshair,
  MapPin,
  MapPinned,
  Radio,
  Signal,
  Wifi,
  ChevronsRight,
  CircuitBoard,
  Fingerprint,
  Zap,
  Mouse,
  Navigation,
} from 'lucide-react'
import {
  completedObjectiveCount,
  missions,
  type ObjectiveId,
} from '../missions'
import type { ProtocolState } from '../protocol'
import { objectiveStation } from '../interaction/stationHighlight'
import { RELAY_CHANNELS, relayOnline } from '../relay'
import { DeckMap } from './DeckMap'

const objectiveLocations: Partial<Record<ObjectiveId, string>> = {
  crew: 'Arrival deck · Crew Access',
  tactical: 'Bridge · Central tactical table',
  archives: 'Bridge · Port archive console',
  uplink: 'Bridge · Starboard communications',
  dossier: 'Bridge · Personal workstation',
}

function SystemReadout({
  state,
  linked,
}: {
  state: ProtocolState
  linked: boolean
}) {
  const power = state.completed.includes('lighting')
  const verified = state.completed.includes('crew')
  return (
    <div className="held-systems">
      <div className="held-pane">
        <div className="held-tablet-section-label">
          <Activity />
          Ship status
        </div>
        <div className="held-system-row">
          <Zap />
          Power
          <strong data-online={power}>{power ? 'Online' : 'Standby'}</strong>
        </div>
        <div className="held-system-row">
          <Fingerprint />
          Crew ID
          <strong data-online={verified}>
            {verified ? 'Verified' : 'Pending'}
          </strong>
        </div>
        <div className="held-system-row">
          <Radio />
          Comms
          <strong data-online={linked}>{linked ? 'Online' : 'Offline'}</strong>
        </div>
      </div>
      <div className="held-pane held-orbit">
        <small>EXPEDITION</small>
        PAMPA-07
      </div>
      <div className="held-pane">
        <div className="held-tablet-section-label">
          <CircuitBoard />
          Relay
          <span>
            {state.relay.length} / {RELAY_CHANNELS.length}
          </span>
        </div>
        {RELAY_CHANNELS.map((channel) => (
          <div key={channel} className="held-system-row held-channel">
            {channel}
            <span data-online={state.relay.includes(channel)}>
              {state.relay.includes(channel) ? 'Linked' : 'Open'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Read-only mission/map reader: mouse and movement remain owned by FPS input. */
export function HeldTabletDisplay({
  state,
  currentObjective,
  onDisplayReady,
}: {
  state: ProtocolState
  currentObjective: (typeof missions)[number] | null
  onDisplayReady?: () => void
}) {
  useEffect(() => onDisplayReady?.(), [onDisplayReady])
  const completed = completedObjectiveCount(state.completed)
  const linked = relayOnline(state.relay)
  const station = objectiveStation(currentObjective?.id, linked)
  const target = station === 'relay' ? 'relay' : currentObjective?.id
  const paused = state.guidance === 'skipped'
  const location =
    target === 'relay'
      ? 'Bridge entrance · Relay Patch Panel'
      : target && objectiveLocations[target]
  return (
    <section className="held-tablet-display" aria-label="Held mission tablet">
      <header>
        <Compass size={28} aria-hidden="true" />
        <strong>CDS-01</strong>
        <span>Mission assistant</span>
        <small>CRUZ DEL SUR</small>
        <div aria-label="Local link online">
          <Wifi size={20} aria-hidden="true" />
          <Signal size={19} aria-hidden="true" />
          <BatteryFull size={25} aria-hidden="true" />
        </div>
      </header>
      <div className="held-tablet-summary">
        <span>EXPEDITION / PAMPA-07</span>
        Mission progress
        <span className="held-progress" aria-hidden="true">
          {missions.map((mission, index) => (
            <i key={mission.id} data-filled={index < completed} />
          ))}
        </span>
        <strong>
          {completed} / {missions.length}
        </strong>
        <span>{Math.round((completed / missions.length) * 100)}%</span>
      </div>
      <div className="held-tablet-layout">
        <div className="held-objective">
          <Crosshair size={32} aria-hidden="true" />
          <div>
            <small>
              {currentObjective ? 'Current objective' : 'Mission guidance'}
            </small>
            <strong>
              {paused
                ? 'Free exploration · Guidance paused'
                : (currentObjective?.title ?? 'Protocol complete')}
            </strong>
          </div>
        </div>
        <div className="held-pane held-tablet-tasks">
          <div className="held-tablet-section-label">
            <ClipboardList /> Tasks
            <span>01—{String(missions.length).padStart(2, '0')}</span>
          </div>
          <ul aria-label="Mission progress">
            {missions.map((mission, index) => {
              const current = mission.id === currentObjective?.id
              const done = state.completed.includes(mission.id)
              return (
                <li
                  key={mission.id}
                  aria-current={current ? 'step' : undefined}
                  data-current={current}
                  data-complete={done}
                >
                  <span className="held-task-check" aria-hidden="true">
                    {done ? (
                      <Check size={17} />
                    ) : (
                      String(index + 1).padStart(2, '0')
                    )}
                  </span>
                  <div>
                    <strong>{mission.title}</strong>
                    <small>
                      <MapPin size={11} aria-hidden="true" />
                      {current ? location : objectiveLocations[mission.id]}
                    </small>
                  </div>
                  {current && <Radio size={17} aria-hidden="true" />}
                </li>
              )
            })}
          </ul>
        </div>
        <div className="held-pane held-tablet-map">
          <div className="held-tablet-section-label">
            <MapPinned /> Deck map <span>Upper deck</span>
          </div>
          <DeckMap selected={target} />
        </div>
        <SystemReadout state={state} linked={linked} />
      </div>
      <footer>
        <div className="held-pane held-keys">
          <Mouse size={18} aria-hidden="true" />
          WASD · Move / Mouse · Look <strong>T · Lower tablet</strong>
        </div>
        <div className="held-pane held-waypoint">
          <Navigation size={20} aria-hidden="true" />
          <div>
            <small>{location ? 'Next waypoint' : 'Navigation'}</small>
            {location ||
              (paused ? 'Guidance paused' : 'All objectives complete')}
          </div>
          <ChevronsRight size={22} aria-hidden="true" />
        </div>
      </footer>
    </section>
  )
}
