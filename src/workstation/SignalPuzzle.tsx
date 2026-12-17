import { Activity } from 'lucide-react'
import { useRef } from 'react'
import { usePcState } from './usePcState'

const initialChannels = [false, false, false, false]
export function SignalPuzzle() {
  const [channels, setChannels] = usePcState(
    'signal.channels',
    initialChannels,
    (value): value is boolean[] =>
      Array.isArray(value) &&
      value.length === initialChannels.length &&
      value.every((item) => typeof item === 'boolean'),
  )
  const [moves, setMoves] = usePcState(
    'signal.moves',
    0,
    (value): value is number =>
      typeof value === 'number' && Number.isSafeInteger(value) && value >= 0,
  )
  const solved = channels.every(Boolean)
  const reset = useRef<HTMLButtonElement>(null)

  return (
    <div className="signal-puzzle">
      <h2>
        <Activity size={21} aria-hidden="true" /> Signal Puzzle
      </h2>
      <p>
        Turn all four channels on. Each switch flips itself and the next
        channel; channel 4 wraps to channel 1.
      </p>

      <div role="group" aria-label="Signal channels">
        {channels.map((on, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={on}
            disabled={solved}
            onClick={() => {
              const next = channels.map((value, index) =>
                index === i || index === (i + 1) % channels.length
                  ? !value
                  : value,
              )
              if (next.every(Boolean)) reset.current?.focus()
              setChannels(next)
              setMoves((current) => current + 1)
            }}
          >
            <svg
              viewBox="0 0 120 40"
              width="115"
              height="40"
              aria-hidden="true"
            >
              <path
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                d={
                  on
                    ? 'M0 20H15L22 14 29 26 38 4 48 35 60 10 70 25 78 16 85 20H120'
                    : 'M0 20H120'
                }
              />
            </svg>
            Channel {i + 1}: {on ? 'On' : 'Off'}
          </button>
        ))}
      </div>
      <div className="signal-result">
        <p role="status">
          {solved ? 'Signal aligned!' : 'Signal incomplete.'} Moves: {moves}
        </p>
        <button
          type="button"
          ref={reset}
          onClick={() => {
            setChannels(initialChannels)
            setMoves(0)
          }}
        >
          Reset puzzle
        </button>
      </div>
    </div>
  )
}
