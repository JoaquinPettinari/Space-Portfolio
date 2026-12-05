import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useMediaPreference } from './useMediaPreference'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.removeItem('cruz-del-sur:preferences:sound')
  localStorage.removeItem('cruz-del-sur:preferences:subtitles')
})

it('retains independently disabled preferences and later re-enabling across mounts', () => {
  const first = renderHook(() => ({
    sound: useMediaPreference('sound'),
    subtitles: useMediaPreference('subtitles'),
  }))
  expect(first.result.current.sound[0]).toBe(true)
  act(() => first.result.current.subtitles[1](false))
  first.unmount()
  const second = renderHook(() => ({
    sound: useMediaPreference('sound'),
    subtitles: useMediaPreference('subtitles'),
  }))
  expect(second.result.current.sound[0]).toBe(true)
  expect(second.result.current.subtitles[0]).toBe(false)
  act(() => {
    second.result.current.sound[1](false)
    second.result.current.subtitles[1](true)
  })
  second.unmount()
  const third = renderHook(() => ({
    sound: useMediaPreference('sound'),
    subtitles: useMediaPreference('subtitles'),
  }))
  expect(third.result.current.sound[0]).toBe(false)
  expect(third.result.current.subtitles[0]).toBe(true)
  third.unmount()
})

it('uses the enabled default for malformed data', () => {
  localStorage.setItem('cruz-del-sur:preferences:sound', 'broken')
  const hook = renderHook(() => useMediaPreference('sound'))
  expect(hook.result.current[0]).toBe(true)
  hook.unmount()
})

it('continues working when storage reads and writes are blocked', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota')
  })
  const hook = renderHook(() => useMediaPreference('sound'))
  act(() => hook.result.current[1](false))
  expect(hook.result.current[0]).toBe(false)
  hook.unmount()
})
