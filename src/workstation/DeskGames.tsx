import { useEffect, useState, useRef } from 'react'
import {
  Atom,
  Eclipse,
  Moon,
  Rocket,
  Satellite,
  Sun,
  RotateCcw,
  Trophy,
  Play,
  Pause,
  Orbit,
  Star,
} from 'lucide-react'

import { advanceTrail, directions, initial, size } from './photonTrail'
import { usePcState } from './usePcState'

const symbols = [Rocket, Moon, Satellite, Atom, Eclipse, Sun, Orbit, Star]
const names = [
  'Rocket',
  'Moon',
  'Satellite',
  'Atom',
  'Eclipse',
  'Sun',
  'Orbit',
  'Star',
]
const deckSize = 2 * symbols.length
function shufflePairs() {
  const deck = Array.from({ length: deckSize }, (_, i) => i % symbols.length)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

function indices(value: unknown, limit: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= limit &&
    value.every((i) => isCount(i) && i < limit) &&
    new Set(value).size === value.length
  )
}

function isDeck(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === deckSize &&
    symbols.every((_, i) => value.filter((card) => card === i).length === 2)
  )
}

export function StarPairs() {
  const [deck, setDeck] = usePcState('pairs.deck', shufflePairs, isDeck)
  const [found, setFound] = usePcState<number[]>(
    'pairs.found',
    [],
    (value): value is number[] => indices(value, symbols.length),
  )
  const [flipped, setFlipped] = usePcState<number[]>(
    'pairs.flipped',
    [],
    (value): value is number[] =>
      indices(value, deck.length) &&
      value.length <= 2 &&
      value.every((i) => !found.includes(deck[i])),
  )
  const [turns, setTurns] = usePcState('pairs.turns', 0, isCount)
  const won = found.length === symbols.length
  function flip(i: number, button: HTMLButtonElement) {
    if (found.includes(deck[i]) || (flipped.length === 1 && flipped[0] === i))
      return
    if (flipped.length !== 1) {
      setFlipped([i])
      return
    }
    setTurns(turns + 1)
    if (deck[flipped[0]] === deck[i]) {
      button.closest<HTMLElement>('.pc-window')?.focus({ preventScroll: true })
      setFound([...found, deck[i]])
      setFlipped([])
    } else setFlipped([flipped[0], i])
  }
  return (
    <div className="pc-game">
      <div className="pair-grid">
        {deck.map((symbol, i) => {
          const matched = found.includes(symbol)
          const open = matched || flipped.includes(i)
          const Icon = open ? symbols[symbol] : Star
          return (
            <button
              type="button"
              key={i}
              aria-label={`Card ${i + 1}: ${open ? names[symbol] : 'Hidden'}`}
              aria-pressed={open}
              disabled={matched}
              onClick={(e) => flip(i, e.currentTarget)}
            >
              <Icon aria-hidden="true" size={open ? 30 : 22} />
            </button>
          )
        })}
      </div>
      <div>
        <h2>Star Pairs</h2>
        <p>Reveal two cards at a time. Match all eight pairs.</p>
        <p role="status">
          {won ? (
            <>
              <Trophy size={18} /> All pairs found!
            </>
          ) : (
            `${found.length} / 8 pairs`
          )}
          <br />
          Turns · {turns}
        </p>
        <button
          onClick={() => {
            setDeck(shufflePairs())
            setFound([])
            setFlipped([])
            setTurns(0)
          }}
        >
          <RotateCcw size={16} /> New game
        </button>
      </div>
    </div>
  )
}

function isTrail(value: unknown): value is typeof initial | null {
  if (value === null) return true
  const trail = value as Partial<typeof initial>
  return (
    indices(trail?.body, size * size) &&
    trail.body.length >= initial.body.length &&
    typeof trail.direction === 'number' &&
    Object.values(directions).includes(trail.direction) &&
    typeof trail.over === 'boolean' &&
    ((trail.over && trail.food === -1) ||
      (isCount(trail.food) &&
        trail.food < size * size &&
        !trail.body.includes(trail.food)))
  )
}

