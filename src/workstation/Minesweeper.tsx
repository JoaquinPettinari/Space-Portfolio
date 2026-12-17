import { useEffect, useRef, type KeyboardEvent } from 'react'
import { usePcState } from './usePcState'
import {
  type Field,
  cells,
  countNearby,
  flag,
  mineCount,
  newField,
  reveal,
  side,
} from './minefield'
import './Minesweeper.css'

const segments = [
  'M3 2H11',
  'M12 4V11',
  'M12 15V22',
  'M3 24H11',
  'M2 15V22',
  'M2 4V11',
  'M3 13H11',
]
const digits: Record<string, string> = {
  0: 'abcdef',
  1: 'bc',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgcde',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
  '-': 'g',
}

function Counter({ value, label }: { value: number; label: string }) {
  const text =
    (value < 0 ? '-' : '') +
    Math.abs(value)
      .toString()
      .padStart(value < 0 ? 2 : 3, '0')
  return (
    <svg
      className="mine-counter"
      viewBox="0 0 52 28"
      role="img"
      aria-label={label + ' ' + value}
    >
      {Array.from(text, (digit, i) => (
        <g key={i} transform={`translate(${3 + 16 * i},1)`} strokeWidth="3">
          {segments.map((d, j) => (
            <path
              key={d}
              d={d}
              stroke={
                digits[digit].includes('abcdefg'[j]) ? '#ff3832' : '#410f12'
              }
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

function isCell(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < cells.length
  )
}

function isField(value: unknown): value is Field {
  const field = value as Partial<Field>
  return (
    field?.mines instanceof Set &&
    field.flags instanceof Set &&
    field.open instanceof Set &&
    [...field.mines, ...field.flags, ...field.open].every(isCell) &&
    [...field.flags].every((index) => !field.open?.has(index)) &&
    (field.phase === 'ready'
      ? field.mines.size === 0 && field.open.size === 0
      : (field.phase === 'playing' ||
          field.phase === 'won' ||
          field.phase === 'lost') &&
        field.mines.size === mineCount)
  )
}

function MineConsole({
  field,
  active,
  onReset,
}: {
  field: Field
  active: boolean
  onReset: () => void
}) {
  const [seconds, setSeconds] = usePcState(
    'mines.seconds',
    0,
    (value): value is number =>
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 999 &&
      (field.phase !== 'ready' || value === 0),
  )
  const lost = field.phase === 'lost'
  const won = field.phase === 'won'
  const ticking = active && field.phase === 'playing' && seconds < 999
  useEffect(() => {
    if (!ticking) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setSeconds((s) => Math.min(999, s + 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [ticking, setSeconds])
  return (
    <div className="mine-console">
      <Counter label="Mines remaining" value={mineCount - field.flags.size} />
      <button
        type="button"
        className="mine-reset"
        aria-label="New game"
        title="New game"
        onClick={() => {
          setSeconds(0)
          onReset()
        }}
      >
        <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
          <circle
            cx="16"
            cy="16"
            r="14"
            fill="#ffb309"
            stroke="#431e00"
            strokeWidth="1.5"
          />
          <ellipse cx="15" cy="14" rx="12" ry="11" fill="#ffe659" />
          <path
            d="M6 12Q8 5 16 5"
            fill="none"
            stroke="#fff8bf"
            strokeWidth="2"
          />
          <path
            fill="none"
            stroke="#261404"
            strokeWidth="2.5"
            strokeLinecap="round"
            d={
              lost
                ? 'M8 10l5 5m-5 0 5-5m6 0 5 5m-5 0 5-5M11 23q5-6 10 0'
                : won
                  ? 'M6 11h20M7 12q3 9 8 0M17 12q3 9 8 0M11 20q5 6 10 0'
                  : 'M11 11v3m10-3v3M10 19q6 9 12 0'
            }
          />
        </svg>
      </button>
      <Counter label="Elapsed seconds" value={seconds} />
    </div>
  )
}

function Mine() {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true">
      <path
        d="M12 0v24M0 12h24M4 4l16 16M4 20L20 4"
        stroke="#151924"
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="8" fill="#151924" />
      <path d="M7 11q.6-3.7 4-4" stroke="white" strokeWidth="2" fill="none" />
    </svg>
  )
}

function Flag() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path fill="#212336" d="M13 2h2v15h3v2h3v3H4v-3h3v-2h6Z" />
      <path fill="#ef261b" stroke="#b5261a" d="M13 2 2 7l11 5Z" />
    </svg>
  )
}

export function Minesweeper({ active }: { active: boolean }) {
  const [flagMode, setFlagMode] = usePcState(
    'mines.flagMode',
    false,
    (v): v is boolean => typeof v === 'boolean',
  )
  const touch = window.matchMedia?.('(pointer: coarse)').matches
  const [field, setField] = usePcState('mines.field', newField, isField)
  const [cursor, setCursor] = usePcState('mines.cursor', 0, isCell)
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const lost = field.phase === 'lost'
  const won = field.phase === 'won'
  function navigate(event: KeyboardEvent, index: number) {
    if (event.key.toLowerCase() === 'f') {
      event.preventDefault()
      if (!event.repeat) setField(flag(field, index))
      return
    }
    const next = (
      {
        ArrowRight: index % side === side - 1 ? index : index + 1,
        ArrowLeft: index % side === 0 ? index : index - 1,
        ArrowDown: index + side,
        ArrowUp: index - side,
      } as Record<string, number>
    )[event.key]
    if (next === undefined) return
    event.preventDefault()
    tiles.current[next]?.focus({ preventScroll: true })
  }
  return (
    <div
      className="mine-game"
      onContextMenu={(event) => event.preventDefault()}
    >
      <MineConsole
        field={field}
        active={active}
        onReset={() => {
          setFlagMode(false)
          setField(newField())
          setCursor(0)
        }}
      />
      <div className="mine-board" role="group" aria-label="Minefield">
        {cells.map((i) => {
          const opened = field.open.has(i)
          const marked = field.flags.has(i)
          const mine = lost && field.mines.has(i)
          const clue = opened && !mine ? countNearby(field.mines, i) : 0
          const wrong = lost && marked && !mine
          const desc = wrong
            ? 'Incorrect flag'
            : marked
              ? 'Flagged'
              : mine
                ? 'Mine'
                : opened
                  ? clue || 'Clear'
                  : 'Covered'
          return (
            <button
              type="button"
              key={i}
              tabIndex={cursor === i ? 0 : -1}
              aria-label={`Row ${Math.floor(i / side) + 1}, column ${(i % side) + 1}: ${desc}`}
              data-open={opened || (mine && !marked)}
              data-clue={clue}
              data-hit={mine && opened}
              data-wrong={wrong}
              ref={(el) => {
                tiles.current[i] = el
              }}
              onFocus={() => setCursor(i)}
              onKeyDown={(e) => navigate(e, i)}
              onClick={() =>
                setField(touch && flagMode ? flag(field, i) : reveal(field, i))
              }
              onContextMenu={(event) => {
                event.preventDefault()
                event.currentTarget.focus()
                setField(flag(field, i))
              }}
            >
              {marked ? <Flag /> : mine ? <Mine /> : clue || null}
            </button>
          )
        })}
      </div>
      <div className="mine-message" role="status">
        {won ? (
          'Field clear! You win.'
        ) : lost ? (
          'Mine hit! Click the face to retry.'
        ) : touch ? (
          <button
            aria-pressed={flagMode}
            aria-label="Flag mode"
            onClick={() => setFlagMode(!flagMode)}
          >
            <Flag />
            {flagMode
              ? 'Flagging · Tap to reveal instead'
              : 'Revealing · Tap to flag instead'}
          </button>
        ) : (
          'Click to clear  ·  Right-click or F to flag'
        )}
      </div>
    </div>
  )
}
