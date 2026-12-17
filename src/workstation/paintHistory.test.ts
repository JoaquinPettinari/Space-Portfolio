import { afterEach, it, expect, vi } from 'vitest'
import { readHistory, writeHistory, appendFrame } from './paintHistory'
import { paperHeight, paperWidth } from './paintTools'

class Bitmap {
  width = paperWidth
  height = paperHeight
  data = new Uint8ClampedArray(paperWidth * paperHeight * 4)
  colorSpace = 'srgb' as const
  pixelFormat = 'rgba-unorm8' as const
}

function testDisk() {
  const files = new Map<string, unknown>()
  return {
    files,
    get: (key: string) => files.get(key),
    put: vi.fn((key: string, value: unknown) => {
      files.set(key, value)
    }),
    remove: (key: string) => {
      files.delete(key)
    },
  }
}
afterEach(() => vi.unstubAllGlobals())

it('restores the last 12 edits and retains redo on reload without rewriting the bitmaps', () => {
  vi.stubGlobal('ImageData', Bitmap)
  const disk = testDisk()
  let current = readHistory(disk)
  for (let i = 0; i < 16; i++) {
    const updated = appendFrame(current, new Bitmap(), i + '.png')
    writeHistory(disk, current, updated)
    current = updated
  }
  expect(disk.files.size).toBe(14)
  expect(disk.put).toHaveBeenCalledTimes(32)
  const previous = { ...current, cursor: 10 }
  writeHistory(disk, current, previous)
  expect(disk.put).toHaveBeenCalledTimes(33)
  const restored = readHistory(disk)
  expect(restored.frames[restored.cursor].name).toBe('13.png')
  expect(restored.frames[12].name).toBe('15.png')
  const edited = appendFrame(restored, new Bitmap())
  writeHistory(disk, restored, edited)
  expect(disk.files.size).toBe(13)
  expect(readHistory(disk).frames).toHaveLength(12)
})

it('ignores a damaged snapshot and a malformed frame index', () => {
  vi.stubGlobal('ImageData', Bitmap)
  const disk = testDisk()
  const blank = readHistory(disk)
  const next = appendFrame(blank, new Bitmap())
  writeHistory(disk, blank, next)
  expect(readHistory(disk).frames[1].pixels).toBe(next.frames[1].pixels)
  disk.files.set('paint.frame.0', { pixels: [1, 2] })
  expect(readHistory(disk)).toEqual(blank)
  disk.files.set('paint.history', { frames: [null], cursor: 0 })
  expect(readHistory(disk)).toEqual(blank)
})
