export const side = 9
export const mineCount = 10
export const cells = Array.from({ length: side * side }, (_, i) => i)

function adjacent(index: number, other: number) {
  return (
    Math.abs((index % side) - (other % side)) <= 1 &&
    Math.abs(Math.floor(index / side) - Math.floor(other / side)) <= 1
  )
}
const neighbors = cells.map((i) =>
  cells.filter((j) => j !== i && adjacent(i, j)),
)

export type Field = {
  mines: ReadonlySet<number>
  flags: ReadonlySet<number>
  open: ReadonlySet<number>
  phase: 'ready' | 'playing' | 'won' | 'lost'
}

export function newField(): Field {
  return { mines: new Set(), flags: new Set(), open: new Set(), phase: 'ready' }
}

function placeMines(first: number, random: () => number) {
  // Reserve the entire opening around the first click, including on edges.
  const pool = cells.filter((i) => !adjacent(first, i))
  const mines = new Set<number>()
  while (mines.size < mineCount) {
    const pick = Math.floor(random() * pool.length)
    mines.add(pool[pick])
    pool[pick] = pool[pool.length - 1]
    pool.pop()
  }
  return mines
}

export function countNearby(set: ReadonlySet<number>, index: number) {
  return neighbors[index].filter((i) => set.has(i)).length
}

export function flag(field: Field, index: number): Field {
  if (field.phase === 'won' || field.phase === 'lost' || field.open.has(index))
    return field
  const flags = new Set(field.flags)
  if (!flags.delete(index)) flags.add(index)
  return { ...field, flags }
}

export function reveal(
  field: Field,
  index: number,
  random: () => number = Math.random,
): Field {
  if (field.phase === 'won' || field.phase === 'lost' || field.flags.has(index))
    return field
  const mines =
    field.phase === 'ready' ? placeMines(index, random) : field.mines
  const open = new Set(field.open)
  const queue = [index]
  // Clicking a clue clears the remaining neighbors when enough flags surround it.
  if (open.has(index)) {
    if (countNearby(field.flags, index) !== countNearby(mines, index))
      return field
    queue.push(...neighbors[index])
  }
  for (const i of queue) {
    if (open.has(i) || field.flags.has(i)) continue
    open.add(i)
    if (mines.has(i)) return { ...field, mines, open, phase: 'lost' }
    if (!countNearby(mines, i)) queue.push(...neighbors[i])
  }
  if (open.size === cells.length - mineCount)
    return { mines, flags: mines, open, phase: 'won' }
  return { ...field, mines, open, phase: 'playing' }
}
