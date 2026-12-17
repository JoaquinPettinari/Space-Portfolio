import { act, renderHook, cleanup } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, expect, it } from 'vitest'
import { pictureName, useDrawings } from './drawings'
import { PcDisk } from './pcDisk'
import { PcDiskContext } from './usePcState'

afterEach(cleanup)
const picture = {
  name: 'Orbit.png',
  saved: 1,
  png: 'data:image/png;base64,AA==',
}
it('keeps the original and numbers copies without duplicating the extension', () => {
  expect(
    pictureName('  Orbit.PNG ', [
      picture,
      { ...picture, name: 'orbit (2).png' },
    ]),
  ).toBe('Orbit (3).png')
  for (const invalid of ['.png', ' ', '../Orbit', 'a:b', 'a'.repeat(101)])
    expect(() => pictureName(invalid, [])).toThrow()
})

it('restores pictures and wallpaper separately from the Paint draft and skips external URLs', async () => {
  const disk = new PcDisk()
  await disk.saveFile('file.Orbit.png', picture)
  await disk.saveFile('file.Invalid.png', {
    ...picture,
    name: 'Invalid.png',
    png: 'https://example.com/test.png',
  })
  disk.put('paint.tool', 'Ellipse')
  const open = () =>
    renderHook(useDrawings, {
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(PcDiskContext.Provider, { value: disk }, children),
    })
  const first = open()
  expect(first.result.current.files).toEqual([picture])
  act(() => first.result.current.setBackground(picture.name))
  first.unmount()
  disk.clearPrefix('paint.')
  const second = open()
  expect(second.result.current.wallpaper).toEqual(picture)
  act(() => second.result.current.remove(picture))
  second.unmount()
  const third = open()
  expect(third.result.current.wallpaper).toBeUndefined()
  expect(third.result.current.files).toEqual([])
  expect(disk.get('desktop.wallpaper')).toBe('')
})
