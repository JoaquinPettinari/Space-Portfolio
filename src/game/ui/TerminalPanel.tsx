import { trapDialogFocus } from './dialogFocus'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import './Computer.css'
import { Compass } from 'lucide-react'
import { MonitorBar, ReturnKeys } from './MonitorBar'
import type { ConsoleKind } from '../world/refinedArtAssets'

/** Shared DOM shell for station terminals; game owns Escape and capture. */
export function TerminalPanel({
  title,
  onClose,
  children,
  physical = false,
  subtitle,
  monitor,
  relayOnline,
  headerAside,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  physical?: boolean
  subtitle?: ReactNode
  monitor?: Exclude<ConsoleKind, 'computer'>
  relayOnline?: boolean
  headerAside?: ReactNode
}) {
  const id = useId()
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    close.current?.focus({ preventScroll: true })
  }, [])
  return (
    <section
      className={
        physical ? 'computer physical-archive physical-terminal' : 'computer'
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      onKeyDown={trapDialogFocus}
    >
      <div className="monitor-bezel">
        <div className="desktop">
          {monitor === 'arcade' ? (
            <h1 className="pc-sr-title" id={id}>
              {title}
            </h1>
          ) : monitor ? (
            <MonitorBar
              kind={monitor}
              id={id}
              title={title}
              relayOnline={relayOnline}
            />
          ) : (
            <header className="desktop-bar">
              <span className="terminal-brand">
                <Compass size={34} aria-hidden="true" />
                <span>
                  <strong>CRUZ DEL SUR</strong>
                  <small>CDS-01</small>
                </span>
              </span>
              <h1 id={id}>{title}</h1>
              {headerAside}
            </header>
          )}
          <div className="desktop-content portfolio-content">{children}</div>
          {subtitle}
          <footer className="desktop-footer">
            {monitor === 'arcade' ? null : monitor ? (
              <ReturnKeys kind={monitor} />
            ) : (
              <span>E / ESC · Return to station</span>
            )}
            <button ref={close} data-capture-pointer onClick={onClose}>
              {monitor === 'arcade' ? 'Exit PC' : 'Leave terminal'}
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
