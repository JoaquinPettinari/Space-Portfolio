import { useEffect } from 'react'
import { TriangleAlert, RadioTower, Radar, FolderOpen } from 'lucide-react'
import { getTacticalGuidance } from '../missions'
import type { ProtocolState } from '../protocol'
import { relayOnline } from '../relay'
import './TacticalPanel.css'

const issues = [
  { label: 'Hull stress', Icon: TriangleAlert, severity: 'critical' },
  { label: 'Comms offline', Icon: RadioTower, severity: 'critical' },
  { label: 'Sensor relay', Icon: Radar, severity: 'warning' },
] as const

export function TacticalPanel({
  protocol,
  onDiagnostics,
}: {
  protocol: ProtocolState
  onDiagnostics: () => void
}) {
  const online = relayOnline(protocol.relay)
  const next = getTacticalGuidance(protocol.completed, online)
  const inspected = protocol.completed.includes('tactical')
  useEffect(() => {
    if (!inspected) onDiagnostics()
  }, [inspected, onDiagnostics])
  return (
    <div className="tactical-console">
      <aside
        className="tactical-card tactical-findings"
        aria-label="Ship status"
      >
        <h2>Ship status</h2>
        <ul className="tactical-issues">
          {issues.map(({ label, Icon, severity }) => (
            <li className={`tactical-issue ${severity}`} key={label}>
              <Icon aria-hidden="true" />
              <span>
                {label === 'Comms offline' && online ? 'Comms online' : label}
              </span>
              <span className="tactical-status-mark" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </aside>
      <div className="tactical-model-caption" aria-label="Vessel hologram">
        <div className="tactical-projection" aria-hidden="true" />
      </div>
      <aside
        className="tactical-card tactical-overview"
        aria-label="Damage overview"
      >
        <h2>Damage overview</h2>
        <p>Multiple damage points detected across the hull.</p>
        <div className="tactical-destination" role="status">
          <FolderOpen aria-hidden="true" />
          <div>
            <strong>{next ? next.title : 'Report complete'}</strong>
            <p>
              {next
                ? (next.inspectionHint ?? next.action)
                : 'All available steps are complete. The reported faults remain pending repair; you can revisit the Central Archive for details.'}
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}
