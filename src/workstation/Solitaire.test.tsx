import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, it, expect, vi } from 'vitest'
import { Solitaire } from './Solitaire'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const button = (name: string) => screen.getByRole('button', { name })
it('draws, undoes, restarts, and accepts a card by click or double click', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.9999)
  render(<Solitaire />)
  fireEvent.click(button('Draw card, 24 remaining'))
  expect(button('Waste, K of Diamonds')).toBeVisible()
  fireEvent.click(button('Undo'))
  expect(button('Draw card, 24 remaining')).toBeVisible()
  fireEvent.click(button('Column 1, A of Spades'))
  fireEvent.click(button('Spades foundation, empty'))
  expect(button('Spades foundation, A of Spades')).toBeVisible()
  fireEvent.keyDown(button('Undo'), { key: 'z', ctrlKey: true })
  fireEvent.doubleClick(button('Column 1, A of Spades'))
  expect(button('Spades foundation, A of Spades')).toBeVisible()
  fireEvent.click(button('New game'))
  expect(button('Undo')).toBeDisabled()
  expect(button('Spades foundation, empty')).toBeVisible()
})

it('transfers a face-up card to a foundation with a native drag gesture', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.9999)
  render(<Solitaire />)
  const data = new Map<string, string>()
  const dataTransfer = {
    setData: (type: string, value: string) => data.set(type, value),
    getData: (type: string) => data.get(type),
  }
  fireEvent.dragStart(button('Column 1, A of Spades'), { dataTransfer })
  fireEvent.drop(button('Spades foundation, empty'), { dataTransfer })
  expect(button('Column 1, empty')).toBeVisible()
  expect(button('Spades foundation, A of Spades')).toBeVisible()
})