export function PhotonTrail({ active }: { active: boolean }) {
  const [progress, setProgress] = usePcState<typeof initial | null>(
    'trail.state',
    null,
    isTrail,
  )
  const state = progress ?? initial
  const [playing, setPlaying] = useState(false)
  const direction = useRef(state.direction)
  const game = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  function turn(next: number) {
    if (next !== -state.direction) direction.current = next
  }
  const running = playing && active && !state.over
  useEffect(() => {
    if (!running) return
    const stop = () => setPlaying(false)
    const timer = window.setInterval(() => {
      const turn = direction.current,
        random = Math.random()
      setProgress((prev) =>
        prev?.over ? prev : advanceTrail(prev ?? initial, turn, random),
      )
    }, 150)
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [running, setProgress])
  function toggle() {
    if (state.over) {
      setProgress(null)
      direction.current = initial.direction
    }
    setPlaying(!running)
    game.current?.focus({ preventScroll: true })
  }
  return (
    <div
      className="pc-game"
      ref={game}
      tabIndex={0}
      role="group"
      aria-label="Photon Trail game"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPlaying(false)
      }}
      onKeyDown={(e) => {
        if (Object.hasOwn(directions, e.key)) {
          e.preventDefault()
          const next = directions[e.key as keyof typeof directions]
          turn(next)
        } else if (e.code === 'Space' && e.target === game.current) {
          e.preventDefault()
          if (!e.repeat) toggle()
        }
      }}
    >
      <svg
        className="trail-board"
        viewBox="0 0 256 256"
        aria-label="Trail playfield"
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') {
            swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onPointerMove={(e) => {
          const start = swipe.current
          if (!start || start.id !== e.pointerId) return
          const x = e.clientX - start.x,
            y = e.clientY - start.y
          if (Math.max(Math.abs(x), Math.abs(y)) < 15) return
          turn(
            Math.abs(x) > Math.abs(y)
              ? x < 0
                ? directions.ArrowLeft
                : directions.ArrowRight
              : y < 0
                ? directions.ArrowUp
                : directions.ArrowDown,
          )
          start.x = e.clientX
          start.y = e.clientY
        }}
        onLostPointerCapture={() => {
          swipe.current = null
        }}
      >
        {state.body.map((cell, i) => (
          <rect
            key={cell}
            x={(cell % size) * 16 + 1}
            y={Math.floor(cell / size) * 16 + 1}
            width="14"
            height="14"
            rx="3"
            fill={i === 0 ? 'white' : '#4effa0'}
          />
        ))}
        {state.food >= 0 && (
          <circle
            cx={(state.food % size) * 16 + 8}
            cy={Math.floor(state.food / size) * 16 + 8}
            r="6"
            fill="#ffb538"
          />
        )}
      </svg>
      <div>
        <h2>Photon Trail</h2>
        <p>
          {window.matchMedia?.('(pointer: coarse)').matches
            ? 'Swipe on the grid.'
            : 'Steer with the arrow keys.'}{' '}
          Collect gold cells. Avoid the walls and your trail.
        </p>
        <p role="status">
          {state.over
            ? state.food < 0
              ? 'Board cleared!'
              : 'Game over'
            : running
              ? 'In flight'
              : !progress
                ? 'Ready'
                : 'Paused'}{' '}
          · {state.body.length - 3}{' '}
          {state.body.length === 4 ? 'point' : 'points'}
        </p>
        <button onClick={toggle}>
          {running ? <Pause size={16} /> : <Play size={16} />}
          {state.over
            ? 'Play again'
            : running
              ? 'Pause'
              : !progress
                ? 'Start game'
                : 'Resume'}
        </button>
      </div>
    </div>
  )
}
