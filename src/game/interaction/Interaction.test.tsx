import { act, fireEvent, render } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
} from 'three'
import { Interaction } from './Interaction'
import { TouchInput } from '../player/touchInput'

const runtime = vi.hoisted(() => ({ frame: () => {} }))
const scene = new Scene()
const camera = new PerspectiveCamera(65, 1, 0.1, 100)
const panel = new Mesh(new BoxGeometry(1, 1, 0.1), new MeshBasicMaterial())
panel.position.z = -1
panel.userData.interaction = 'relay'
scene.add(panel)
scene.updateMatrixWorld(true)
vi.mock('@react-three/fiber', () => ({
  useFrame: (frame: () => void) => {
    runtime.frame = frame
  },
  useThree: () => ({ scene, camera }),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

it('hides the relay hint and ignores E until archive availability, including a stale frame target', () => {
  const props = {
    touchInput: { current: new TouchInput() },
    active: true,
    mode: 'walking' as const,
    onTarget: vi.fn(),
    onMode: vi.fn(),
    onDossier: vi.fn(),
    onCoffee: vi.fn(),
    onBulkhead: vi.fn(),
    onRadio: vi.fn(),
  }
  const { rerender } = render(<Interaction {...props} relayEnabled={false} />)
  act(() => runtime.frame())
  fireEvent.keyDown(window, { code: 'KeyE' })
  expect(props.onTarget).not.toHaveBeenCalled()
  expect(props.onMode).not.toHaveBeenCalled()

  rerender(<Interaction {...props} relayEnabled />)
  act(() => runtime.frame())
  expect(props.onTarget).toHaveBeenLastCalledWith('relay')
  fireEvent.keyDown(window, { code: 'KeyE' })
  expect(props.onMode).toHaveBeenCalledExactlyOnceWith('relay')
  props.onMode.mockClear()
  act(() => props.touchInput.current.interact())
  expect(props.onMode).toHaveBeenCalledExactlyOnceWith('relay')

  props.onMode.mockClear()
  rerender(<Interaction {...props} relayEnabled={false} />)
  // No new raycast yet: the target ref still holds the previous relay hit.
  act(() => props.touchInput.current.interact())
  fireEvent.keyDown(window, { code: 'KeyE' })
  expect(props.onMode).not.toHaveBeenCalled()
  act(() => runtime.frame())
  expect(props.onTarget).toHaveBeenLastCalledWith(null)
})
