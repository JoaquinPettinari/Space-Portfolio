import { usePcState, isText } from './usePcState'
import { useState } from 'react'
import { profile } from '../data/portfolio'
import {
  accessories,
  games,
  program,
  programs,
  type AppId,
  type Launch,
  type Program,
} from './pcPrograms'
import icons from './desktop-icons.svg?no-inline'

export function DesktopIcon({
  id,
  size = 34,
}: {
  id: AppId | 'network' | 'start'
  size?: number
}) {
  return (
    <svg width={size} height={size} className="pc-art" aria-hidden="true">
      <use href={icons + '#' + id} />
    </svg>
  )
}

export function StartMenu({
  launch,
  showDesktop,
  exit,
}: {
  launch: Launch
  showDesktop: () => void
  exit?: () => void
}) {
  const [all, setAll] = useState(false)
  function link(app: Program, size: number, description?: string) {
    return (
      <button key={app.id} aria-label={app.name} onClick={() => launch(app)}>
        <DesktopIcon id={app.id} size={size} />
        <span>
          {app.name}
          {description && <small>{description}</small>}
        </span>
      </button>
    )
  }
  return (
    <section className="pc-menu" aria-label="Start menu">
      <header>
        <img src="/images/crew-portrait.webp" alt="" />
        {profile.name}
      </header>
      <div className="pc-favorites">
        {link(program('mines'), 38, 'Classic puzzle')}
        {link(program('solitaire'), 38, 'Klondike')}
        <hr />
        {games
          .filter((app) => app.id !== 'mines' && app.id !== 'solitaire')
          .map((app) => link(app, 32))}
        <hr />
        <button
          className="pc-all"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          All Programs <i />
        </button>
        {all && (
          <div className="pc-all-list" role="group" aria-label="All Programs">
            {programs.filter((p) => p.id !== 'run').map((app) => link(app, 23))}
          </div>
        )}
      </div>
      <div className="pc-places">
        {link(program('computer'), 30)}
        {link(program('documents'), 30)}
        {link(program('paint'), 30)}
        {link(program('notes'), 30)}
        {link(program('command'), 30)}
        <hr />
        {link(program('help'), 28)}
        {link(program('run'), 28)}
      </div>
      <div className="pc-menu-bottom">
        <button onClick={showDesktop}>
          <DesktopIcon id="computer" size={25} />
          Show Desktop
        </button>
        {exit && (
          <button data-capture-pointer onClick={exit}>
            <span className="pc-power" aria-hidden="true">
              ⏻
            </span>{' '}
            Log Off
          </button>
        )}
      </div>
    </section>
  )
}

export function MyComputer({ launch }: { launch: Launch }) {
  return (
    <div className="pc-explorer">
      <div className="pc-address">
        Address{' '}
        <span>
          <DesktopIcon id="computer" size={18} /> My Computer
        </span>
      </div>
      <aside>
        <strong>System Tasks</strong>
        <button onClick={() => launch(program('documents'))}>
          <DesktopIcon id="documents" size={20} />
          My Documents
        </button>
        <button onClick={() => launch(program('help'))}>
          <DesktopIcon id="help" size={20} />
          Get help
        </button>
        <button onClick={() => launch(program('run'))}>
          <DesktopIcon id="run" size={20} />
          Run a program
        </button>
        <strong>Details</strong>
        <p>
          Recreation Terminal
          <br />
          CRUZ DEL SUR
          <br />
          SYS 04
        </p>
      </aside>
      <div>
        {[games, accessories].map((group, i) => (
          <section key={i}>
            <h2>{i === 0 ? 'Games' : 'Accessories'}</h2>
            {group.map((app) => (
              <button key={app.id} onClick={() => launch(app)}>
                <DesktopIcon id={app.id} size={32} />
                {app.name}
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

export function RunProgram({
  launch,
  close,
}: {
  launch: Launch
  close: () => void
}) {
  const [command, setCommand] = usePcState('run.command', '', isText)
  const [error, setError] = useState(false)
  return (
    <form
      className="pc-run"
      onSubmit={(e) => {
        e.preventDefault()
        const name = String(new FormData(e.currentTarget).get('command'))
          .trim()
          .toLowerCase()
          .replace(/\.exe$/, '')
        const target = programs.find(
          (p) => p.command === name || p.name.toLowerCase() === name,
        )
        if (!target || target.id === 'run') {
          setError(true)
          return
        }
        close()
        launch(target)
      }}
    >
      <p>
        <DesktopIcon id="run" size={35} />
        Type a program name to open it on this computer.
      </p>
      <label>
        Open{' '}
        <input
          name="command"
          autoComplete="off"
          placeholder="mspaint, winmine, sol, notepad, cmd..."
          value={command}
          onChange={(e) => {
            setCommand(e.target.value)
            setError(false)
          }}
        />
      </label>
      <div>
        {error && <span role="alert">Program not found.</span>}
        <button type="submit">OK</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  )
}

export function DesktopHelp() {
  return (
    <div className="pc-guide">
      <h2>
        <DesktopIcon id="help" /> Using your desktop
      </h2>
      <p>
        Double-click an icon or select it with the arrow keys and press Enter.
        Double-click a title bar to maximize or restore a window.
      </p>
      <p>
        <b>Minesweeper</b> · Reveal a square with a click. Right-click or press
        F to flag a mine. Each number counts nearby mines.
      </p>
      <p>
        <b>Solitaire</b> · Build down in alternating colors, then move each suit
        from ace to king to the four foundations.
      </p>
      <p>
        <b>Esc</b> or Exit PC keeps windows and games on this browser. × closes
        an app. In Paint, press Ctrl+S to save in My Documents, then select a
        picture to set your wallpaper.
      </p>
    </div>
  )
}
