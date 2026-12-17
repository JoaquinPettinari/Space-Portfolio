import { it, expect } from 'vitest'
import { deal, draw, move, hasWon, type Board } from './klondike'

const column = (index: number, row = 0) =>
  ({ pile: 'column', index, row }) as const
const foundation = (index: number) => ({ pile: 'foundation', index }) as const
const waste = { pile: 'waste' } as const

it('deals a complete deck with seven visible cards and cycles the stock in order', () => {
  const game = deal()
  const cards = game.columns.flatMap((c) => c.cards)
  expect(new Set([...cards, ...game.stock]).size).toBe(52)
  expect(game.columns.map((c) => c.hidden)).toEqual([0, 1, 2, 3, 4, 5, 6])
  expect(game.columns.every((c) => c.cards.length === c.hidden + 1)).toBe(true)
  expect(game.stock.length).toBe(24)
  let current = game
  for (let i = 0; i < 24; i++) current = draw(current)
  expect(current.stock).toHaveLength(0)
  expect(draw(current)).toEqual(game)
})

it('moves an alternating sequence, exposes a hidden card and protects the previous board', () => {
  const game: Board = {
    ...deal(),
    columns: [
      { cards: [1, 23, 9], hidden: 1 },
      { cards: [11], hidden: 0 },
      { cards: [24], hidden: 0 },
      { cards: [], hidden: 0 },
      { cards: [25], hidden: 0 },
    ],
  }
  expect(move(game, column(0), column(1))).toBe(game)
  expect(move(game, column(0, 1), column(2))).toBe(game)
  expect(move(game, column(0, 1), column(3))).toBe(game)
  expect(move(game, column(0, 1), column(4))).toBe(game)
  expect(move(game, column(4), column(3)).columns[3].cards).toEqual([25])
  const next = move(game, column(0, 1), column(1))
  expect(next.columns[0]).toEqual({ cards: [1], hidden: 0 })
  expect(next.columns[1].cards).toEqual([11, 23, 9])
  expect(game.columns[0]).toEqual({ cards: [1, 23, 9], hidden: 1 })
})

it('builds same-suit foundations and permits returning cards to the tableau', () => {
  const game = {
    ...deal(),
    waste: [14, 13],
    columns: [{ cards: [2], hidden: 0 }],
  }
  expect(move(game, waste, foundation(0))).toBe(game)
  const next = move(move(game, waste, foundation(1)), waste, foundation(1))
  expect(next.foundations[1]).toEqual([13, 14])
  expect(move(next, foundation(1), column(0)).columns[0].cards).toEqual([2, 14])
})

it('wins only when the last king reaches its foundation', () => {
  const game = {
    ...deal(),
    waste: [51],
    foundations: Array.from({ length: 4 }, (_, i) =>
      Array.from({ length: i === 3 ? 12 : 13 }, (_, j) => i * 13 + j),
    ),
  }
  expect(hasWon(game)).toBe(false)
  expect(hasWon(move(game, waste, foundation(3)))).toBe(true)
})
