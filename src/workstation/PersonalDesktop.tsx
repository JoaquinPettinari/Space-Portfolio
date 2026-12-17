import { crewDossier } from '../data/documents'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { profile, projects } from '../data/portfolio'
import { projectImages } from '../data/projectImages'
import { CommandTerminal } from './CommandTerminal'
import './PersonalDesktop.css'
import {
  FileUser,
  Images,
  SlidersHorizontal,
  SquareTerminal,
  X,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  FileDown,
  ExternalLink,
  MapPin,
} from 'lucide-react'

const applications = [
  { id: 'dossier', title: 'Crew Dossier.pdf', label: 'CV', icon: FileUser },
  { id: 'gallery', title: 'Project Gallery', label: 'FILES', icon: Images },
  {
    id: 'settings',
    title: 'Station Settings',
    label: 'SETTINGS',
    icon: SlidersHorizontal,
  },
  {
    id: 'command',
    title: 'Command Terminal',
    label: 'TERMINAL',
    icon: SquareTerminal,
  },
] as const
type Application = (typeof applications)[number]['id']
const gallery = projects.flatMap((project) =>
  (projectImages[project.id] ?? []).map((image) => ({
    ...image,
    project: project.title,
  })),
)

/** Desktop applications remain available independently of protocol progress. */
export function PersonalDesktop({
  onDossier,
  onBrewCoffee,
  touch = false,
}: {
  onDossier: () => void
  onBrewCoffee?: () => void
  touch?: boolean
}) {
  const titleId = useId()
  const [application, setApplication] = useState<Application | null>(null)
  const [selected, setSelected] = useState(0)
  const [imageIndex, setImageIndex] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const [wallpaper, setWallpaper] = useState('Earth')
  const [skipped, setSkipped] = useState(false)
  const icons = useRef<(HTMLButtonElement | null)[]>([])
  const close = useRef<HTMLButtonElement>(null)
  const active = applications.find((item) => item.id === application)
  const image = gallery[imageIndex]
  useEffect(() => {
    if (application) close.current?.focus()
  }, [application])
  const closeApplication = () => {
    setExpanded(false)
    setApplication(null)
    icons.current[selected]?.focus()
  }
  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: number
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
      next = (selected + 1) % applications.length
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
      next = (selected + applications.length - 1) % applications.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = applications.length - 1
    else return
    event.preventDefault()
    setSelected(next)
    icons.current[next]?.focus()
  }

  return (
    <div
      data-expanded={expanded}
      data-wallpaper={wallpaper}
      className={`personal-desktop${active ? ' personal-desktop--active' : ''}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && application) {
          event.preventDefault()
          event.stopPropagation()
          closeApplication()
        }
      }}
    >
      <div className="personal-home-profile" hidden={!!active}>
        <div className="personal-photo">
          <img src="/images/crew-portrait.webp" alt={profile.name} />
        </div>
        <div>
          <p className="eyebrow">
            <BadgeCheck size={16} aria-hidden="true" /> Crew profile
          </p>
          <h2>{profile.name}</h2>
          <p>{profile.role}</p>
          <small>
            <MapPin size={15} aria-hidden="true" />
            {profile.location}
          </small>
        </div>
      </div>
      <div
        className="personal-desktop-icons"
        hidden={expanded}
        role="toolbar"
        aria-label="Desktop applications"
        onKeyDown={navigate}
      >
        {applications.map((item, index) => (
          <button
            key={item.id}
            data-app={item.id}
            ref={(element) => {
              icons.current[index] = element
            }}
            type="button"
            aria-label={item.title}
            tabIndex={selected === index ? 0 : -1}
            aria-pressed={application === item.id}
            onFocus={() => setSelected(index)}
            onClick={() => {
              setSelected(index)
              setApplication(item.id)
            }}
          >
            <item.icon
              className="personal-app-icon"
              size={40}
              strokeWidth={1.25}
              aria-hidden="true"
            />
            <strong>{item.label}</strong>
            {!active && <small>{item.title}</small>}
          </button>
        ))}
      </div>
      <p className="personal-desktop-help">
        <kbd>←</kbd>
        <kbd>→</kbd> Select <kbd>Enter</kbd> Open app
      </p>
      {active && (
        <section className="personal-desktop-window" aria-labelledby={titleId}>
          <header>
            <h2 id={titleId}>
              <active.icon size={23} aria-hidden="true" />
              {active.title}
            </h2>
            <button
              type="button"
              aria-label={expanded ? 'Restore window' : 'Expand window'}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button
              ref={close}
              type="button"
              onClick={closeApplication}
              aria-label={`Close ${active.title}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          {application === 'dossier' && (
            <div className="personal-desktop-document dossier-document">
              <img src="/images/crew-dossier.webp" alt="" />
              <p>
                <strong>{profile.name}</strong> {profile.role}
              </p>
              <a href={crewDossier.href} download onClick={onDossier}>
                <FileDown size={19} aria-hidden="true" />
                Download CV (PDF)
              </a>
              <a
                href={crewDossier.href}
                target="_blank"
                rel="noreferrer"
                onClick={onDossier}
              >
                <ExternalLink size={18} aria-hidden="true" />
                Open CV in a new tab
              </a>
              <button
                type="button"
                disabled={skipped}
                onClick={() => {
                  setSkipped(true)
                  close.current?.focus({ preventScroll: true })
                  onDossier()
                }}
              >
                Skip dossier objective
              </button>
              {skipped && (
                <p role="status">
                  Dossier objective skipped. The CV remains available above.
                </p>
              )}
            </div>
          )}
          {application === 'gallery' && image && (
            <div className="personal-desktop-gallery">
              <p>{image.project} · Project gallery</p>
              <figure>
                <div
                  className="personal-image-inspection"
                  tabIndex={0}
                  role="region"
                  aria-label="Project image inspection. Scroll to inspect enlarged image."
                >
                  <img
                    src={image.src}
                    width={image.width}
                    height={image.height}
                    alt={image.alt}
                    style={{
                      width: `${zoom * 100}%`,
                      height: `${zoom * 100}%`,
                    }}
                  />
                </div>
                <figcaption>
                  {image.project} — {image.caption}
                </figcaption>
              </figure>
              <div
                className="personal-desktop-gallery-controls"
                aria-label="Image zoom"
              >
                <button
                  type="button"
                  aria-disabled={zoom === 1}
                  onClick={() => setZoom((value) => Math.max(1, value - 0.5))}
                >
                  <ZoomOut size={16} aria-hidden="true" />
                  Zoom out
                </button>
                <span aria-live="polite">{zoom * 100}%</span>
                <button
                  type="button"
                  aria-disabled={zoom === 3}
                  onClick={() => setZoom((value) => Math.min(3, value + 0.5))}
                >
                  <ZoomIn size={16} aria-hidden="true" />
                  Zoom in
                </button>
                <button type="button" onClick={() => setZoom(1)}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Reset zoom
                </button>
              </div>
              <div className="personal-desktop-gallery-controls">
                <button
                  type="button"
                  disabled={imageIndex === 0}
                  onClick={() => {
                    setImageIndex((index) => index - 1)
                    setZoom(1)
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Previous image
                </button>
                <span role="status">
                  {imageIndex + 1} / {gallery.length}
                </span>
                <button
                  type="button"
                  disabled={imageIndex === gallery.length - 1}
                  onClick={() => {
                    setImageIndex((index) => index + 1)
                    setZoom(1)
                  }}
                >
                  Next image
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          {application === 'command' && (
            <CommandTerminal onBrewCoffee={onBrewCoffee} />
          )}
          {application === 'settings' && (
            <div className="station-settings">
              <div
                className="wallpaper-options"
                role="group"
                aria-label="Desktop wallpaper"
              >
                <h3>Wallpaper</h3>
                {['Earth', 'Deep space'].map((option) => (
                  <button
                    key={option}
                    aria-pressed={wallpaper === option}
                    onClick={() => setWallpaper(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <h3>Controls</h3>
              <dl className="station-keymap">
                {Object.entries(
                  touch
                    ? {
                        'Left stick': 'Move',
                        Swipe: 'Look',
                        'Up arrow': 'Jump',
                        'Tap station name': 'Interact',
                        'Tablet icon': 'Missions',
                      }
                    : {
                        WASD: 'Move',
                        Mouse: 'Look',
                        Space: 'Jump',
                        E: 'Interact',
                        T: 'Tablet',
                      },
                ).map(([key, action]) => (
                  <div key={key}>
                    <dt>
                      <kbd>{key}</kbd>
                    </dt>
                    <dd>{action}</dd>
                  </div>
                ))}
              </dl>
              <h3>Comfort and accessibility</h3>
              <p>
                Reduced motion follows your device's accessibility preference.
                Enable reduced motion in your operating system to shorten
                transitions and stop ambient movement.
              </p>
              <p>
                {touch
                  ? 'Tap Exit, then tap the pause button at the top right.'
                  : 'Return to exploration, then press Escape to open the pause menu.'}{' '}
                Choose Read without 3D for all professional information without
                gameplay. Quick Portfolio Access opens the Central Archive
                inside the station.
              </p>
              <p>
                Sound is optional. You can turn it on in the pause menu. Mission
                subtitles remain available without sound.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
