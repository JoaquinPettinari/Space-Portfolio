import { Activity } from 'react'
import { fireEvent, render, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Paint } from './Paint'
import { PcDisk } from './pcDisk'
import { PcDiskContext } from './usePcState'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('retains the paint surface across Activity, bounds undo and drops redo on a new edit', () => {
  const fillRect = vi.fn(),
    putImageData = vi.fn()
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
  const context = { fillRect, putImageData, getImageData: () => ({}) }
  getContext.mockReturnValue(context as unknown as CanvasRenderingContext2D)
  const view = (hidden: boolean) => (
    <Activity mode={hidden ? 'hidden' : 'visible'}>
      <Paint />
    </Activity>
  )
  const ui = render(view(false))
  const button = (name: string) => screen.getByRole('button', { name })
  expect(fillRect).toHaveBeenCalledTimes(1)
  expect(button('Undo')).toBeDisabled()
  const clear = button('Clear')
  for (let i = 0; i < 13; i++) fireEvent.click(clear)
  ui.rerender(view(true))
  ui.rerender(view(false))
  expect(fillRect).toHaveBeenCalledTimes(14)
  const undo = button('Undo')
  for (let i = 0; i < 12; i++) fireEvent.click(undo)
  expect(undo).toBeDisabled()
  expect(putImageData).toHaveBeenCalledTimes(12)
  fireEvent.click(button('Redo'))
  expect(undo).toBeEnabled()
  expect(button('Redo')).toBeEnabled()
  fireEvent.click(clear)
  expect(button('Redo')).toBeDisabled()
})
it('opens each drawing once even across Activity, keeps the previous draft in Undo, and saves under the final name', async () => {
  const putImageData = vi.fn(),
    fillRect = vi.fn()
  const context = { fillRect, putImageData, getImageData: () => ({}) }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  const pixels = context.getImageData() as ImageData
  const drawing = { id: '1', name: 'Orbit.png', pixels }
  const save = vi
    .fn()
    .mockRejectedValueOnce(new Error('Invalid name'))
    .mockResolvedValueOnce('Planet (2).png')
  const open = vi.fn()
  const button = (name: string) => screen.getByRole('button', { name })
  const view = (file?: typeof drawing, hide = false) => (
    <Activity mode={hide ? 'hidden' : 'visible'}>
      <Paint openDrawing={file} onSaveDrawing={save} onOpenDocuments={open} />
    </Activity>
  )
  const ui = render(view())
  fireEvent.click(button('Open'))
  expect(open).toHaveBeenCalledOnce()
  ui.rerender(view(drawing))
  expect(putImageData).toHaveBeenCalledWith(pixels, 0, 0)
  fireEvent.click(button('Undo'))
  ui.rerender(view(drawing, true))
  ui.rerender(view(drawing))
  expect(putImageData).toHaveBeenCalledTimes(1)
  expect(button('Redo')).toBeEnabled()
  ui.rerender(view({ ...drawing }))
  expect(putImageData).toHaveBeenCalledTimes(2)
  fireEvent.keyDown(screen.getByLabelText('Drawing canvas'), {
    key: 's',
    ctrlKey: true,
  })
  const input = screen.getByRole('textbox', { name: 'File name' })
  expect(input).toHaveValue('Orbit')
  fireEvent.change(input, { target: { value: 'Planet' } })
  const form = screen.getByRole('dialog', { name: 'Save As' })
  fireEvent.submit(form)
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid name')
  expect(input).toHaveValue('Planet')
  fireEvent.submit(form)
  expect(await screen.findByText('Planet (2).png')).toBeVisible()
  expect(save).toHaveBeenCalledWith('Planet', pixels)
  expect(form).not.toBeInTheDocument()
  fireEvent.click(button('Save'))
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'File name' }), {
    key: 'Escape',
  })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByLabelText('Drawing canvas')).toHaveFocus()
})

it('hydrates tool, colors, stroke width and filled shape preference after a fresh desktop mount', () => {
  const disk = new PcDisk()
  const context = { fillRect: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  const mount = () =>
    render(
      <PcDiskContext.Provider value={disk}>
        <Paint />
      </PcDiskContext.Provider>,
    )
  const button = (name: string) => screen.getByRole('button', { name })
  const view = mount()
  fireEvent.click(button('Rectangle'))
  fireEvent.click(button('8 px'))
  fireEvent.click(screen.getByRole('checkbox', { name: 'Solid' }))
  fireEvent.click(button('Color #ff0000'))
  fireEvent.contextMenu(button('Color #00ff00'))
  view.unmount()
  mount()
  for (const name of ['Rectangle', '8 px', 'Color #ff0000']) {
    expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  }
  expect(screen.getByRole('checkbox', { name: 'Solid' })).toBeChecked()
  fireEvent.click(button('Swap colors'))
  expect(button('Color #00ff00')).toHaveAttribute('aria-pressed', 'true')
})
