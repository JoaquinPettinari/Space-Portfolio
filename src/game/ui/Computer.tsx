import { trapDialogFocus } from './dialogFocus'
import { useEffect, useRef, type ReactNode } from 'react'
import { PortfolioContent } from '../../portfolio/PortfolioContent'
import type { MissionId } from '../missions'
import './Computer.css'
import '../../portfolio/ArchiveOverview.css'
import { MonitorBar, ReturnKeys } from './MonitorBar'

export function Computer({
  onClose,
  onMissionComplete,
  onDisplayReady,
  subtitle,
}: {
  onClose: () => void
  onMissionComplete?: (id: MissionId) => void
  onDisplayReady?: () => void
  subtitle?: ReactNode
}) {
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
    onDisplayReady?.()
  }, [onDisplayReady])

  return (
    <section
      className="computer physical-archive central-archive"
      role="dialog"
      aria-modal="true"
      aria-labelledby="computer-title"
      onKeyDown={trapDialogFocus}
    >
      <div className="monitor-bezel">
        <div className="desktop">
          <MonitorBar
            kind="computer"
            id="computer-title"
            title="Central Archive"
          />
          <PortfolioContent physical onActivity={onMissionComplete} />
          {subtitle}
          <footer className="desktop-footer">
            <ReturnKeys kind="computer" />
            <button ref={close} data-capture-pointer onClick={onClose}>
              Exit computer
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
