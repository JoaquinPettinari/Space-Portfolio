export const size = 16
export const directions = {
  ArrowUp: -size,
  ArrowRight: 1,
  ArrowDown: size,
  ArrowLeft: -1,
}
export const initial = {
  body: [117, 116, 115],
  direction: 1,
  food: 122,
  over: false,
}

export function advanceTrail(
  state: typeof initial,
  turn: number,
  random: number,
) {
  const { body, food } = state
  const direction = turn === -state.direction ? state.direction : turn
  const head = body[0] + direction
  const ate = head === food
  const rest = ate ? body : body.slice(0, -1)
  if (
    head < 0 ||
    head >= size * size ||
    (Math.abs(direction) === 1 &&
      Math.floor(head / size) !== Math.floor(body[0] / size)) ||
    rest.includes(head)
  )
    return { ...state, over: true }
  const next = [head, ...rest]
  if (!ate) return { body: next, direction, food, over: false }
  const free = Array.from({ length: size * size }, (_, i) => i).filter(
    (i) => !next.includes(i),
  )
  return {
    body: next,
    direction,
    food: free[Math.floor(random * free.length)] ?? -1,
    over: !free.length,
  }
}
