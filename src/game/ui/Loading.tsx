import { Compass } from 'lucide-react'
import './Loading.css'

export type Preparation =
  'Flight systems' | 'Cabin interior' | 'Lighting and displays'

export function Loading({
  status = 'Loading station…',
  stage,
}: {
  status?: string
  stage?: Preparation
}) {
  return (
    <div className="arrival-load" role="status">
      <div className="arrival-load__identity">
        <Compass size={30} strokeWidth={1.5} aria-hidden="true" />
        <span>CDS-01</span>
        <span>PAMPA-07</span>
      </div>
      <div className="arrival-load__footer">
        <div>
          <span className="arrival-load__label">EXPEDITION</span>
          <strong>CRUZ DEL SUR</strong>
        </div>
        <div className="arrival-load__activity">
          <span>{status}</span>
          {stage && <small>{stage}</small>}
          <div aria-hidden="true" />
        </div>
      </div>
    </div>
  )
}
