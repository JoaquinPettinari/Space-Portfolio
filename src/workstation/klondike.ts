// A card's suit occupies a block of thirteen IDs, from ace to king.
export const suits = ['Spades', 'Hearts', 'Clubs', 'Diamonds'] as const
export const suitOf = (card: number) => Math.floor(card / 13)
export const rankOf = (card: number) => (card % 13) + 1
export const red = (card: number) => suitOf(card) % 2 === 1
export type Board = {
  stock: number[]
  waste: number[]
  foundations: number[][]
  columns: { cards: number[]; hidden: number }[]
}
export type Source =
  | { pile: 'waste' }
  | { pile: 'foundation'; index: number }
  | { pile: 'column'; index: number; row: number }
export type Destination = { pile: 'foundation' | 'column'; index: number }

export function deal(random: () => number = Math.random): Board {
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const columns = Array.from({ length: 7 }, (_, i) => ({
    cards: deck.splice(0, i + 1),
    hidden: i,
  }))
  return { stock: deck, waste: [], foundations: suits.map(() => []), columns }
}
export function draw(board: Board): Board {
  const card = board.stock.at(-1)
  if (card === undefined)
    return board.waste.length
      ? { ...board, stock: [...board.waste].reverse(), waste: [] }
      : board
  return {
    ...board,
    stock: board.stock.slice(0, -1),
    waste: [...board.waste, card],
  }
}
export function move(board: Board, from: Source, to: Destination): Board {
  if (from.pile === to.pile && from.index === to.index) return board
  const origin = from.pile === 'column' ? board.columns[from.index] : undefined
  if (from.pile === 'column' && (!origin || from.row < origin.hidden))
    return board
  const cards =
    from.pile === 'waste'
      ? board.waste.slice(-1)
      : from.pile === 'foundation'
        ? board.foundations[from.index].slice(-1)
        : origin?.cards.slice(from.row)
  if (!cards?.length) return board
  const first = cards[0]
  if (to.pile === 'foundation') {
    if (
      cards.length !== 1 ||
      suitOf(first) !== to.index ||
      rankOf(first) !== board.foundations[to.index].length + 1
    )
      return board
  } else {
    const top = board.columns[to.index].cards.at(-1)
    if (
      top === undefined
        ? rankOf(first) !== 13
        : red(top) === red(first) || rankOf(top) !== rankOf(first) + 1
    )
      return board
  }
  // Only the two affected piles change. Previous boards remain available for Undo.
  const columns = [...board.columns]
  const foundations = [...board.foundations]
  let waste = board.waste
  if (from.pile === 'column' && origin) {
    columns[from.index] = {
      cards: origin.cards.slice(0, from.row),
      hidden: Math.min(origin.hidden, Math.max(0, from.row - 1)),
    }
  } else if (from.pile === 'foundation')
    foundations[from.index] = foundations[from.index].slice(0, -1)
  else waste = waste.slice(0, -1)
  if (to.pile === 'foundation')
    foundations[to.index] = [...foundations[to.index], first]
  else {
    const column = columns[to.index]
    columns[to.index] = { ...column, cards: [...column.cards, ...cards] }
  }
  return { ...board, columns, foundations, waste }
}
export const hasWon = (board: Board) =>
  board.foundations.every((pile) => pile.length === 13)
