import { useRef, type DragEvent } from 'react'
import { RotateCcw, Undo2 } from 'lucide-react'
import {
  deal,
  draw,
  hasWon,
  move,
  rankOf,
  red,
  suitOf,
  suits,
  type Board,
  type Source,
  type Destination,
} from './klondike'
import { usePcState } from './usePcState'
import './Solitaire.css'

const marks = ['♠', '♥', '♣', '♦']
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
const cardName = (id: number) =>
  ranks[rankOf(id) - 1] + ' of ' + suits[suitOf(id)]
// Positions on a three-column, seven-row card face.
const pips = [
  [],
  [],
  [1, 19],
  [1, 10, 19],
  [0, 2, 18, 20],
  [0, 2, 10, 18, 20],
  [0, 2, 9, 11, 18, 20],
  [0, 2, 4, 9, 11, 18, 20],
  [0, 2, 4, 9, 11, 16, 18, 20],
  [0, 2, 6, 8, 10, 12, 14, 18, 20],
  [0, 2, 4, 6, 8, 12, 14, 16, 18, 20],
]
function Face({ id }: { id: number }) {
  const rank = rankOf(id),
    mark = marks[suitOf(id)]
  const corner = (
    <>
      {ranks[rank - 1]}
      {mark}
    </>
  )
  return (
    <span aria-hidden="true" className={'kl-face' + (red(id) ? ' kl-red' : '')}>
      <b>{corner}</b>
      {rank === 1 ? (
        <span className="kl-ace">{mark}</span>
      ) : rank > 10 ? (
        <span className="kl-court">{['♞', '♛', '♚'][rank - 11]}</span>
      ) : (
        <span className="kl-pips">
          {pips[rank].map((i) => (
            <i
              key={i}
              style={{
                gridArea: Math.floor(i / 3) + 1 + ' / ' + ((i % 3) + 1),
                transform: i > 11 ? 'rotate(180deg)' : undefined,
              }}
            >
              {mark}
            </i>
          ))}
        </span>
      )}
      <b>{corner}</b>
    </span>
  )
}
type Selection = { from: Source; id: number }

function isBoard(value: unknown): value is Board {
  const board = value as Partial<Board>
  if (
    !Array.isArray(board?.stock) ||
    !Array.isArray(board.waste) ||
    !Array.isArray(board.foundations) ||
    board.foundations.length !== suits.length ||
    !board.foundations.every(Array.isArray) ||
    !Array.isArray(board.columns) ||
    board.columns.length !== 7 ||
    !board.columns.every(
      (column) =>
        Array.isArray(column?.cards) &&
        Number.isInteger(column.hidden) &&
        column.hidden >= 0 &&
        column.hidden <= Math.max(0, column.cards.length - 1),
    )
  )
    return false
  const cards = [
    ...board.stock,
    ...board.waste,
    ...board.foundations.flat(),
    ...board.columns.flatMap((column) => column.cards),
  ]
  return (
    cards.length === 52 &&
    new Set(cards).size === 52 &&
    cards.every((id) => Number.isInteger(id) && id >= 0 && id < 52)
  )
}

function isSelection(value: unknown, board: Board): value is Selection | null {
  if (value === null) return true
  const selection = value as Partial<Selection>
  const from = selection?.from
  const id = selection?.id
  if (!from || typeof id !== 'number') return false
  if (from.pile === 'waste') return board.waste.at(-1) === id
  if (!Number.isInteger(from.index)) return false
  if (from.pile === 'foundation')
    return board.foundations[from.index]?.at(-1) === id
  const column = board.columns[from.index]
  return (
    from.pile === 'column' &&
    !!column &&
    Number.isInteger(from.row) &&
    from.row >= column.hidden &&
    column.cards[from.row] === id
  )
}

