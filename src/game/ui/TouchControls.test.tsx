import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Euler, Quaternion } from 'three'
import { useStationControls } from '../useStationControls'
import { TouchControls } from './TouchControls'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('keeps movement and camera drags independent and drops input when the pad disappears', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { result } = renderHook(() =>
    useStationControls({ suspended: false, onTabletOpened: vi.fn() }),
  )
  act(() => result.current.setReady(true))
  const view = render(
    <TouchControls controls={result.current} hint="E Crew Access" />,
  )
  const input = result.current.touchInput.current
  const stick = screen.getByRole('group', { name: 'Move' })
  const look = screen.getByRole('group', { name: 'Look around' })
  stick.setPointerCapture = vi.fn()
  look.setPointerCapture = vi.fn()
  vi.spyOn(stick, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 10, 100, 100),
  )
  fireEvent.pointerDown(stick, {
    pointerId: 1,
    button: 0,
    clientX: 60,
    clientY: 10,
  })
  fireEvent.pointerDown(look, {
    pointerId: 2,
    button: 0,
    clientX: 260,
    clientY: 30,
  })
  fireEvent.pointerMove(look, { pointerId: 2, clientX: 310, clientY: 30 })
  fireEvent.pointerUp(stick, { pointerId: 2 })
  expect(input.forward).toBeCloseTo(1)
  const angles = new Euler()
  input.applyLook(new Quaternion(), angles)
  expect(angles.y).toBeCloseTo(-0.3)
  fireEvent.pointerCancel(stick, { pointerId: 1 })
  expect(input.forward).toBeCloseTo(0)
  const interact = vi.fn()
  input.bindInteraction(interact)
  const button = screen.getByRole('button', { name: 'Crew Access' })
  fireEvent.pointerDown(button, { button: 0 })
  fireEvent.click(button, { detail: 1 })
  expect(interact).toHaveBeenCalledOnce()
  fireEvent.pointerDown(stick, {
    pointerId: 3,
    button: 0,
    clientX: 110,
    clientY: 60,
  })
  expect(input.right).toBeCloseTo(1)
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Jump' }), {
    button: 0,
  })
  fireEvent.blur(window)
  expect(input.right).toBe(0)
  expect(input.takeJump()).toBe(false)
  // The cancelled contact cannot resume movement after focus returns.
  fireEvent.pointerMove(stick, { pointerId: 3, clientX: 110, clientY: 60 })
  expect(input.right).toBe(0)
  fireEvent.pointerDown(stick, {
    pointerId: 4,
    button: 0,
    clientX: 110,
    clientY: 60,
  })
  expect(input.right).toBe(1)
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Jump' }), {
    button: 0,
  })
  act(() => result.current.pauseStation())
  view.rerender(<TouchControls controls={result.current} hint="" />)
  expect(input.right).toBe(0)
  expect(input.takeJump()).toBe(false)
  expect(screen.queryByRole('button', { name: 'Jump' })).toBeNull()
})
