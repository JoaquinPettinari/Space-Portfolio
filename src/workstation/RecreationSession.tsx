import {
  Activity,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { RecreationDesktop } from './RecreationDesktop'

import { PcDisk, openPcDisk } from './pcDisk'
import { PcDiskContext } from './usePcState'

function DiskNotice({ disk }: { disk: PcDisk }) {
  const persistent = useSyncExternalStore(disk.subscribe, disk.persistent)
  return persistent ? null : (
    <div role="status" className="pc-disk-warning">
      Storage unavailable · Changes last only until reload. Use Save PNG for a
      copy.
    </div>
  )
}

/** Drei replaces its HTML root each visit. Keep the portal target stable so
 * React preserves the actual windows, undo stacks and canvas between visits.
 * A hidden Activity disconnects effects, including timers and listeners. */
export function RecreationSession({
  screen,
  onExit,
  onBrewCoffee,
}: {
  screen: HTMLDivElement | null
  onExit: () => void
  onBrewCoffee: () => void
}) {
  const [host] = useState(() => document.createElement('div'))
  const [disk, setDisk] = useState<PcDisk | null>(() =>
    'indexedDB' in window ? null : new PcDisk(),
  )
  const enabled = !!screen || !!disk
  useEffect(() => {
    if (!enabled || !('indexedDB' in window)) return
    let current: PcDisk | undefined
    let disposed = false
    void openPcDisk().then((opened) => {
      if (disposed) {
        opened.close()
        return
      }
      current = opened
      setDisk(opened)
    })
    return () => {
      disposed = true
      current?.close()
    }
  }, [enabled])
  useLayoutEffect(() => {
    if (!screen) return
    screen.appendChild(host)
    return () => host.remove()
  }, [host, screen])
  return createPortal(
    <Activity mode={screen ? 'visible' : 'hidden'}>
      {disk ? (
        <PcDiskContext.Provider value={disk}>
          <RecreationDesktop onExit={onExit} onBrewCoffee={onBrewCoffee} />
          <DiskNotice disk={disk} />
        </PcDiskContext.Provider>
      ) : (
        <div className="recreation-desktop" role="status">
          Opening desktop…
        </div>
      )}
    </Activity>,
    host,
  )
}