export function Solitaire() {
  const [board, setBoard] = usePcState('solitaire.board', () => deal(), isBoard)
  const [history, setHistory] = usePcState<Board[]>(
    'solitaire.history',
    [],
    (value): value is Board[] => Array.isArray(value) && value.every(isBoard),
  )
  const [selected, select] = usePcState<Selection | null>(
    'solitaire.selected',
    null,
    (value): value is Selection | null => isSelection(value, board),
  )
  const root = useRef<HTMLDivElement>(null)
  const won = hasWon(board)
  const waste = board.waste.at(-1)
  function commit(next: Board) {
    if (next === board) return false
    setHistory([...history, board])
    setBoard(next)
    select(null)
    return true
  }
  function undo() {
    const previous = history.at(-1)
    if (previous) {
      if (history.length === 1) root.current?.focus({ preventScroll: true })
      setBoard(previous)
      setHistory(history.slice(0, -1))
      select(null)
    }
  }
  function choose(card: Selection | null, destination?: Destination) {
    if (
      selected &&
      destination &&
      commit(move(board, selected.from, destination))
    ) {
      root.current?.focus({ preventScroll: true })
      return
    }
    select(selected?.id === card?.id ? null : card)
  }
  function drag(card: Selection) {
    return {
      draggable: true,
      onDragStart: (e: DragEvent) => {
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('application/x-klondike', String(card.id))
        select(card)
      },
      onDoubleClick: (event: React.MouseEvent<HTMLButtonElement>) => {
        if (
          commit(
            move(board, card.from, {
              pile: 'foundation',
              index: suitOf(card.id),
            }),
          )
        )
          event.currentTarget
            .closest<HTMLElement>('.klondike')
            ?.focus({ preventScroll: true })
      },
    }
  }
  function drop(destination: Destination) {
    return {
      onDragOver: (e: DragEvent) => {
        if (e.dataTransfer.types.includes('application/x-klondike'))
          e.preventDefault()
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault()
        if (
          selected &&
          e.dataTransfer.getData('application/x-klondike') ===
            String(selected.id)
        ) {
          commit(move(board, selected.from, destination))
          e.currentTarget
            .closest<HTMLElement>('.klondike')
            ?.focus({ preventScroll: true })
        }
      },
    }
  }
  return (
    <div
      className="klondike"
      ref={root}
      role="group"
      aria-label="Klondike solitaire"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          undo()
        }
      }}
    >
      <div className="kl-toolbar">
        <button
          onClick={() => {
            setBoard(deal())
            setHistory([])
            select(null)
          }}
        >
          <RotateCcw size={14} /> New game
        </button>
        <button onClick={undo} disabled={!history.length} title="Ctrl+Z">
          <Undo2 size={15} /> Undo
        </button>
        <span>Klondike · Draw one</span>
      </div>
      <div className="kl-table">
        <div className="kl-row">
          <button
            className={
              'kl-card ' + (board.stock.length ? 'kl-back' : 'kl-slot')
            }
            aria-label={
              board.stock.length
                ? 'Draw card, ' + board.stock.length + ' remaining'
                : 'Recycle waste'
            }
            disabled={won || (!board.stock.length && !board.waste.length)}
            onClick={() => commit(draw(board))}
          >
            {board.stock.length ? (
              <span className="kl-count">{board.stock.length}</span>
            ) : (
              '↻'
            )}
          </button>
          {waste === undefined ? (
            <div className="kl-card kl-slot" />
          ) : (
            <button
              className="kl-card"
              aria-label={'Waste, ' + cardName(waste)}
              aria-pressed={selected?.id === waste}
              {...drag({ from: { pile: 'waste' }, id: waste })}
              onClick={() => choose({ from: { pile: 'waste' }, id: waste })}
            >
              <Face id={waste} />
            </button>
          )}
          <span />
          {board.foundations.map((pile, index) => {
            const id = pile.at(-1)
            const to = { pile: 'foundation', index } as const
            const card = id === undefined ? null : { from: to, id }
            return (
              <button
                key={index}
                className={'kl-card' + (card ? '' : ' kl-slot')}
                aria-label={
                  suits[index] +
                  ' foundation' +
                  (card ? ', ' + cardName(card.id) : ', empty')
                }
                aria-pressed={card !== null && selected?.id === card.id}
                {...drop(to)}
                {...(card ? drag(card) : {})}
                onClick={() => choose(card, to)}
              >
                {card ? <Face id={card.id} /> : marks[index]}
              </button>
            )
          })}
        </div>
        <div className="kl-row kl-columns">
          {board.columns.map(({ cards, hidden }, index) => {
            const to = { pile: 'column', index } as const
            const spacing =
              'min(22px, (100cqh - 94px - ' +
              hidden * 8 +
              'px) / ' +
              Math.max(1, cards.length - hidden - 1) +
              ')'
            return (
              <div className="kl-pile" key={index} {...drop(to)}>
                {!cards.length && (
                  <button
                    className="kl-card kl-slot"
                    aria-label={'Column ' + (index + 1) + ', empty'}
                    onClick={() => choose(null, to)}
                  >
                    K
                  </button>
                )}
                {cards.map((id, row) => {
                  if (row < hidden)
                    return (
                      <span
                        key={id}
                        className="kl-card kl-back"
                        style={{ top: 8 * row }}
                      />
                    )
                  const card = { from: { ...to, row }, id }
                  return (
                    <button
                      key={id}
                      className="kl-card"
                      style={{
                        top:
                          'calc(' +
                          hidden * 8 +
                          'px + ' +
                          (row - hidden) +
                          ' * ' +
                          spacing +
                          ')',
                      }}
                      aria-label={'Column ' + (index + 1) + ', ' + cardName(id)}
                      aria-pressed={selected?.id === id}
                      {...drag(card)}
                      onClick={() => choose(card, to)}
                    >
                      <Face id={id} />
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      <div className="kl-status">
        <span role="status">
          {won
            ? 'You won! All four suits complete.'
            : selected
              ? cardName(selected.id) + ' selected. Choose a destination.'
              : window.matchMedia?.('(pointer: coarse)').matches
                ? 'Tap a card, then its destination.'
                : 'Click or drag to move. Double-click to send to a foundation.'}
        </span>
        <span>Moves: {history.length}</span>
      </div>
    </div>
  )
}
