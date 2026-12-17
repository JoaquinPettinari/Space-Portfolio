import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Maximize, ZoomIn, LogOut } from 'lucide-react'
import './TouchScreen.css'
import '../../workstation/PocketDesktop.css'
import '../../workstation/PocketPersonal.css'

export type TouchScreenProps = {
  kind: 'personal' | 'arcade' | 'computer' | 'communications' | 'navigation'
  children: ReactNode
  onClose: () => void
}

// Paint, card layouts and window drag use a shared 770 × 560 desktop. Preserve
// its coordinates in the native-resolution, pannable view.
const width = 770
const height = 560

export function TouchScreen({ kind, children, onClose }: TouchScreenProps) {
  const [actual, setActual] = useState(false)
  const [compact, setCompact] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    const resize = () =>
      setCompact(element.clientWidth < width || element.clientHeight < height)
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [kind])
  if (kind !== 'personal' && kind !== 'arcade')
    return <div className="touch-screen">{children}</div>
  const fluid = !actual && compact
  return (
    <div className="touch-screen touch-workstation" data-fluid={fluid}>
      <div className="touch-monitor-tools">
        {compact && (
          <button type="button" onClick={() => setActual(!actual)}>
            {actual ? (
              <>
                <Maximize size={18} /> Fit screen
              </>
            ) : (
              <>
                <ZoomIn size={18} /> Actual size
              </>
            )}
          </button>
        )}
        <button type="button" data-capture-pointer onClick={onClose}>
          <LogOut size={18} />
          Exit
        </button>
      </div>
      <div className="touch-monitor-scroll" ref={viewport}>
        <div style={fluid ? undefined : { width, height }}>{children}</div>
      </div>
    </div>
  )
}
