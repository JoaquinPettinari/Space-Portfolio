import { useEffect, useId, useRef } from 'react'
import { profile } from '../data/portfolio'
import { usePcState } from './usePcState'

const HISTORY_LIMIT = 20
const COMMAND_LIMIT = 200
type CommandResult = { reply: string; effect?: 'clear' | 'coffee' }
type Entry = { id: number; command: string; reply: string }

const isCommand = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= COMMAND_LIMIT

function isHistory(value: unknown): value is Entry[] {
  return (
    Array.isArray(value) &&
    value.length <= HISTORY_LIMIT &&
    value.every(
      (entry, i) =>
        Number.isSafeInteger(entry?.id) &&
        entry.id >= 0 &&
        (i === 0 || entry.id > value[i - 1].id) &&
        isCommand(entry.command) &&
        typeof entry.reply === 'string',
    )
  )
}

/** A fictional command whitelist, never a shell or JavaScript evaluator. */
function evaluateCommand(input: string): CommandResult {
  switch (input.trim().toLowerCase()) {
    case 'help':
      return {
        reply:
          'Available commands: help, whoami, status, clear, npm install coffee.',
      }
    case 'whoami':
      return {
        reply: `${profile.name} · ${profile.role} · ${profile.location}`,
      }
    case 'status':
      return {
        reply:
          'Local workstation ready. This is a fictional terminal; no external systems are connected.',
      }
    case 'clear':
      return { reply: '', effect: 'clear' }
    case 'npm install coffee':
      return {
        reply:
          'Coffee request sent to the station dispenser. No software was installed.',
        effect: 'coffee',
      }
    default:
      return {
        reply: 'Unknown command. Type help to see the available commands.',
      }
  }
}

export function CommandTerminal({
  onBrewCoffee,
}: {
  onBrewCoffee?: () => void
}) {
  const id = useId()
  const [input, setInput] = usePcState('command.input', '', isCommand)
  const [history, setHistory] = usePcState<Entry[]>(
    'command.history',
    [],
    isHistory,
  )
  const field = useRef<HTMLInputElement>(null)
  const output = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (output.current) output.current.scrollTop = output.current.scrollHeight
  }, [history])
  return (
    <div className="command-terminal">
      <div className="command-prompt" aria-hidden="true">
        <span>❯_</span> CDS-01 / LOCAL SHELL
      </div>
      <p>
        Local simulation · Type help. Commands affect this fictional station
        only.
      </p>
      <div
        ref={output}
        role="log"
        tabIndex={0}
        aria-label="Command output"
        aria-live="polite"
        aria-relevant="additions"
        className="command-output"
      >
        {history.map((entry) => (
          <div key={entry.id}>
            <p>&gt; {entry.command}</p>
            <p>{entry.reply}</p>
          </div>
        ))}
      </div>
      <div
        className="command-shortcuts"
        role="group"
        aria-label="Command shortcuts"
      >
        {['help', 'whoami', 'status', 'clear'].map((command) => (
          <button
            key={command}
            type="button"
            onClick={() => {
              setInput(command)
              field.current?.focus()
            }}
          >
            {command}
          </button>
        ))}
      </div>
      <form
        aria-label="Station command terminal"
        onSubmit={(event) => {
          event.preventDefault()
          const command = input.slice(0, COMMAND_LIMIT).trim()
          if (!command) return
          const result = evaluateCommand(command)
          if (result.effect === 'clear') setHistory([])
          else {
            if (result.effect === 'coffee') onBrewCoffee?.()
            const reply =
              result.effect === 'coffee' && !onBrewCoffee
                ? 'Coffee dispenser is not connected to this workstation.'
                : result.reply
            setHistory((entries) => {
              const id = (entries.at(-1)?.id ?? -1) + 1
              return [...entries, { id, command, reply }].slice(-HISTORY_LIMIT)
            })
          }
          setInput('')
          field.current?.focus()
        }}
      >
        <label htmlFor={id}>Command</label>
        <input
          placeholder="Type a command"
          ref={field}
          id={id}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={COMMAND_LIMIT}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <button type="submit">Run command</button>
      </form>
    </div>
  )
}
