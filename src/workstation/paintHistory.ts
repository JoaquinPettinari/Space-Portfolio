import { paperWidth, paperHeight } from './paintTools'
import type { PcDisk } from './pcDisk'

type Disk = Pick<PcDisk, 'get' | 'put' | 'remove'> | null
type Frame = { slot: number; name: string; pixels: ImageData | null }
export type PaintHistory = { frames: Frame[]; cursor: number }
const slots = 13
const indexKey = 'paint.history'
const frameKey = (n: number) => 'paint.frame.' + n
const initial = (): PaintHistory => ({
  frames: [{ slot: -1, name: 'Untitled.png', pixels: null }],
  cursor: 0,
})

export function readHistory(disk: Disk): PaintHistory {
  const index = disk?.get(indexKey)
  if (
    !disk ||
    !index ||
    typeof index !== 'object' ||
    !('frames' in index) ||
    !('cursor' in index)
  )
    return initial()
  const { frames, cursor } = index
  if (
    !Array.isArray(frames) ||
    !frames.length ||
    frames.length > slots ||
    typeof cursor !== 'number' ||
    !Number.isInteger(cursor) ||
    cursor < 0 ||
    cursor >= frames.length
  )
    return initial()
  const restored: Frame[] = []
  for (const item of frames) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof item.name !== 'string' ||
      !Number.isInteger(item.slot) ||
      item.slot < -1 ||
      item.slot >= slots
    )
      return initial()
    const { name, slot } = item
    const prior = restored.at(-1)
    if (prior && slot !== (prior.slot + 1) % slots) return initial()
    if (slot === -1) {
      restored.push({ name, slot, pixels: null })
      continue
    }
    const pixels = disk.get(frameKey(slot))
    if (
      typeof ImageData === 'undefined' ||
      !(pixels instanceof ImageData) ||
      pixels.width !== paperWidth ||
      pixels.height !== paperHeight ||
      pixels.data.length !== paperWidth * paperHeight * 4
    )
      return initial()
    restored.push({ name, slot, pixels })
  }
  return { frames: restored, cursor }
}

export function appendFrame(
  history: PaintHistory,
  pixels: ImageData,
  name?: string,
): PaintHistory {
  const current = history.frames[history.cursor]
  const frames = history.frames.slice(0, history.cursor + 1)
  frames.push({
    slot: (current.slot + 1) % slots,
    name: name ?? current.name,
    pixels,
  })
  if (frames.length > slots) frames.shift()
  return { frames, cursor: frames.length - 1 }
}

// One bitmap changes on each edit. Undo and Redo only update the small index.
// The disk batches the slot and index writes into one IndexedDB transaction.
export function writeHistory(
  disk: Disk,
  previous: PaintHistory,
  next: PaintHistory,
) {
  if (!disk || previous === next) return
  const current = next.frames[next.cursor]
  if (
    current.pixels &&
    !previous.frames.some(
      (frame) => frame.pixels === current.pixels && frame.slot === current.slot,
    )
  ) {
    disk.put(frameKey(current.slot), current.pixels)
  }
  for (const frame of previous.frames) {
    if (frame.slot >= 0 && !next.frames.some((f) => f.slot === frame.slot))
      disk.remove(frameKey(frame.slot))
  }
  disk.put(indexKey, {
    cursor: next.cursor,
    frames: next.frames.map(({ slot, name }) => ({ slot, name })),
  })
}
