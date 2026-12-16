import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { profile, education } from '../../data/portfolio'
import { CrewIdentity } from './CrewIdentity'

it('shows one verified factual identity including the existing Master degree with its portrait and no tabs', () => {
  render(<CrewIdentity verified />)
  expect(screen.getByRole('status')).toHaveTextContent('ACCESS GRANTED')
  expect(screen.getByRole('heading', { name: profile.name })).toBeVisible()
  expect(
    screen.getByRole('heading', {
      name: education.find((item) => item.title.includes('Master'))!.title,
    }),
  ).toBeVisible()
  expect(screen.getByRole('img', { name: profile.name })).toHaveAttribute(
    'src',
    '/images/crew-portrait.webp',
  )
  expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
})
it('does not claim access granted before the reader finishes', () => {
  const { rerender, container } = render(
    <CrewIdentity verified={false} scanning />,
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Verifying credentials… Please wait.',
  )
  expect(screen.queryByText(/ACCESS GRANTED/)).not.toBeInTheDocument()
  expect(
    screen.queryByRole('img', { name: profile.name }),
  ).not.toBeInTheDocument()

  const status = screen.getByRole('status')
  const record = container.querySelector('.crew-record-main')
  const hint = container.querySelector('.crew-record-hint')
  expect(hint).not.toBeVisible()
  rerender(<CrewIdentity verified />)
  expect(screen.getByRole('status')).toBe(status)
  expect(container.querySelector('.crew-record-main')).toBe(record)
  expect(container.querySelector('.crew-record-hint')).toBe(hint)
  expect(hint).toBeVisible()
  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('status')).toHaveTextContent('ACCESS GRANTED')
  expect(screen.queryByText(/Please wait/)).not.toBeInTheDocument()
})

it('waits for contact before showing loading feedback', () => {
  const { container, rerender } = render(<CrewIdentity verified={false} />)
  expect(screen.getByRole('status')).toHaveTextContent('Presenting crew card')
  expect(container.querySelector('.crew-loading-spinner')).toBeNull()
  expect(container.querySelector('.crew-reader-beam')).toBeNull()
  rerender(<CrewIdentity verified={false} scanning />)
  expect(screen.getByRole('status')).toHaveTextContent('Verifying credentials')
  expect(container.querySelector('.crew-loading-spinner')).not.toBeNull()
  expect(screen.getByText('READING CARD')).toBeInTheDocument()
  expect(container.querySelector('.crew-reader-beam')).not.toBeNull()
  rerender(<CrewIdentity verified />)
  expect(screen.getByText('CARD VERIFIED')).toBeInTheDocument()
  expect(container.querySelector('.crew-reader-beam')).toBeNull()
})
