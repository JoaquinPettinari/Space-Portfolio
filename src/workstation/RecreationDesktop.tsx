import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
} from 'react'
import { Minus, Square, PanelsTopLeft, X } from 'lucide-react'
import { Minesweeper } from './Minesweeper'
import { Paint } from './Paint'
import { Solitaire } from './Solitaire'
import {
  DesktopIcon,
  StartMenu,
  RunProgram,
  MyComputer,
  DesktopHelp,
} from './PcTools'
import {
  program,
  programs,
  shortcuts as desktopApps,
  type Program,
  type AppId,
} from './pcPrograms'
import { CommandTerminal } from './CommandTerminal'
import { PhotonTrail, StarPairs } from './DeskGames'
import { SignalPuzzle } from './SignalPuzzle'
import './RecreationDesktop.css'

import { isText, usePcDisk, usePcState } from './usePcState'
import { useDrawings, type readPicture } from './drawings'
import { MyDocuments } from './MyDocuments'

type Task = { id: AppId; minimized: boolean }
function validTasks(v: unknown): v is Task[] {
  return (
    Array.isArray(v) &&
    v.length <= programs.length &&
    v.every(
      (item) =>
        item &&
        programs.some((app) => app.id === item.id) &&
        typeof item.minimized === 'boolean',
    ) &&
    new Set(v.map((t) => t.id)).size === v.length
  )
}
function currentMinute() {
  return Math.floor(Date.now() / 60000)
}
function subscribeClock(refresh: () => void) {
  let timer: number
  function schedule() {
    timer = window.setTimeout(
      () => {
        refresh()
        schedule()
      },
      60000 - (Date.now() % 60000),
    )
  }
  schedule()
  return () => clearTimeout(timer)
}
function Clock() {
  const time = new Date(
    useSyncExternalStore(subscribeClock, currentMinute) * 60000,
  )
  return (
    <time>
      <DesktopIcon id="network" size={20} />
      {time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
    </time>
  )
}

function PcWindow({
  app,
  layer,
  active,
  minimized,
  activate,
  minimize,
  close,
  children,
}: {
  app: Program
  minimized: boolean
  layer: number
  active: boolean
  activate: () => void
  minimize: () => void
  close: () => void
  children: React.ReactNode
}) {
  const frame = useRef<HTMLElement>(null)
  const drag = useRef<{
    x: number
    y: number
    scaleX: number
    scaleY: number
  } | null>(null)
  const [maximized, setMaximized] = usePcState(
    app.id + '.max',
    false,
    (v): v is boolean => typeof v === 'boolean',
  )
  const index = programs.indexOf(app)
  const initialX = Math.round((770 - app.width) / 2) + ((index % 3) - 1) * 18
  const initialY = Math.round((518 - app.height) / 2) + ((index % 3) - 1) * 14
  const [position, setPosition] = usePcState(
    app.id + '.position',
    { x: initialX, y: initialY },
    (v): v is { x: number; y: number } =>
      !!v &&
      typeof v === 'object' &&
      'x' in v &&
      'y' in v &&
      typeof v.x === 'number' &&
      typeof v.y === 'number' &&
      v.x >= 0 &&
      v.x <= 770 - app.width &&
      v.y >= 0 &&
      v.y <= 518 - app.height,
  )
  const toggle = () => setMaximized((v) => !v)
  useEffect(() => {
    if (active && !frame.current?.contains(document.activeElement)) {
      const el = frame.current
      ;(
        el?.querySelector<HTMLElement>(
          'canvas, input, textarea, .pc-game[tabindex], .mine-board button[tabindex="0"], .klondike',
        ) ?? el
      )?.focus({ preventScroll: true })
    }
  }, [active])
  function grab(e: PointerEvent<HTMLElement>) {
    const el = frame.current,
      parent = el?.parentElement
    if (
      !el ||
      !parent ||
      maximized ||
      el.closest('[data-fluid="true"]') ||
      e.button !== 0 ||
      (e.target as HTMLElement).closest('button')
    )
      return
    const box = parent.getBoundingClientRect()
    const scaleX = parent.clientWidth / box.width,
      scaleY = parent.clientHeight / box.height
    drag.current = {
      x: e.clientX * scaleX - el.offsetLeft,
      y: e.clientY * scaleY - el.offsetTop,
      scaleX,
      scaleY,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  return (
    <section
      className="pc-window"
      data-active={active}
      hidden={minimized}
      data-max={maximized}
      ref={frame}
      role="region"
      tabIndex={-1}
      aria-label={app.name}
      onFocus={activate}
      onPointerDown={activate}
      style={{
        left: position.x,
        top: position.y,
        width: app.width,
        height: app.height,
        zIndex: layer,
      }}
    >
      <header
        onPointerDown={grab}
        onLostPointerCapture={() => {
          const el = frame.current
          if (drag.current && el)
            setPosition({ x: el.offsetLeft, y: el.offsetTop })
          drag.current = null
        }}
        onPointerMove={(e) => {
          const d = drag.current,
            el = frame.current,
            p = el?.parentElement
          if (
            !d ||
            !el ||
            !p ||
            !e.currentTarget.hasPointerCapture(e.pointerId)
          )
            return
          el.style.left =
            Math.max(
              0,
              Math.min(
                p.clientWidth - el.offsetWidth,
                e.clientX * d.scaleX - d.x,
              ),
            ) + 'px'
          el.style.top =
            Math.max(
              0,
              Math.min(
                p.clientHeight - el.offsetHeight,
                e.clientY * d.scaleY - d.y,
              ),
            ) + 'px'
        }}
        onDoubleClick={(e) => {
          if (!(e.target as HTMLElement).closest('button')) toggle()
        }}
      >
        <DesktopIcon id={app.id} size={20} />
        <strong>{app.name}</strong>
        <button aria-label={'Minimize ' + app.name} onClick={minimize}>
          <Minus size={15} />
        </button>
        <button
          aria-label={(maximized ? 'Restore ' : 'Maximize ') + app.name}
          onClick={toggle}
        >
          {maximized ? <PanelsTopLeft size={14} /> : <Square size={14} />}
        </button>
        <button
          className="pc-close"
          aria-label={'Close ' + app.name}
          onClick={close}
        >
          <X size={18} />
        </button>
      </header>
      <div className="pc-body">{children}</div>
    </section>
  )
}

export function RecreationDesktop({
  onBrewCoffee,
  onExit,
}: {
  onExit?: () => void
  onBrewCoffee: () => void
}) {
  const disk = usePcDisk()
  const drawings = useDrawings()
  const [picture, setPicture] =
    useState<Awaited<ReturnType<typeof readPicture>>>()
  const [tasks, setTasks] = usePcState<Task[]>('desktop.tasks', [], validTasks)
  const [menu, setMenu] = useState(false)
  const [selected, setSelected] = useState<AppId | null>(null)
  const [note, setNote] = usePcState('desktop.notes', '', isText)
  const shortcuts = useRef(new Map<AppId, HTMLButtonElement>())
  const start = useRef<HTMLButtonElement>(null)
  const top = tasks.filter((t) => !t.minimized).at(-1)?.id
  function launch(app: Program) {
    setMenu(false)
    setSelected(null)
    if (top === app.id) return
    setTasks((prev) => [
      ...prev.filter((t) => t.id !== app.id),
      { id: app.id, minimized: false },
    ])
  }
  function minimize(id?: AppId) {
    setTasks((prev) =>
      prev.map((t) => (!id || t.id === id ? { ...t, minimized: true } : t)),
    )
    if (id) (shortcuts.current.get(id) ?? start.current)?.focus()
  }
  function close(id: AppId) {
    disk?.clearPrefix(id + '.')
    if (id === 'paint') setPicture(undefined)
    setTasks((prev) => prev.filter((t) => t.id !== id))
    ;(shortcuts.current.get(id) ?? start.current)?.focus()
  }
  return (
    <div
      className="recreation-desktop"
      onPointerDown={(e) => {
        if (!(e.target as HTMLElement).closest('.pc-start,.pc-menu'))
          setMenu(false)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !menu) return
        setMenu(false)
        start.current?.focus()
        e.stopPropagation()
        e.preventDefault()
      }}
    >
      <div
        className="pc-surface"
        style={
          drawings.wallpaper
            ? {
                background:
                  'url("' +
                  drawings.wallpaper.png +
                  '") center / cover no-repeat',
              }
            : undefined
        }
        onClick={(e) => {
          if (e.currentTarget === e.target) setSelected(null)
        }}
      >
        <div
          className="pc-shortcuts"
          role="group"
          aria-label="Desktop shortcuts"
        >
          {desktopApps.map((app, i) => (
            <button
              key={app.id}
              className="pc-shortcut"
              data-program={app.id}
              aria-label={app.name}
              ref={(el) => {
                if (el) shortcuts.current.set(app.id, el)
                else shortcuts.current.delete(app.id)
              }}
              aria-pressed={selected === app.id}
              onClick={(e) => {
                if (
                  e.detail === 0 ||
                  ('pointerType' in e.nativeEvent &&
                    e.nativeEvent.pointerType === 'touch')
                )
                  launch(app)
                else setSelected(app.id)
              }}
              onDoubleClick={() => launch(app)}
              onKeyDown={(e) => {
                const rows = Math.ceil(desktopApps.length / 2)
                const other = i < rows ? i + rows : i - rows
                const index =
                  e.key === 'ArrowDown'
                    ? (i + 1) % desktopApps.length
                    : e.key === 'ArrowUp'
                      ? (i + desktopApps.length - 1) % desktopApps.length
                      : e.key === 'ArrowRight' || e.key === 'ArrowLeft'
                        ? other
                        : -1
                const next = desktopApps[index]
                if (!next) return
                e.preventDefault()
                shortcuts.current.get(next.id)?.focus()
                setSelected(next.id)
              }}
            >
              <span className="pc-icon">
                <DesktopIcon id={app.id} size={46} />
              </span>
              <span>{app.name}</span>
            </button>
          ))}
        </div>
        {programs.map((app) => {
          const layer = tasks.findIndex((t) => t.id === app.id)
          if (layer === -1) return null
          return (
            <PcWindow
              key={app.id}
              app={app}
              layer={layer + 1}
              minimized={tasks[layer].minimized}
              active={top === app.id && !menu}
              activate={() => launch(app)}
              minimize={() => minimize(app.id)}
              close={() => close(app.id)}
            >
              {app.id === 'mines' && (
                <Minesweeper active={top === app.id && !menu} />
              )}
              {app.id === 'paint' && (
                <Paint
                  openDrawing={picture}
                  onSaveDrawing={drawings.save}
                  onOpenDocuments={() => launch(program('documents'))}
                />
              )}
              {app.id === 'documents' && (
                <MyDocuments
                  drawings={drawings}
                  open={(file) => {
                    if (file) setPicture(file)
                    launch(program('paint'))
                  }}
                  showDesktop={() => {
                    minimize()
                    start.current?.focus()
                  }}
                />
              )}
              {app.id === 'solitaire' && <Solitaire />}
              {app.id === 'computer' && <MyComputer launch={launch} />}
              {app.id === 'help' && <DesktopHelp />}
              {app.id === 'run' && (
                <RunProgram launch={launch} close={() => close(app.id)} />
              )}
              {app.id === 'command' && (
                <CommandTerminal onBrewCoffee={onBrewCoffee} />
              )}
              {app.id === 'trail' && (
                <PhotonTrail active={top === app.id && !menu} />
              )}
              {app.id === 'pairs' && <StarPairs />}
              {app.id === 'signal' && <SignalPuzzle />}
              {app.id === 'notes' && (
                <textarea
                  className="pc-notes"
                  aria-label="Local note"
                  placeholder="Notes are saved in this browser."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              )}
            </PcWindow>
          )
        })}
      </div>
      <div className="pc-taskbar">
        <button
          className="pc-start"
          ref={start}
          aria-expanded={menu}
          onClick={() => setMenu((v) => !v)}
        >
          <DesktopIcon id="start" size={31} />
          start
        </button>
        {menu && (
          <StartMenu
            launch={launch}
            exit={
              onExit &&
              (() => {
                setMenu(false)
                onExit()
              })
            }
            showDesktop={() => {
              minimize()
              setMenu(false)
              start.current?.focus()
            }}
          />
        )}
        <div className="pc-tasks" data-compact={tasks.length > 4}>
          {programs
            .filter((app) => tasks.some((t) => t.id === app.id))
            .map((app) => (
              <button
                key={app.id}
                aria-pressed={top === app.id}
                title={app.name}
                aria-label={'Switch to ' + app.name}
                onClick={() =>
                  top === app.id ? minimize(app.id) : launch(app)
                }
              >
                <DesktopIcon id={app.id} size={19} />
                <span>{app.name}</span>
              </button>
            ))}
        </div>
        <button
          aria-label="Show desktop"
          title="Show desktop"
          onClick={() => minimize()}
        >
          <DesktopIcon id="computer" size={24} />
        </button>
        <Clock />
      </div>
    </div>
  )
}
