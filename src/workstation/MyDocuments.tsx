import { useState } from 'react'
import { Download, Image as Photo, Trash2, RotateCcw } from 'lucide-react'
import { DesktopIcon } from './PcTools'
import { readPicture, type useDrawings, type Picture } from './drawings'
import { paperWidth, paperHeight } from './paintTools'
import './MyDocuments.css'

export function MyDocuments({
  drawings,
  open,
  showDesktop,
}: {
  drawings: ReturnType<typeof useDrawings>
  open: (file?: Awaited<ReturnType<typeof readPicture>>) => void
  showDesktop: () => void
}) {
  const { files, current, select, remove, wallpaper, setBackground } = drawings
  const [deleting, setDeleting] = useState<Picture>()
  const [error, setError] = useState('')
  async function edit(file: Picture) {
    try {
      setError('')
      open(await readPicture(file))
    } catch {
      setError('This picture could not be opened.')
    }
  }
  function apply(name: string) {
    setBackground(name)
    showDesktop()
  }
  return (
    <div className="pc-explorer pc-docs">
      <div className="pc-address">
        Address{' '}
        <span>
          <DesktopIcon id="documents" size={21} />
          My Documents
        </span>
      </div>
      <aside>
        <strong>Picture Tasks</strong>
        {current ? (
          <>
            <button onClick={() => void edit(current)}>
              <DesktopIcon id="paint" size={20} />
              Open in Paint
            </button>
            <button onClick={() => apply(current.name)}>
              <DesktopIcon id="computer" size={20} />
              Set as wallpaper
            </button>
            <a download={current.name} href={current.png}>
              <Download size={17} />
              Download PNG
            </a>
            <button onClick={() => setDeleting(current)}>
              <Trash2 size={17} color="#bd341c" />
              Delete picture
            </button>
          </>
        ) : (
          <button onClick={() => open()}>
            <DesktopIcon id="paint" size={20} />
            Open Paint
          </button>
        )}
        {wallpaper && (
          <button onClick={() => apply('')}>
            <RotateCcw size={17} />
            Restore default
          </button>
        )}
        <strong>Details</strong>
        {current ? (
          <p>
            <b title={current.name}>{current.name}</b>PNG image
            <br />
            {paperWidth} × {paperHeight} pixels
            <br />
            {new Date(current.saved).toLocaleDateString()}{' '}
            {current === wallpaper && <em>Desktop wallpaper</em>}
          </p>
        ) : (
          <p>Pictures saved in Paint appear here.</p>
        )}
      </aside>
      <div className="pc-gallery">
        <h2>
          My Pictures{' '}
          <small>
            {files.length} {files.length === 1 ? 'file' : 'files'}
          </small>
        </h2>
        {error && <p role="alert">{error}</p>}
        {deleting && files.includes(deleting) && (
          <div role="alert" className="pc-delete">
            Delete {deleting.name}?
            {deleting === wallpaper
              ? ' This restores the default wallpaper.'
              : ''}
            <button onClick={() => setDeleting(undefined)}>Cancel</button>
            <button
              onClick={() => {
                remove(deleting)
                setDeleting(undefined)
              }}
            >
              Delete
            </button>
          </div>
        )}
        {current ? (
          <div className="pc-prints">
            {files.map((file) => (
              <button
                key={file.name}
                title={file.name}
                aria-pressed={file === current}
                onClick={(e) => {
                  select(file.name)
                  setDeleting(undefined)
                  if (e.detail === 0) void edit(file)
                }}
                onDoubleClick={() => void edit(file)}
              >
                <img src={file.png} alt="" loading="lazy" />
                <span>{file.name}</span>
                {file === wallpaper && <Photo size={19} aria-hidden="true" />}
              </button>
            ))}
          </div>
        ) : (
          <div className="pc-empty">
            <DesktopIcon id="documents" size={74} />
            <b>Your picture folder is empty</b>
            <p>Draw in Paint and press Ctrl+S to save a picture here.</p>
            <button onClick={() => open()}>
              <DesktopIcon id="paint" size={22} />
              Open Paint
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
